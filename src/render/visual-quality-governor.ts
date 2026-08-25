export type VisualQualityTier = "safe" | "balanced" | "showcase";
export interface VisualQualityObservation {
    readonly cpuMs: number;
    readonly gpuMs: number;
    readonly gpuBytes: number;
    readonly overflowCount: number;
    readonly visible: boolean;
}
export interface VisualQualityGovernor {
    readonly generation: number;
    readonly level: number;
    readonly byteLength: number;
    readonly closed: boolean;
}
export interface VisualQualitySnapshot {
    readonly tier: VisualQualityTier;
    readonly level: number;
    readonly reducedMotion: boolean;
    readonly generation: number;
    readonly overloadStreak: number;
    readonly headroomStreak: number;
    readonly cooldown: number;
    readonly meanCpuMs: number;
    readonly meanGpuMs: number;
    readonly byteLength: number;
}
interface State {
    observations: Float32Array | null;
    tier: VisualQualityTier;
    ceiling: number;
    level: number;
    reducedMotion: boolean;
    cursor: number;
    count: number;
    cpuSum: number;
    gpuSum: number;
    gpuCount: number;
    overloadStreak: number;
    headroomStreak: number;
    cooldown: number;
    generation: number;
    closed: boolean;
}
const states = new WeakMap<VisualQualityGovernor, State>();
const tierLevels: Readonly<Record<VisualQualityTier, number>> = Object.freeze({ safe: 0, balanced: 1, showcase: 2 });
const cpuTargets = [8, 4, 6] as const, gpuTargets = [22, 12, 14] as const;
const memoryTargets = [268435456, 536870912, 1073741824] as const;
function requireGovernor(owner: VisualQualityGovernor): State {
    const state = states.get(owner);
    if (state === undefined || state.closed || state.observations === null || !Object.isFrozen(owner))
        throw new TypeError("visual quality governor is closed or foreign");
    return state;
}
function requireTier(tier: VisualQualityTier): number {
    const level = tierLevels[tier];
    if (level === undefined)
        throw new RangeError("visual quality tier is invalid");
    return level;
}
function setLevel(state: State, level: number): void {
    const next = Math.max(0, Math.min(state.ceiling, level));
    if (next === state.level)
        return;
    state.level = next;
    state.generation += 1;
    state.cooldown = 60;
    state.overloadStreak = 0;
    state.headroomStreak = 0;
}
/** AX-QLT-001 */
export function createVisualQualityGovernor(tier: VisualQualityTier, reducedMotion: boolean): VisualQualityGovernor {
    const ceiling = requireTier(tier);
    if (typeof reducedMotion !== "boolean")
        throw new RangeError("reduced motion is invalid");
    let state: State;
    const owner = Object.freeze(Object.defineProperties({}, {
        generation: { enumerable: true, get: () => state.generation }, level: { enumerable: true, get: () => state.level },
        byteLength: { enumerable: true, get: () => state.closed ? 0 : 144 }, closed: { enumerable: true, get: () => state.closed }
    })) as VisualQualityGovernor;
    state = { observations: new Float32Array(24), tier, ceiling, level: ceiling,
        reducedMotion, cursor: 0, count: 0, cpuSum: 0, gpuSum: 0, gpuCount: 0, overloadStreak: 0,
        headroomStreak: 0, cooldown: 0, generation: 0, closed: false };
    states.set(owner, state);
    return owner;
}
/** AX-QLT-002 */
export function updateVisualQualityGovernor(owner: VisualQualityGovernor, observation: VisualQualityObservation): number {
    const state = requireGovernor(owner);
    if (!Object.isFrozen(observation) || !Number.isFinite(observation.cpuMs)
        || observation.cpuMs < 0 || observation.cpuMs > 60000 || !(Number.isNaN(observation.gpuMs)
        || Number.isFinite(observation.gpuMs) && observation.gpuMs >= 0 && observation.gpuMs <= 60000)
        || !Number.isSafeInteger(observation.gpuBytes) || observation.gpuBytes < 0 || observation.gpuBytes > 2 ** 40
        || !Number.isInteger(observation.overflowCount) || observation.overflowCount < 0
        || observation.overflowCount > 0xffffffff || typeof observation.visible !== "boolean")
        throw new RangeError("visual quality observation is invalid");
    if (!observation.visible)
        return state.level;
    const ring = state.observations!, index = state.cursor * 2;
    if (state.count === 12) {
        state.cpuSum -= ring[index]!;
        if (!Number.isNaN(ring[index + 1]!)) {
            state.gpuSum -= ring[index + 1]!;
            state.gpuCount -= 1;
        }
    }
    else
        state.count += 1;
    ring[index] = Math.fround(observation.cpuMs);
    ring[index + 1] = Math.fround(observation.gpuMs);
    state.cpuSum += ring[index]!;
    if (!Number.isNaN(ring[index + 1]!)) {
        state.gpuSum += ring[index + 1]!;
        state.gpuCount += 1;
    }
    state.cursor = (state.cursor + 1) % 12;
    if (observation.gpuBytes > memoryTargets[state.level]! || observation.overflowCount > 0) {
        setLevel(state, state.level - 1);
        return state.level;
    }
    if (state.cooldown > 0)
        state.cooldown -= 1;
    const overloaded = observation.cpuMs > cpuTargets[state.level]!
        || !Number.isNaN(observation.gpuMs) && observation.gpuMs > gpuTargets[state.level]!;
    const headroom = observation.cpuMs < cpuTargets[state.level]! * .75
        && (Number.isNaN(observation.gpuMs) || observation.gpuMs < gpuTargets[state.level]! * .75);
    if (overloaded) {
        state.overloadStreak += 1;
        state.headroomStreak = 0;
    }
    else if (headroom) {
        state.headroomStreak += 1;
        state.overloadStreak = 0;
    }
    else {
        state.overloadStreak = 0;
        state.headroomStreak = 0;
    }
    if (state.cooldown === 0 && state.overloadStreak >= 3)
        setLevel(state, state.level - 1);
    else if (state.cooldown === 0 && state.headroomStreak >= 120)
        setLevel(state, state.level + 1);
    return state.level;
}
/** AX-QLT-003 */
export function setVisualQualityTier(owner: VisualQualityGovernor, tier: VisualQualityTier, reducedMotion: boolean): void {
    const state = requireGovernor(owner), ceiling = requireTier(tier);
    if (typeof reducedMotion !== "boolean")
        throw new RangeError("reduced motion is invalid");
    if (state.tier === tier && state.reducedMotion === reducedMotion)
        return;
    state.tier = tier;
    state.ceiling = ceiling;
    state.reducedMotion = reducedMotion;
    state.level = ceiling;
    state.overloadStreak = 0;
    state.headroomStreak = 0;
    state.cooldown = 60;
    state.generation += 1;
}
/** AX-QLT-004 */
export function writeVisualQualityProfile(owner: VisualQualityGovernor, output: Float32Array): number {
    const state = requireGovernor(owner);
    if (!(output instanceof Float32Array) || output.length !== 10)
        throw new RangeError("visual quality output is invalid");
    const profiles = [
        [.5, 1, 512, 12, 2, 8, .25, 8, 4, 0], [.75, 2, 1024, 4, 8, 16, .5, 4, 2, 3],
        [1, 3, 2048, 1, 16, 32, 1, 2, 1, 15]
    ] as const, profile = profiles[state.level]!;
    for (let index = 0; index < 10; index += 1)
        output[index] = profile[index]!;
    if (state.reducedMotion)
        output[9] = Math.fround(output[9]! & ~12);
    return 10;
}
/** AX-QLT-005 */
export function readVisualQualitySnapshot(owner: VisualQualityGovernor): VisualQualitySnapshot {
    const state = requireGovernor(owner);
    return Object.freeze({ tier: state.tier, level: state.level, reducedMotion: state.reducedMotion, generation: state.generation,
        overloadStreak: state.overloadStreak, headroomStreak: state.headroomStreak, cooldown: state.cooldown,
        meanCpuMs: state.count === 0 ? 0 : state.cpuSum / state.count,
        meanGpuMs: state.gpuCount === 0 ? Number.NaN : state.gpuSum / state.gpuCount, byteLength: 144 });
}
/** AX-QLT-006 */
export function destroyVisualQualityGovernor(owner: VisualQualityGovernor): void {
    const state = states.get(owner);
    if (state === undefined || !Object.isFrozen(owner))
        throw new TypeError("visual quality governor is foreign");
    if (state.closed)
        return;
    state.observations = null;
    state.closed = true;
}
