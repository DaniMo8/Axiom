import { testPhysicsCapsuleAabb } from "./analytic-contacts.ts";
const LIMIT = 10000, MAX_OBSTACLES = 4096;
export interface PhysicsCharacterController {
    readonly generation: number;
    readonly byteLength: number;
    readonly closed: boolean;
}
export interface PhysicsCharacterControllerSnapshot {
    readonly x: number;
    readonly y: number;
    readonly z: number;
    readonly radius: number;
    readonly halfSegment: number;
    readonly skin: number;
    readonly slopeCosine: number;
    readonly stepHeight: number;
    readonly groundProbe: number;
    readonly grounded: boolean;
    readonly groundNormalX: number;
    readonly groundNormalY: number;
    readonly groundNormalZ: number;
    readonly generation: number;
    readonly byteLength: number;
}
interface State {
    query: Float64Array | null;
    initialX: number;
    initialY: number;
    initialZ: number;
    x: number;
    y: number;
    z: number;
    radius: number;
    halfSegment: number;
    skin: number;
    slopeCosine: number;
    stepHeight: number;
    groundProbe: number;
    maximumIterations: number;
    grounded: boolean;
    groundX: number;
    groundY: number;
    groundZ: number;
    generation: number;
    byteLength: number;
    closed: boolean;
    hitTime: number;
    hitX: number;
    hitY: number;
    hitZ: number;
}
const states = new WeakMap<PhysicsCharacterController, State>();
function requireCharacter(owner: PhysicsCharacterController): State {
    const state = states.get(owner);
    if (state === undefined || state.closed || state.query === null
        || !Object.isFrozen(owner))
        throw new TypeError("character controller is closed or foreign");
    return state;
}
function validateCharacterObstacles(obstacles: Float64Array, count: number): void {
    if (!(obstacles instanceof Float64Array) || !Number.isInteger(count)
        || count < 0 || count > MAX_OBSTACLES || obstacles.length < count * 6)
        throw new RangeError("character obstacles are invalid");
    for (let obstacle = 0; obstacle < count; obstacle += 1) {
        const offset = obstacle * 6;
        for (let axis = 0; axis < 6; axis += 1)
            if (!Number.isFinite(obstacles[offset + axis]) || Math.abs(obstacles[offset + axis]!) > LIMIT)
                throw new RangeError("character obstacle coordinate is invalid");
        if (obstacles[offset]! > obstacles[offset + 3]! || obstacles[offset + 1]! > obstacles[offset + 4]! || obstacles[offset + 2]! > obstacles[offset + 5]!)
            throw new RangeError("character obstacle bounds are invalid");
    }
}
function sweepCharacter(state: State, x: number, y: number, z: number, dx: number, dy: number, dz: number, obstacles: Float64Array, count: number): boolean {
    let found = false, best = 1, bestX = 0, bestY = 0, bestZ = 0;
    for (let obstacle = 0; obstacle < count; obstacle += 1) {
        const offset = obstacle * 6;
        let time = 0;
        for (let refinement = 0; refinement < 16 && time <= best; refinement += 1) {
            const px = x + dx * time, py = y + dy * time, pz = z + dz * time;
            testPhysicsCapsuleAabb(px, py - state.halfSegment, pz, px, py + state.halfSegment, pz, state.radius, obstacles[offset]!,
            obstacles[offset + 1]!, obstacles[offset + 2]!, obstacles[offset + 3]!, obstacles[offset + 4]!, obstacles[offset + 5]!, state.query!);
            const separation = state.query![0]!, nx = state.query![1]!, ny = state.query![2]!, nz = state.query![3]!, closing = dx * nx + dy * ny + dz * nz;
            if (separation <= state.skin + 1e-9) {
                if (closing > 1e-12 && time < best) {
                    found = true;
                    best = time;
                    bestX = nx;
                    bestY = ny;
                    bestZ = nz;
                }
                break;
            }
            if (closing <= 1e-12)
                break;
            const advance = (separation - state.skin) / closing;
            if (advance <= 1e-7)
                break;
            time += advance;
            if (time > 1 + 1e-9)
                break;
        }
    }
    state.hitTime = Math.min(1, Math.max(0, best));
    state.hitX = bestX;
    state.hitY = bestY;
    state.hitZ = bestZ;
    return found;
}
function characterSeparated(state: State, x: number, y: number, z: number, obstacles: Float64Array, count: number): boolean {
    for (let obstacle = 0; obstacle < count; obstacle += 1) {
        const offset = obstacle * 6;
        testPhysicsCapsuleAabb(x, y - state.halfSegment, z, x, y + state.halfSegment, z, state.radius, obstacles[offset]!,
        obstacles[offset + 1]!, obstacles[offset + 2]!, obstacles[offset + 3]!, obstacles[offset + 4]!, obstacles[offset + 5]!, state.query!);
        if (state.query![0]! < -state.skin)
            return false;
    }
    return true;
}
/** AX-PHY-046 */
export function createPhysicsCharacterController(x: number, y: number, z: number, radius: number, halfSegment:
number, skin: number, slopeCosine: number, stepHeight: number, groundProbe: number, maximumIterations: number): PhysicsCharacterController {
    if (![x, y, z].every(value => Number.isFinite(value) && Math.abs(value) <= LIMIT)
        || !Number.isFinite(radius) || radius < 1e-4 || radius > 10 || !Number.isFinite(halfSegment) || halfSegment < 1e-4 || halfSegment > 10
        || !Number.isFinite(skin) || skin < 1e-5 || skin > Math.min(radius / 2, .1) || !Number.isFinite(slopeCosine) || slopeCosine < 0 || slopeCosine > 1
        || !Number.isFinite(stepHeight) || stepHeight < 0 || stepHeight > 2 || !Number.isFinite(groundProbe) || groundProbe < 0 || groundProbe > 2
        || !Number.isInteger(maximumIterations) || maximumIterations < 1 || maximumIterations > 8)
        throw new RangeError("character configuration is invalid");
    const query
    = new Float64Array(7), state: State = { query, initialX: x, initialY: y, initialZ: z, x, y, z, radius, halfSegment, skin, slopeCosine, stepHeight,
        groundProbe, maximumIterations, grounded: false, groundX: 0, groundY: 1, groundZ: 0, generation: 0, byteLength: query.byteLength, closed: false,
        hitTime: 1, hitX: 0, hitY: 0, hitZ: 0 };
    const owner = Object.freeze(Object.defineProperties({}, { generation: { enumerable: true, get: () => state.generation },
        byteLength: { enumerable: true,
            get: () => state.closed ? 0 : state.byteLength }, closed: { enumerable: true, get: () => state.closed } })) as PhysicsCharacterController;
    states.set(owner, state);
    return owner;
}
/** AX-PHY-047 */
export function movePhysicsCharacterController(owner:
PhysicsCharacterController, obstacles: Float64Array, obstacleCount: number, dx: number, dy: number, dz: number, output: Float64Array): void {
    const state = requireCharacter(owner);
    validateCharacterObstacles(obstacles, obstacleCount);
    if (!Number.isFinite(dx) || Math.abs(dx) > 100 || !Number.isFinite(dy) || Math.abs(dy) > 100 || !Number.isFinite(dz) || Math.abs(dz) > 100
        || !(output instanceof Float64Array) || output.length < 12)
        throw new RangeError("character movement is invalid");
    const startX = state.x, startY = state.y, startZ = state.z;
    let x = startX, y = startY, z = startZ,
    remainingX = dx, remainingY = dy, remainingZ = dz, collisions = 0, usedIterations = 0, grounded = false, groundX = 0, groundY = 1, groundZ = 0;
    for (let iteration = 0; iteration < state.maximumIterations; iteration += 1) {
        let deepest = state.skin, normalX = 0, normalY = 0, normalZ = 0;
        for (let obstacle = 0; obstacle < obstacleCount; obstacle += 1) {
            const offset = obstacle * 6;
            testPhysicsCapsuleAabb(x, y - state.halfSegment, z, x, y + state.halfSegment, z, state.radius, obstacles[offset]!,
            obstacles[offset + 1]!, obstacles[offset + 2]!, obstacles[offset + 3]!, obstacles[offset + 4]!, obstacles[offset + 5]!, state.query!);
            if (state.query![0]! < deepest) {
                deepest = state.query![0]!;
                normalX = state.query![1]!;
                normalY = state.query![2]!;
                normalZ = state.query![3]!;
            }
        }
        if (deepest >= state.skin)
            break;
        const correction = Math.min(state.stepHeight + state.radius, state.skin - deepest);
        x -= normalX * correction;
        y -= normalY * correction;
        z -= normalZ * correction;
        collisions += 1;
        usedIterations += 1;
    }
    for (let iteration = 0; iteration < state.maximumIterations; iteration += 1) {
        usedIterations += 1;
        if (Math.hypot(remainingX, remainingY, remainingZ) < 1e-10)
            break;
        if (!sweepCharacter(state, x, y, z, remainingX, remainingY, remainingZ, obstacles, obstacleCount)) {
            x += remainingX;
            y += remainingY;
            z += remainingZ;
            break;
        }
        collisions += 1;
        const wallTime = state.hitTime, wallX = state.hitX, wallY = state.hitY, wallZ = state.hitZ;
        if (state.grounded && state.stepHeight > 0 && -wallY < state.slopeCosine
            && !sweepCharacter(state, x, y, z, 0, state.stepHeight, 0, obstacles, obstacleCount)) {
            const raisedY = y + state.stepHeight;
            if (!sweepCharacter(state, x, raisedY, z, remainingX, 0, remainingZ, obstacles, obstacleCount)) {
                const steppedX = x + remainingX, steppedZ = z + remainingZ, down = state.stepHeight + state.groundProbe;
                if (sweepCharacter(state, steppedX, raisedY, steppedZ, 0, -down, 0, obstacles, obstacleCount)
                    && -state.hitY >= state.slopeCosine) {
                    x = steppedX;
                    y = raisedY - down * state.hitTime;
                    z = steppedZ;
                    remainingX = 0;
                    remainingY = 0;
                    remainingZ = 0;
                    grounded = true;
                    groundX = -state.hitX;
                    groundY = -state.hitY;
                    groundZ = -state.hitZ;
                    break;
                }
            }
        }
        state.hitTime = wallTime;
        state.hitX = wallX;
        state.hitY = wallY;
        state.hitZ = wallZ;
        const time = Math.max(0, state.hitTime - 1e-7), advanceX = remainingX * time, advanceY = remainingY * time, advanceZ = remainingZ * time;
        x += advanceX;
        y += advanceY;
        z += advanceZ;
        const scale = 1 - time;
        remainingX *= scale;
        remainingY *= scale;
        remainingZ *= scale;
        const closing = remainingX * state.hitX + remainingY * state.hitY + remainingZ * state.hitZ;
        if (closing > 0) {
            remainingX -= state.hitX * closing;
            remainingY -= state.hitY * closing;
            remainingZ -= state.hitZ * closing;
        }
        if (-state.hitY >= state.slopeCosine) {
            grounded = true;
            groundX = -state.hitX;
            groundY = -state.hitY;
            groundZ = -state.hitZ;
        }
    }
    if (dy <= 0 && state.groundProbe > 0 && sweepCharacter(state, x, y, z, 0, -state.groundProbe, 0, obstacles, obstacleCount)
        && -state.hitY >= state.slopeCosine) {
        y -= state.groundProbe * state.hitTime;
        grounded = true;
        groundX = -state.hitX;
        groundY = -state.hitY;
        groundZ = -state.hitZ;
    }
    if (![x, y, z].every(value => Number.isFinite(value) && Math.abs(value) <= LIMIT))
        throw new RangeError("character movement exceeds coordinate limits");
    state.x = x;
    state.y = y;
    state.z = z;
    state.grounded = grounded;
    state.groundX = groundX;
    state.groundY = groundY;
    state.groundZ = groundZ;
    state.generation += 1;
    output[0] = x;
    output[1] = y;
    output[2] = z;
    output[3] = x - startX;
    output[4] = y - startY;
    output[5] = z - startZ;
    output[6] = grounded ? 1 : 0;
    output[7] = groundX;
    output[8] = groundY;
    output[9] = groundZ;
    output[10] = collisions;
    output[11] = usedIterations;
}
/** AX-PHY-048 */
export function teleportPhysicsCharacterController(owner:
PhysicsCharacterController, obstacles: Float64Array, obstacleCount: number, x: number, y: number, z: number): void {
    const state = requireCharacter(owner);
    validateCharacterObstacles(obstacles, obstacleCount);
    if (![x, y, z].every(value => Number.isFinite(value) && Math.abs(value) <= LIMIT)
        || !characterSeparated(state, x, y, z, obstacles, obstacleCount))
        throw new RangeError("character teleport is invalid");
    state.x = x;
    state.y = y;
    state.z = z;
    state.grounded = false;
    state.groundX = 0;
    state.groundY = 1;
    state.groundZ = 0;
    state.generation += 1;
}
/** AX-PHY-049 */
export function resetPhysicsCharacterController(owner: PhysicsCharacterController): void {
    const state = requireCharacter(owner);
    state.x = state.initialX;
    state.y = state.initialY;
    state.z = state.initialZ;
    state.grounded = false;
    state.groundX = 0;
    state.groundY = 1;
    state.groundZ = 0;
    state.generation += 1;
}
/** AX-PHY-050 */
export function readPhysicsCharacterControllerSnapshot(owner: PhysicsCharacterController): PhysicsCharacterControllerSnapshot {
    const state = requireCharacter(owner);
    return Object.freeze({
        x: state.x, y: state.y, z: state.z, radius: state.radius, halfSegment: state.halfSegment, skin: state.skin, slopeCosine: state.slopeCosine,
        stepHeight: state.stepHeight, groundProbe: state.groundProbe, grounded: state.grounded, groundNormalX: state.groundX, groundNormalY: state.groundY,
        groundNormalZ: state.groundZ, generation: state.generation, byteLength: state.byteLength
    });
}
/** AX-PHY-051 */
export function destroyPhysicsCharacterController(owner: PhysicsCharacterController): void {
    const state = states.get(owner);
    if (state === undefined || !Object.isFrozen(owner))
        throw new TypeError("character controller is foreign");
    if (state.closed)
        return;
    state.query = null;
    state.byteLength = 0;
    state.closed = true;
}
