export type SummitRushInput = Readonly<{
    steer: number;
    tuck: boolean;
    brake: boolean;
    jump: boolean;
    trick: boolean;
    grab?: -1 | 0 | 1;
    restart: boolean;
}>;
export type SummitRushMotion = "ride" | "carve" | "brake" | "takeoff" | "air" | "spin" | "grab-left" | "grab-right" | "land";
export type SummitRushJumpPhase = "neutral" | "anticipation" | "takeoff" | "air" | "landing" | "failed";
export type SummitRushPhase = "ready" | "racing" | "finished";
export type SummitRushTrail = Readonly<{
    x: number;
    z: number;
    depth: number;
    age: number;
    edge: -1 | 1;
}>;
export type SummitRushState = Readonly<{
    phase: SummitRushPhase;
    x: number;
    z: number;
    height: number;
    speed: number;
    lateralSpeed: number;
    verticalSpeed: number;
    grounded: boolean;
    heading: number;
    carve: number;
    tuck: boolean;
    score: number;
    combo: number;
    multiplier: number;
    checkpoint: number;
    elapsed: number;
    trickRotation: number;
    lastTrick: string;
    trail: readonly SummitRushTrail[];
    grinding: number;
    grindStartZ: number;
    motion: SummitRushMotion;
    grab: -1 | 0 | 1;
    edgeAngle: number;
    comShift: number;
    brakeAmount: number;
    brakeYaw: number;
    jumpPhase: SummitRushJumpPhase;
    jumpPhaseTime: number;
    landingCompression: number;
    jumpPitch: number;
}>;
const COURSE_LENGTH = 900, TRACK_LIMIT = 72;
export const SUMMIT_RUSH_CHECKPOINTS = Object.freeze([100, 280, 480, 690, COURSE_LENGTH]);
export const SUMMIT_RUSH_RAILS = Object.freeze([
    Object.freeze({ x: -12, z: 145, length: 48 }), Object.freeze({ x: 18, z: 370, length: 58 }),
    Object.freeze({ x: -10, z: 650, length: 64 }),
]);
function finite(value: number, fallback = 0): number { return Number.isFinite(value) ? value : fallback; }
/** AX-SNO-001 */
export function sampleSummitTerrain(x: number, z: number): number {
    return 118 - z * .085 - Math.abs(x) * .004;
}
/** AX-SNO-002 */
export function createSummitRushState(): SummitRushState {
    return Object.freeze({ phase: "ready", x: 0, z: 0, height: sampleSummitTerrain(0, 0) + 1.05, speed: 0,
        lateralSpeed: 0, verticalSpeed: 0, grounded: true, heading: 0, carve: 0, tuck: false, score: 0, combo: 0,
        multiplier: 1, checkpoint: 0, elapsed: 0, trickRotation: 0, lastTrick: "",
        trail: Object.freeze([]), grinding: -1, grindStartZ: 0, motion: "ride", grab: 0,
        edgeAngle: 0, comShift: 0, brakeAmount: 0, brakeYaw: 0,
        jumpPhase: "neutral", jumpPhaseTime: 0, landingCompression: 0, jumpPitch: 0 });
}
/** AX-SNO-003 */
export function advanceSummitRush(source: SummitRushState, input: SummitRushInput, dtValue: number): SummitRushState {
    if (input.restart)
        return createSummitRushState();
    const dt = Math.min(1 / 20, Math.max(0, finite(dtValue))), phase = source.phase === "ready" ? "racing" : source.phase;
    if (phase === "finished" || dt === 0)
        return source;
    const steer = Math.max(-1, Math.min(1, finite(input.steer)));
    const carve = source.carve + (steer - source.carve) * Math.min(1, dt * 6);
    const brakeAmount = source.brakeAmount + (Number(input.brake) - source.brakeAmount) * Math.min(1, dt * 5);
    const tuckBoost = input.tuck ? 5.5 : 0, braking = brakeAmount * 16;
    let speed = Math.min(38, Math.max(2, source.speed + (13 + tuckBoost - braking - source.speed * .39 - Math.abs(steer) * 2.1) * dt));
    let lateralSpeed = source.lateralSpeed + (carve * Math.min(22, speed * .72) - source.lateralSpeed * 5.8) * dt;
    let x = source.x + lateralSpeed * dt, z = source.z + speed * dt, verticalSpeed = source.verticalSpeed - 20 * dt;
    x = Math.max(-TRACK_LIMIT, Math.min(TRACK_LIMIT, x));
    if (Math.abs(x) >= TRACK_LIMIT)
        speed *= .985;
    const terrain = sampleSummitTerrain(x, z), previousTerrain = sampleSummitTerrain(source.x, source.z);
    let height = source.height + verticalSpeed * dt, grounded = false,
    score = source.score, combo = source.combo, multiplier = source.multiplier, trickRotation = source.trickRotation, lastTrick = source.lastTrick;
    let jumpPhase = source.jumpPhase, jumpPhaseTime = source.jumpPhaseTime + dt;
    let landingCompression = Math.max(0, source.landingCompression - dt * 2.5), launch = false;
    if (source.grounded && input.jump && jumpPhase !== "anticipation") {
        jumpPhase = "anticipation";
        jumpPhaseTime = 0;
    }
    if (source.grounded && jumpPhase === "anticipation" && jumpPhaseTime >= .18) {
        launch = true;
        jumpPhase = "takeoff";
        jumpPhaseTime = 0;
    }
    const lip = terrain - previousTerrain > .24 && speed > 14;
    if (source.grounded && !launch && !lip) {
        height = terrain + 1.05;
        verticalSpeed = 0;
        grounded = true;
    }
    else if (source.grounded && (lip || launch)) {
        verticalSpeed = (launch ? 8.2 : 6.8) + speed * .075;
        height = terrain + 1.2;
    }
    else if (height <= terrain + 1.05) {
        if (!source.grounded) {
            const landed = Math.abs(lateralSpeed) < 6.5 && Math.abs(carve) < .8;
            if (landed) {
                jumpPhase = "landing";
                jumpPhaseTime = 0;
                landingCompression = 1;
                lastTrick = "CLEAN LANDING";
            }
            else {
                combo = 0;
                multiplier = 1;
                speed *= .52;
                lastTrick = "ROUGH LANDING";
                jumpPhase = "failed";
                jumpPhaseTime = 0;
                landingCompression = 1;
            }
        }
        height = terrain + 1.05;
        verticalSpeed = 0;
        grounded = true;
        trickRotation = 0;
    }
    if (!grounded && jumpPhase === "takeoff" && jumpPhaseTime > .12) {
        jumpPhase = "air";
        jumpPhaseTime = 0;
    }
    if (grounded && (jumpPhase === "landing" || jumpPhase === "failed") && jumpPhaseTime >= .4) {
        jumpPhase = "neutral";
        jumpPhaseTime = 0;
        landingCompression = 0;
    }
    const railIndex = SUMMIT_RUSH_RAILS.findIndex(item => Math.abs(x - item.x) < 2.2 && z >= item.z && z <= item.z + item.length);
    let grinding = source.grinding, grindStartZ = source.grindStartZ;
    if (railIndex >= 0 && height < terrain + 2.4) {
        const rail = SUMMIT_RUSH_RAILS[railIndex]!;
        if (grinding < 0) {
            grinding = railIndex;
            grindStartZ = z;
        }
        x += (rail.x - x) * Math.min(1, dt * 12);
        height = terrain + 1.7;
        grounded = false;
        lastTrick = "RAIL GRIND";
    }
    else if (grinding >= 0) {
        const distance = Math.max(0, z - grindStartZ);
        if (distance >= 8) {
            combo += 1;
            multiplier = Math.min(8, 1 + Math.floor(combo / 2));
            score += Math.round(distance * 24) * multiplier;
            lastTrick = `${Math.round(distance)}m RAIL`;
        }
        grinding = -1;
        grindStartZ = 0;
    }
    let checkpoint = source.checkpoint;
    while (checkpoint < SUMMIT_RUSH_CHECKPOINTS.length && z >= SUMMIT_RUSH_CHECKPOINTS[checkpoint]!) {
        checkpoint++;
        score += 500 * checkpoint;
    }
    const nextPhase: SummitRushPhase = z >= COURSE_LENGTH ? "finished" : phase;
    const aged = source.trail.slice(-618).map(point => Object.freeze({ ...point, age: point.age + dt }));
    const pressure = .1 + Math.abs(steer) * .24 + Math.min(.12, speed * .003), boardHalfWidth = .72;
    const nextTrail = grounded ? [...aged,
        Object.freeze({ x: x - boardHalfWidth, z, depth: pressure, age: 0, edge: -1 as const }),
        Object.freeze({ x: x + boardHalfWidth, z, depth: pressure, age: 0, edge: 1 as const })] : aged;
    const grab = !grounded ? input.grab ?? 0 : 0;
    const motion: SummitRushMotion = source.grounded && !grounded ? "takeoff"
        : !grounded && grab < 0 ? "grab-left" : !grounded && grab > 0 ? "grab-right"
            : !grounded && input.trick ? "spin" : !grounded ? "air"
                : !source.grounded && grounded ? "land" : input.brake ? "brake"
                    : Math.abs(steer) > .1 ? "carve" : "ride";
    return Object.freeze({ phase: nextPhase, x, z: Math.min(z, COURSE_LENGTH), height, speed, lateralSpeed, verticalSpeed,
        grounded, heading: lateralSpeed * .025, carve, tuck: input.tuck, score, combo, multiplier, checkpoint,
        elapsed: source.elapsed + dt, trickRotation, lastTrick, trail: Object.freeze(nextTrail),
        grinding, grindStartZ, motion, grab, edgeAngle: carve * -.34, comShift: carve * .18,
        brakeAmount, brakeYaw: brakeAmount * .62, jumpPhase, jumpPhaseTime, landingCompression,
        jumpPitch: jumpPhase === "anticipation" ? -.12 : jumpPhase === "takeoff" ? .16
            : jumpPhase === "air" ? .08 : jumpPhase === "failed" ? -.18 : 0 });
}
/** AX-SNO-004 */
export function formatSummitTime(seconds: number): string {
    const safe = Math.max(0, finite(seconds)), minutes = Math.floor(safe / 60), remainder = safe - minutes * 60;
    return `${String(minutes).padStart(2, "0")}:${remainder.toFixed(2).padStart(5, "0")}`;
}
