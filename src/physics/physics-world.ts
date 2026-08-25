import { testSphereSphereContact } from "./analytic-contacts.ts";
const durable = /^[0-9a-f]{32}$/u, STEP = 1 / 60, LIMIT = 10000, SPEED = 1000;
export type PhysicsShapeDefinition = Readonly<Record<string, unknown>>;
export interface PhysicsShapeCatalog {
    readonly shapeCount: number;
    readonly byteLength: number;
    readonly closed: boolean;
}
export interface PhysicsBodyDefinition {
    readonly id: string;
    readonly shapeId: string;
    readonly type: "static" | "dynamic" | "kinematic";
    readonly positionX: number;
    readonly positionY: number;
    readonly positionZ: number;
    readonly velocityX: number;
    readonly velocityY: number;
    readonly velocityZ: number;
    readonly mass: number;
    readonly friction: number;
    readonly restitution: number;
    readonly bullet: boolean;
    readonly sensor: boolean;
}
export interface PhysicsWorld {
    readonly capacity: number;
    readonly bodyCount: number;
    readonly tick: number;
    readonly generation: number;
    readonly byteLength: number;
    readonly closed: boolean;
}
export interface PhysicsStepReceipt {
    readonly tick: number;
    readonly activeBodies: number;
    readonly candidatePairs: number;
    readonly contacts: number;
    readonly sensorOverlaps: number;
    readonly slept: number;
    readonly woke: number;
    readonly ccdClamps: number;
    readonly solverIterations: number;
    readonly generation: number;
    readonly stateHash: number;
}
export interface PhysicsWorldSnapshot {
    readonly bodies: readonly Readonly<{
        readonly id: string;
        readonly handle: number;
        readonly shapeId: string;
        readonly type: string;
        readonly position: readonly number[];
        readonly velocity: readonly number[];
        readonly asleep: boolean;
    }>[];
    readonly tick: number;
    readonly generation: number;
    readonly stateHash: number;
    readonly byteLength: number;
}
interface CatalogState {
    ids: readonly string[] | null;
    kinds: Uint8Array | null;
    parameters: Float64Array | null;
    byteLength: number;
    closed: boolean;
}
interface WorldState {
    shapeIds: readonly string[] | null;
    shapeKinds: Uint8Array | null;
    shapeParameters: Float64Array | null;
    shapeRanks: Map<string, number> | null;
    ids: (string | null)[] | null;
    idWords: Uint32Array | null;
    generations: Uint32Array | null;
    occupied: Uint8Array | null;
    types: Uint8Array | null;
    shapes: Uint16Array | null;
    positions: Float64Array | null;
    velocities: Float64Array | null;
    workPositions: Float64Array | null;
    workVelocities: Float64Array | null;
    inverseMasses: Float64Array | null;
    frictions: Float64Array | null;
    restitutions: Float64Array | null;
    bullets: Uint8Array | null;
    sensors: Uint8Array | null;
    asleep: Uint8Array | null;
    workAsleep: Uint8Array | null;
    quietTicks: Uint16Array | null;
    workQuietTicks: Uint16Array | null;
    order: Uint32Array | null;
    planeOrder: Uint32Array | null;
    pairA: Uint32Array | null;
    pairB: Uint32Array | null;
    normalX: Float64Array | null;
    normalY: Float64Array | null;
    normalZ: Float64Array | null;
    penetration: Float64Array | null;
    contactSensors: Uint8Array | null;
    contactOutput: Float64Array | null;
    capacity: number;
    pairCapacity: number;
    contactCapacity: number;
    gravityX: number;
    gravityY: number;
    gravityZ: number;
    velocityIterations: number;
    positionIterations: number;
    sleepThreshold: number;
    sleepTicks: number;
    count: number;
    tick: number;
    generation: number;
    stateHash: number;
    lastPairs: number;
    lastContacts: number;
    lastSensors: number;
    workPairs: number;
    workContacts: number;
    workSensors: number;
    stepping: boolean;
    byteLength: number;
    closed: boolean;
}
const catalogs = new WeakMap<PhysicsShapeCatalog, CatalogState>(), worlds = new WeakMap<PhysicsWorld, WorldState>();
function exactArray(value: unknown, minimum: number, maximum: number): value is readonly unknown[] {
    return Array.isArray(value) && Object.isFrozen(value) && value.length >= minimum && value.length <= maximum
        && Reflect.ownKeys(value).length === value.length + 1;
}
function exactRecord(value: unknown, keys: readonly string[]): value is Readonly<Record<string, unknown>> {
    if (typeof value !== "object" || value === null || Array.isArray(value) || !Object.isFrozen(value))
        return false;
    const actual = Object.keys(value).sort(), expected = [...keys].sort();
    return actual.length === expected.length && actual.every((key, index) => key === expected[index]);
}
function requireCatalog(owner: PhysicsShapeCatalog): CatalogState {
    const state = catalogs.get(owner);
    if (state === undefined || state.closed || state.ids === null || !Object.isFrozen(owner))
        throw new TypeError("physics catalog is closed or foreign");
    return state;
}
function requireWorld(owner: PhysicsWorld): WorldState {
    const state = worlds.get(owner);
    if (state === undefined || state.closed || state.ids === null || !Object.isFrozen(owner))
        throw new TypeError("physics world is closed or foreign");
    return state;
}
function finiteCoordinate(value: unknown): value is number { return typeof value === "number" && Number.isFinite(value) && Math.abs(value) <= LIMIT; }
/** AX-PHY-001 */
export function createPhysicsShapeCatalog(definitions: readonly PhysicsShapeDefinition[]): PhysicsShapeCatalog {
    if (!exactArray(definitions, 1, 8192))
        throw new TypeError("physics shape definitions are invalid");
    const ordered = [...definitions].sort((left, right) => String(left["id"]) < String(right["id"]) ?
        -1 : 1), ids: string[] = [], kinds = new Uint8Array(definitions.length), parameters = new Float64Array(definitions.length * 4);
    for (let rank = 0; rank < ordered.length; rank += 1) {
        const value = ordered[rank]!, shapeId = value["id"], kind = value["kind"];
        if (typeof shapeId !== "string" || !durable.test(shapeId) || (rank > 0 && shapeId === ids[rank - 1]))
            throw new TypeError("physics shape ID is invalid");
        ids.push(shapeId);
        if (kind === "sphere") {
            if (!exactRecord(value, ["id", "kind", "radius"]) || typeof value["radius"] !== "number"
                || !Number.isFinite(value["radius"]) || value["radius"] < 1e-4 || value["radius"] > 1e4)
                throw new RangeError("sphere shape is invalid");
            kinds[rank] = 1;
            parameters[rank * 4] = value["radius"];
        }
        else if (kind === "plane") {
            if (!exactRecord(value, ["id", "kind", "normalX", "normalY", "normalZ", "offset"])
                || !finiteCoordinate(value["normalX"]) || !finiteCoordinate(value["normalY"]) || !finiteCoordinate(value["normalZ"])
                || !finiteCoordinate(value["offset"]))
                throw new RangeError("plane shape is invalid");
            const length = Math.hypot(value["normalX"], value["normalY"], value["normalZ"]);
            if (Math.abs(length - 1) > 1e-12)
                throw new RangeError("plane normal is not normalized");
            kinds[rank] = 2;
            parameters[rank * 4] = value["normalX"];
            parameters[rank * 4 + 1] = value["normalY"];
            parameters[rank * 4 + 2] = value["normalZ"];
            parameters[rank * 4 + 3] = value["offset"];
        }
        else
            throw new TypeError("physics shape kind is unsupported");
    }
    const byteLength = kinds.byteLength + parameters.byteLength
        + ids.reduce((sum, id) => sum + id.length * 2, 0), state: CatalogState = { ids: Object.freeze(ids), kinds, parameters, byteLength, closed: false };
    const facade = Object.freeze(Object.defineProperties({}, { shapeCount: { enumerable: true, get: () => state.ids?.length ?? 0 },
        byteLength: { enumerable: true, get: () => state.byteLength }, closed: { enumerable: true, get: () => state.closed } })) as PhysicsShapeCatalog;
    catalogs.set(facade, state);
    return facade;
}
/** AX-PHY-002 */
export function createPhysicsWorld(catalog: PhysicsShapeCatalog, capacity: number, pairCapacity: number, contactCapacity: number, gravityX: number,
gravityY: number, gravityZ: number, velocityIterations: number, positionIterations: number, sleepThreshold: number, sleepTicks: number): PhysicsWorld {
    const source = requireCatalog(catalog);
    if (!Number.isSafeInteger(capacity) || capacity < 1 || capacity > 2048 || !Number.isSafeInteger(pairCapacity) || pairCapacity < 1
        || pairCapacity > 32768 || !Number.isSafeInteger(contactCapacity) || contactCapacity < 1 || contactCapacity > 16384
        || !finiteCoordinate(gravityX) || !finiteCoordinate(gravityY) || !finiteCoordinate(gravityZ) || !Number.isInteger(velocityIterations)
        || velocityIterations < 1 || velocityIterations > 16 || !Number.isInteger(positionIterations) || positionIterations < 1
        || positionIterations > 4 || !Number.isFinite(sleepThreshold) || sleepThreshold < 0 || sleepThreshold > 10
        || !Number.isInteger(sleepTicks) || sleepTicks < 1 || sleepTicks > 65535)
        throw new RangeError("physics world limits are invalid");
    const ids = Array<string | null>(capacity).fill(null), idWords = new Uint32Array(capacity * 4),
    generations = new Uint32Array(capacity), occupied = new Uint8Array(capacity), types = new Uint8Array(capacity), shapes = new Uint16Array(capacity),
    positions = new Float64Array(capacity * 3), velocities = new Float64Array(capacity * 3), workPositions = new Float64Array(capacity * 3),
    workVelocities = new Float64Array(capacity * 3), inverseMasses = new Float64Array(capacity), frictions = new Float64Array(capacity), restitutions
    = new Float64Array(capacity), bullets = new Uint8Array(capacity), sensors = new Uint8Array(capacity), asleep = new Uint8Array(capacity), workAsleep
    = new Uint8Array(capacity), quietTicks = new Uint16Array(capacity), workQuietTicks = new Uint16Array(capacity), order = new Uint32Array(capacity),
    planeOrder = new Uint32Array(capacity), pairA = new Uint32Array(contactCapacity), pairB = new Uint32Array(contactCapacity),
    normalX = new Float64Array(contactCapacity), normalY = new Float64Array(contactCapacity), normalZ = new Float64Array(contactCapacity),
    penetration = new Float64Array(contactCapacity), contactSensors = new Uint8Array(contactCapacity), contactOutput = new Float64Array(4);
    generations.fill(1);
    const arrays = [idWords, generations, occupied, types, shapes, positions, velocities, workPositions, workVelocities, inverseMasses, frictions,
        restitutions, bullets, sensors, asleep, workAsleep, quietTicks, workQuietTicks, order, planeOrder, pairA, pairB, normalX, normalY, normalZ, penetration,
        contactSensors, contactOutput], byteLength = arrays.reduce((sum, value) => sum + value.byteLength, 0) + source.kinds!.byteLength
        + source.parameters!.byteLength + source.ids!.reduce((sum, id) => sum + id.length * 2, 0), state:
        WorldState = { shapeIds: Object.freeze([...source.ids!]), shapeKinds: source.kinds!.slice(), shapeParameters: source.parameters!.slice(),
        shapeRanks: new Map(source.ids!.map((id, rank) => [id, rank] as const)), ids, idWords, generations, occupied, types, shapes, positions,
        velocities, workPositions, workVelocities, inverseMasses, frictions, restitutions, bullets, sensors, asleep, workAsleep, quietTicks,
        workQuietTicks, order, planeOrder, pairA, pairB, normalX, normalY, normalZ, penetration, contactSensors, contactOutput, capacity, pairCapacity,
        contactCapacity, gravityX, gravityY, gravityZ, velocityIterations, positionIterations, sleepThreshold, sleepTicks, count: 0, tick: 0,
        generation: 0, stateHash: 2166136261, lastPairs: 0, lastContacts: 0, lastSensors: 0, workPairs: 0, workContacts: 0,
        workSensors: 0, stepping: false, byteLength, closed: false };
    const facade = Object.freeze(Object.defineProperties({}, { capacity: { enumerable: true, value: capacity },
        bodyCount: { enumerable: true, get: () => state.count }, tick: { enumerable: true, get: () => state.tick },
        generation: { enumerable: true, get: () => state.generation }, byteLength: { enumerable: true, get: () => state.byteLength },
        closed: { enumerable: true, get: () => state.closed } })) as PhysicsWorld;
    worlds.set(facade, state);
    return facade;
}
function decodeHandle(state: WorldState, handle: number): number {
    if (!Number.isSafeInteger(handle) || handle < 1)
        throw new TypeError("physics body handle is invalid");
    const slot = (handle - 1) % state.capacity, generation = Math.floor((handle - 1) / state.capacity);
    if (state.occupied![slot] !== 1 || state.generations![slot] !== generation)
        throw new TypeError("physics body handle is stale");
    return slot;
}
function validateIdle(state: WorldState): void {
    if (state.stepping)
        throw new Error("physics world is stepping");
}
/** AX-PHY-003 */
export function allocatePhysicsBody(world: PhysicsWorld, definition: Readonly<PhysicsBodyDefinition>): number {
    const state = requireWorld(world);
    validateIdle(state);
    if (!exactRecord(definition, ["id", "shapeId", "type", "positionX", "positionY", "positionZ", "velocityX", "velocityY", "velocityZ", "mass",
        "friction", "restitution", "bullet", "sensor"]) || !durable.test(definition.id) || state.ids!.includes(definition.id)
        || !durable.test(definition.shapeId) || !finiteCoordinate(definition.positionX) || !finiteCoordinate(definition.positionY)
        || !finiteCoordinate(definition.positionZ) || !Number.isFinite(definition.velocityX) || !Number.isFinite(definition.velocityY)
        || !Number.isFinite(definition.velocityZ) || Math.hypot(definition.velocityX, definition.velocityY, definition.velocityZ) > SPEED
        || !Number.isFinite(definition.friction) || definition.friction < 0 || definition.friction > 4
        || !Number.isFinite(definition.restitution) || definition.restitution < 0 || definition.restitution > 1
        || typeof definition.bullet !== "boolean" || typeof definition.sensor !== "boolean"
        || (definition.type !== "static" && definition.type !== "dynamic" && definition.type !== "kinematic")
        || (definition.type === "static" && (definition.velocityX !== 0 || definition.velocityY !== 0 || definition.velocityZ !== 0)))
        throw new TypeError("physics body definition is invalid");
    const shape = state.shapeRanks!.get(definition.shapeId);
    if (shape === undefined)
        throw new RangeError("physics body shape is unknown");
    if (state.shapeKinds![shape] === 2 && definition.type !== "static")
        throw new TypeError("physics plane body must be static");
    if (definition.type === "dynamic" ? !Number.isFinite(definition.mass) || definition.mass < 1e-4 || definition.mass > 1e8 : definition.mass !== 0)
        throw new RangeError("physics body mass is invalid");
    const slot = state.occupied!.indexOf(0);
    if (slot < 0)
        throw new RangeError("physics body capacity is exhausted");
    const generation = state.generations![slot]!, handle = generation * state.capacity + slot + 1;
    if (!Number.isSafeInteger(handle))
        throw new RangeError("physics body handle is exhausted");
    state.ids![slot] = definition.id;
    for (let word = 0; word < 4; word += 1)
        state.idWords![slot * 4 + word] = Number.parseInt(definition.id.slice(word * 8, word * 8 + 8), 16);
    state.types![slot] = definition.type === "static" ? 1 : definition.type === "dynamic" ? 2 : 3;
    state.shapes![slot] = shape;
    state.positions!.set([definition.positionX, definition.positionY, definition.positionZ], slot * 3);
    state.velocities!.set([definition.velocityX, definition.velocityY, definition.velocityZ], slot * 3);
    state.inverseMasses![slot] = definition.type === "dynamic" ? 1 / definition.mass : 0;
    state.frictions![slot] = definition.friction;
    state.restitutions![slot] = definition.restitution;
    state.bullets![slot] = definition.bullet ? 1 : 0;
    state.sensors![slot] = definition.sensor ? 1 : 0;
    state.occupied![slot] = 1;
    state.count += 1;
    state.byteLength += definition.id.length * 2;
    state.generation += 1;
    return handle;
}
/** AX-PHY-004 */
export function releasePhysicsBody(world: PhysicsWorld, handle: number): void {
    const state = requireWorld(world);
    validateIdle(state);
    const slot = decodeHandle(state, handle), next = state.generations![slot]! + 1;
    state.byteLength -= state.ids![slot]!.length * 2;
    state.ids![slot] = null;
    state.count -= 1;
    state.types![slot] = 0;
    state.shapes![slot] = 0;
    state.positions!.fill(0, slot * 3, slot * 3 + 3);
    state.velocities!.fill(0, slot * 3, slot * 3 + 3);
    state.asleep![slot] = 0;
    state.quietTicks![slot] = 0;
    if (next <= 0xffffffff) {
        state.generations![slot] = next;
        state.occupied![slot] = 0;
    }
    else
        state.occupied![slot] = 2;
    state.lastPairs = 0;
    state.lastContacts = 0;
    state.lastSensors = 0;
    state.generation += 1;
}
/** AX-PHY-005 */
export function applyPhysicsBodyImpulse(world: PhysicsWorld, handle: number, impulseX: number, impulseY: number, impulseZ: number): void {
    const state = requireWorld(world);
    validateIdle(state);
    const slot = decodeHandle(state, handle);
    if (state.types![slot] !== 2 || state.sensors![slot] !== 0 || !Number.isFinite(impulseX) || !Number.isFinite(impulseY)
        || !Number.isFinite(impulseZ) || Math.abs(impulseX) > 1e12 || Math.abs(impulseY) > 1e12 || Math.abs(impulseZ) > 1e12)
        throw new RangeError("physics impulse is invalid");
    const vx = state.velocities![slot * 3]! + impulseX * state.inverseMasses![slot]!, vy = state.velocities![slot * 3
        + 1]! + impulseY * state.inverseMasses![slot]!, vz = state.velocities![slot * 3 + 2]! + impulseZ * state.inverseMasses![slot]!;
    if (!Number.isFinite(vx) || !Number.isFinite(vy) || !Number.isFinite(vz) || Math.hypot(vx, vy, vz) > SPEED)
        throw new RangeError("physics impulse exceeds velocity limit");
    state.velocities![slot * 3] = vx;
    state.velocities![slot * 3 + 1] = vy;
    state.velocities![slot * 3 + 2] = vz;
    state.asleep![slot] = 0;
    state.quietTicks![slot] = 0;
    state.generation += 1;
}
/** AX-PHY-006 */
export function setPhysicsKinematicVelocity(world: PhysicsWorld, handle: number, x: number, y: number, z: number): void {
    const state = requireWorld(world);
    validateIdle(state);
    const slot = decodeHandle(state, handle);
    if (state.types![slot] !== 3 || !Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z) || Math.hypot(x, y, z) > SPEED)
        throw new RangeError("physics kinematic velocity is invalid");
    state.velocities![slot * 3] = x;
    state.velocities![slot * 3 + 1] = y;
    state.velocities![slot * 3 + 2] = z;
    state.generation += 1;
}
/** AX-PHY-007 */
export function teleportPhysicsBody(world: PhysicsWorld, handle: number, x: number, y: number, z: number, clearVelocity: boolean): void {
    const state = requireWorld(world);
    validateIdle(state);
    const slot = decodeHandle(state, handle);
    if (!finiteCoordinate(x) || !finiteCoordinate(y) || !finiteCoordinate(z) || typeof clearVelocity !== "boolean")
        throw new RangeError("physics teleport is invalid");
    state.positions![slot * 3] = x;
    state.positions![slot * 3 + 1] = y;
    state.positions![slot * 3 + 2] = z;
    if (clearVelocity)
        state.velocities!.fill(0, slot * 3, slot * 3 + 3);
    state.asleep![slot] = 0;
    state.quietTicks![slot] = 0;
    state.lastPairs = 0;
    state.lastContacts = 0;
    state.lastSensors = 0;
    state.generation += 1;
}
function compareId(state: WorldState, left: number, right: number): number {
    for (let word = 0; word < 4; word += 1) {
        const order = state.idWords![left * 4 + word]! - state.idWords![right * 4 + word]!;
        if (order !== 0)
            return order;
    }
    return 0;
}
function radius(state: WorldState, slot: number): number { return state.shapeParameters![state.shapes![slot]! * 4]!; }
function planeOffset(state: WorldState, slot: number): number {
    const shape = state.shapes![slot]! * 4, position = slot * 3;
    return state.shapeParameters![shape + 3]! + state.shapeParameters![shape]! * state.workPositions![position]!
        + state.shapeParameters![shape + 1]! * state.workPositions![position + 1]!
        + state.shapeParameters![shape + 2]! * state.workPositions![position + 2]!;
}
function currentPlaneOffset(state: WorldState, slot: number): number {
    const shape = state.shapes![slot]! * 4, position = slot * 3;
    return state.shapeParameters![shape + 3]! + state.shapeParameters![shape]! * state.positions![position]!
        + state.shapeParameters![shape + 1]! * state.positions![position + 1]!
        + state.shapeParameters![shape + 2]! * state.positions![position + 2]!;
}
function compareSweep(state: WorldState, left: number, right: number): number {
    return state.workPositions![left * 3]! - radius(state, left) - state.workPositions![right * 3]! + radius(state, right) || compareId(state, left, right);
}
function siftOrder(state: WorldState, root: number, size: number): void {
    const value = state.order![root]!;
    let parent = root;
    while (parent * 2 + 1 < size) {
        let child = parent * 2 + 1;
        if (child + 1 < size && compareSweep(state, state.order![child]!, state.order![child + 1]!) < 0)
            child += 1;
        if (compareSweep(state, value, state.order![child]!) >= 0)
            break;
        state.order![parent] = state.order![child]!;
        parent = child;
    }
    state.order![parent] = value;
}
function sortSweep(state: WorldState, count: number): void {
    for (let root = Math.floor(count / 2) - 1; root >= 0; root -= 1)
        siftOrder(state, root, count);
    for (let size = count - 1; size > 0; size -= 1) {
        const first = state.order![0]!;
        state.order![0] = state.order![size]!;
        state.order![size] = first;
        siftOrder(state, 0, size);
    }
}
function siftIdOrder(state: WorldState, values: Uint32Array, root: number, size: number): void {
    const value = values[root]!;
    let parent = root;
    while (parent * 2 + 1 < size) {
        let child = parent * 2 + 1;
        if (child + 1 < size && compareId(state, values[child]!, values[child + 1]!) < 0)
            child += 1;
        if (compareId(state, value, values[child]!) >= 0)
            break;
        values[parent] = values[child]!;
        parent = child;
    }
    values[parent] = value;
}
function sortIdOrder(state: WorldState, values: Uint32Array, count: number): void {
    for (let root = Math.floor(count / 2) - 1; root >= 0; root -= 1)
        siftIdOrder(state, values, root, count);
    for (let size = count - 1; size > 0; size -= 1) {
        const first = values[0]!;
        values[0] = values[size]!;
        values[size] = first;
        siftIdOrder(state, values, 0, size);
    }
}
function addContact(state: WorldState, a: number, b: number, nx: number, ny: number, nz: number, depth: number, count: number): number {
    if (count >= state.contactCapacity)
        throw new RangeError("physics contact capacity is exhausted");
    state.pairA![count] = a;
    state.pairB![count] = b;
    state.normalX![count] = nx;
    state.normalY![count] = ny;
    state.normalZ![count] = nz;
    state.penetration![count] = depth;
    state.contactSensors![count] = state.sensors![a] !== 0 || state.sensors![b] !== 0 ? 1 : 0;
    return count + 1;
}
function generateContacts(state: WorldState): void {
    let sphereCount = 0, planeCount = 0, pairs = 0, contacts = 0, sensorContacts = 0;
    for (let slot = 0; slot < state.capacity; slot += 1)
        if (state.occupied![slot] === 1) {
            if (state.shapeKinds![state.shapes![slot]!] === 1)
                state.order![sphereCount++] = slot;
            else
                state.planeOrder![planeCount++] = slot;
        }
    sortSweep(state, sphereCount);
    sortIdOrder(state, state.planeOrder!, planeCount);
    for (let leftIndex = 0; leftIndex < sphereCount; leftIndex += 1) {
        const a = state.order![leftIndex]!, ar = radius(state, a), ax = state.workPositions![a * 3]!;
        for (let rightIndex = leftIndex + 1; rightIndex < sphereCount; rightIndex += 1) {
            const b = state.order![rightIndex]!, br = radius(state, b);
            if (state.workPositions![b * 3]! - br > ax + ar)
                break;
            const dx = state.workPositions![b * 3]! - ax, dy = state
                .workPositions![b * 3 + 1]! - state.workPositions![a * 3 + 1]!, dz = state.workPositions![b * 3 + 2]! - state.workPositions![a * 3 + 2]!;
            if (Math.abs(dy) > ar + br || Math.abs(dz) > ar + br)
                continue;
            pairs += 1;
            if (pairs > state.pairCapacity)
                throw new RangeError("physics pair capacity is exhausted");
            if (testSphereSphereContact(ax, state.workPositions![a * 3 + 1]!, state.workPositions![a * 3 + 2]!,
            ar, state.workPositions![b * 3]!, state.workPositions![b * 3 + 1]!, state.workPositions![b * 3 + 2]!, br, state.contactOutput!) === 1) {
                contacts = addContact(state,
                a, b, state.contactOutput![1]!, state.contactOutput![2]!, state.contactOutput![3]!, -state.contactOutput![0]!, contacts);
                sensorContacts += state.contactSensors![contacts - 1]!;
            }
        }
        for (let planeIndex = 0; planeIndex < planeCount; planeIndex += 1) {
            const b = state.planeOrder![planeIndex]!, shape = state.shapes![b]! * 4, nx = state.shapeParameters![shape]!,
            ny = state.shapeParameters![shape + 1]!, nz = state.shapeParameters![shape + 2]!, offset = planeOffset(state, b), separation
            = nx * state.workPositions![a * 3]! + ny * state.workPositions![a * 3 + 1]! + nz * state.workPositions![a * 3 + 2]! - offset - ar;
            pairs += 1;
            if (pairs > state.pairCapacity)
                throw new RangeError("physics pair capacity is exhausted");
            if (separation <= 0) {
                contacts = addContact(state, a, b, -nx, -ny, -nz, -separation, contacts);
                sensorContacts += state.contactSensors![contacts - 1]!;
            }
        }
    }
    state.workPairs = pairs;
    state.workContacts = contacts;
    state.workSensors = sensorContacts;
}
function solveContacts(state: WorldState, contacts: number): void {
    for (let iteration = 0; iteration < state.velocityIterations; iteration += 1)
        for (let contact = 0; contact < contacts; contact += 1) {
            if (state.contactSensors![contact] !== 0)
                continue;
            const a = state.pairA![contact]!, b = state.pairB![contact]!, ia = state.inverseMasses![a]!, ib = state.inverseMasses![b]!, sum = ia + ib;
            if (sum === 0)
                continue;
            const nx = state.normalX![contact]!, ny = state.normalY![contact]!, nz = state.normalZ![contact]!,
            rvx = state.workVelocities![b * 3]! - state.workVelocities![a * 3]!, rvy = state.workVelocities![b * 3 + 1]! - state.workVelocities![a * 3
                + 1]!, rvz = state.workVelocities![b * 3 + 2]! - state.workVelocities![a * 3 + 2]!, normalVelocity = rvx * nx + rvy * ny + rvz * nz;
            if (normalVelocity >= 0)
                continue;
            const restitution = Math.min(state.restitutions![a]!, state.restitutions![b]!), impulse = -(1 + restitution) * normalVelocity / sum;
            state.workVelocities![a * 3] = state.workVelocities![a * 3]! - impulse * nx * ia;
            state.workVelocities![a * 3 + 1] = state.workVelocities![a * 3 + 1]! - impulse * ny * ia;
            state.workVelocities![a * 3 + 2] = state.workVelocities![a * 3 + 2]! - impulse * nz * ia;
            state.workVelocities![b * 3] = state.workVelocities![b * 3]! + impulse * nx * ib;
            state.workVelocities![b * 3 + 1] = state.workVelocities![b * 3 + 1]! + impulse * ny * ib;
            state.workVelocities![b * 3 + 2] = state.workVelocities![b * 3 + 2]! + impulse * nz * ib;
            const tx = rvx - normalVelocity * nx, ty = rvy - normalVelocity * ny, tz = rvz - normalVelocity * nz, tangentLength = Math.hypot(tx, ty, tz);
            if (tangentLength > 0) {
                const maxFriction
                = Math.sqrt(state.frictions![a]! * state.frictions![b]!) * impulse, tangentImpulse = Math.max(-maxFriction,
                Math.min(maxFriction, -tangentLength / sum)), ux = tx / tangentLength, uy = ty / tangentLength, uz = tz / tangentLength;
                state.workVelocities![a * 3] = state.workVelocities![a * 3]! - tangentImpulse * ux * ia;
                state.workVelocities![a * 3 + 1] = state.workVelocities![a * 3 + 1]! - tangentImpulse * uy * ia;
                state.workVelocities![a * 3 + 2] = state.workVelocities![a * 3 + 2]! - tangentImpulse * uz * ia;
                state.workVelocities![b * 3] = state.workVelocities![b * 3]! + tangentImpulse * ux * ib;
                state.workVelocities![b * 3 + 1] = state.workVelocities![b * 3 + 1]! + tangentImpulse * uy * ib;
                state.workVelocities![b * 3 + 2] = state.workVelocities![b * 3 + 2]! + tangentImpulse * uz * ib;
            }
        }
    for (let iteration = 0; iteration < state.positionIterations; iteration += 1)
        for (let contact = 0; contact < contacts; contact += 1) {
            if (state.contactSensors![contact] !== 0)
                continue;
            const a = state.pairA![contact]!, b = state.pairB![contact]!, ia = state.inverseMasses![a]!, ib = state.inverseMasses![b]!, sum = ia + ib;
            if (sum === 0)
                continue;
            const correction = Math.max(0, state.penetration![contact]! - 1e-5) * 0.8 / state.positionIterations / sum;
            state.workPositions![a * 3] = state.workPositions![a * 3]! - state.normalX![contact]! * correction * ia;
            state.workPositions![a * 3 + 1] = state.workPositions![a * 3 + 1]! - state.normalY![contact]! * correction * ia;
            state.workPositions![a * 3 + 2] = state.workPositions![a * 3 + 2]! - state.normalZ![contact]! * correction * ia;
            state.workPositions![b * 3] = state.workPositions![b * 3]! + state.normalX![contact]! * correction * ib;
            state.workPositions![b * 3 + 1] = state.workPositions![b * 3 + 1]! + state.normalY![contact]! * correction * ib;
            state.workPositions![b * 3 + 2] = state.workPositions![b * 3 + 2]! + state.normalZ![contact]! * correction * ib;
        }
}
function hashState(state: WorldState): number {
    let hash = 2166136261, count = 0;
    for (let slot = 0; slot < state.capacity; slot += 1)
        if (state.occupied![slot] === 1)
            state.order![count++] = slot;
    sortIdOrder(state, state.order!, count);
    for (let rank = 0; rank < count; rank += 1) {
        const slot = state.order![rank]!;
        for (let word = 0; word < 4; word += 1)
            hash = Math.imul(hash ^ state.idWords![slot * 4 + word]!, 16777619) >>> 0;
        for (let axis = 0; axis < 3; axis += 1) {
            hash = Math.imul(hash ^ (Math.round(state.workPositions![slot * 3 + axis]! * 1e6) >>> 0), 16777619) >>> 0;
            hash = Math.imul(hash ^ (Math.round(state.workVelocities![slot * 3 + axis]! * 1e6) >>> 0), 16777619) >>> 0;
        }
        hash = Math.imul(hash ^ state.workAsleep![slot]!, 16777619) >>> 0;
    }
    return hash;
}
/** AX-PHY-008 */
export function stepPhysicsWorld(world: PhysicsWorld, tick: number): PhysicsStepReceipt {
    const state = requireWorld(world);
    validateIdle(state);
    if (!Number.isSafeInteger(tick) || tick !== state.tick + 1)
        throw new RangeError("physics tick is invalid");
    state.stepping = true;
    try {
        state.workPositions!.set(state.positions!);
        state.workVelocities!.set(state.velocities!);
        state.workAsleep!.set(state.asleep!);
        state.workQuietTicks!.set(state.quietTicks!);
        let active = 0, slept = 0, woke = 0, ccdClamps = 0;
        for (let slot = 0; slot < state.capacity; slot += 1)
            if (state.occupied![slot] === 1 && (state.types![slot] === 2 || state.types![slot] === 3)) {
                if (state.workAsleep![slot] !== 0)
                    continue;
                active += 1;
                if (state.types![slot] === 2) {
                    state.workVelocities![slot * 3] = state.workVelocities![slot * 3]! + state.gravityX * STEP;
                    state.workVelocities![slot * 3 + 1] = state.workVelocities![slot * 3 + 1]! + state.gravityY * STEP;
                    state.workVelocities![slot * 3 + 2] = state.workVelocities![slot * 3 + 2]! + state.gravityZ * STEP;
                }
                const oldX = state.workPositions![slot * 3]!, oldY = state.workPositions![slot * 3 + 1]!, oldZ = state.workPositions![slot * 3 + 2]!;
                state.workPositions![slot * 3] = state.workPositions![slot * 3]! + state.workVelocities![slot * 3]! * STEP;
                state.workPositions![slot * 3 + 1] = state.workPositions![slot * 3 + 1]! + state.workVelocities![slot * 3 + 1]! * STEP;
                state.workPositions![slot * 3 + 2] = state.workPositions![slot * 3 + 2]! + state.workVelocities![slot * 3 + 2]! * STEP;
                if (state.bullets![slot] !== 0 && state.shapeKinds![state.shapes![slot]!] === 1)
                    for (let plane = 0; plane < state.capacity; plane += 1)
                        if (state.occupied![plane] === 1 && state.shapeKinds![state.shapes![plane]!] === 2) {
                            const p = state.shapes![plane]! * 4, nx = state.shapeParameters![p]!,
                            ny = state.shapeParameters![p + 1]!, nz = state.shapeParameters![p + 2]!, r = radius(state, slot), before = nx * oldX
                                + ny * oldY + nz * oldZ - planeOffset(state, plane) - r, after = nx * state.workPositions![slot * 3]! + ny * state
                                .workPositions![slot * 3 + 1]! + nz * state.workPositions![slot * 3 + 2]! - planeOffset(state, plane) - r;
                            if (before > 0 && after < 0) {
                                const fraction = before / (before - after);
                                state.workPositions![slot * 3] = oldX + (state.workPositions![slot * 3]! - oldX) * fraction;
                                state.workPositions![slot * 3 + 1] = oldY + (state.workPositions![slot * 3 + 1]! - oldY) * fraction;
                                state.workPositions![slot * 3 + 2] = oldZ + (state.workPositions![slot * 3 + 2]! - oldZ) * fraction;
                                ccdClamps += 1;
                            }
                        }
            }
        generateContacts(state);
        const pairs = state.workPairs, contacts = state.workContacts, sensors = state.workSensors;
        solveContacts(state, contacts);
        for (let slot = 0; slot < state.capacity; slot += 1)
            if (state.occupied![slot] === 1 && state.types![slot] === 2) {
                const speed = Math.hypot(state.workVelocities![slot * 3]!, state.workVelocities![slot * 3 + 1]!, state.workVelocities![slot * 3 + 2]!);
                if (!Number.isFinite(speed) || speed > SPEED || Math.abs(state.workPositions![slot * 3]!)
                    > LIMIT || Math.abs(state.workPositions![slot * 3 + 1]!) > LIMIT || Math.abs(state.workPositions![slot * 3 + 2]!) > LIMIT)
                    throw new RangeError("physics step exceeds numeric limits");
                if (speed <= state.sleepThreshold) {
                    state.workQuietTicks![slot] = state.workQuietTicks![slot]! + 1;
                    if (state.workQuietTicks![slot]! >= state.sleepTicks && state.workAsleep![slot] === 0) {
                        state.workAsleep![slot] = 1;
                        state.workVelocities!.fill(0, slot * 3, slot * 3 + 3);
                        slept += 1;
                    }
                }
                else {
                    state.workQuietTicks![slot] = 0;
                    if (state.workAsleep![slot] !== 0) {
                        state.workAsleep![slot] = 0;
                        woke += 1;
                    }
                }
            }
        const hash = hashState(state);
        state.positions!.set(state.workPositions!);
        state.velocities!.set(state.workVelocities!);
        state.asleep!.set(state.workAsleep!);
        state.quietTicks!.set(state.workQuietTicks!);
        state.tick = tick;
        state.generation += 1;
        state.stateHash = hash;
        state.lastPairs = pairs;
        state.lastContacts = contacts;
        state.lastSensors = sensors;
        return Object.freeze({ tick, activeBodies: active, candidatePairs: pairs, contacts, sensorOverlaps: sensors, slept, woke, ccdClamps,
            solverIterations: state.velocityIterations + state.positionIterations, generation: state.generation, stateHash: hash });
    }
    finally {
        state.stepping = false;
    }
}
/** AX-PHY-009 */
export function readPhysicsWorldSnapshot(world: PhysicsWorld): PhysicsWorldSnapshot {
    const state = requireWorld(world);
    validateIdle(state);
    const bodies = [] as {
        id: string;
        handle: number;
        shapeId: string;
        type: string;
        position: readonly number[];
        velocity: readonly number[];
        asleep: boolean;
    }[];
    for (let slot = 0; slot < state.capacity; slot += 1)
        if (state.occupied![slot] === 1)
            bodies.push(Object.freeze({ id: state.ids![slot]!, handle: state.generations![slot]! * state.capacity + slot + 1,
                shapeId: state.shapeIds![state.shapes![slot]!]!, type: state.types![slot] === 1 ? "static" : state.types![slot] === 2 ? "dynamic" : "kinematic",
                position: Object.freeze([state.positions![slot * 3]!, state.positions![slot * 3 + 1]!, state.positions![slot * 3 + 2]!]),
                velocity: Object.freeze([state
                        .velocities![slot * 3]!, state.velocities![slot * 3 + 1]!, state.velocities![slot * 3 + 2]!]), asleep: state.asleep![slot] !== 0 }));
    bodies.sort((a, b) => a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
    return Object.freeze({
        bodies: Object.freeze(bodies), tick: state.tick, generation: state.generation, stateHash: state.stateHash, byteLength: state.byteLength
    });
}
/** AX-PHY-052 */
export function resolvePhysicsBodyHandle(world: PhysicsWorld, id: string): number {
    const state = requireWorld(world);
    validateIdle(state);
    if (typeof id !== "string" || !durable.test(id))
        throw new RangeError("physics body ID is invalid");
    for (let slot = 0; slot < state.capacity; slot += 1)
        if (state.occupied![slot] === 1 && state.ids![slot] === id)
            return state.generations![slot]! * state.capacity + slot + 1;
    return 0;
}
/** AX-PHY-068 */
export function readPhysicsBodyState(world: PhysicsWorld, handle: number, output: Float64Array): void {
    const state = requireWorld(world);
    validateIdle(state);
    if (!(output instanceof Float64Array) || output.length < 7)
        throw new RangeError("physics body state output is invalid");
    const slot = decodeHandle(state, handle), offset = slot * 3;
    output[0] = state.types![slot]!;
    output[1] = state.positions![offset]!;
    output[2] = state.positions![offset + 1]!;
    output[3] = state.positions![offset + 2]!;
    output[4] = state.velocities![offset]!;
    output[5] = state.velocities![offset + 1]!;
    output[6] = state.velocities![offset + 2]!;
}
/** AX-PHY-010 */
export function raycastPhysicsWorld(world:
PhysicsWorld, ox: number, oy: number, oz: number, dx: number, dy: number, dz: number, maximumDistance: number, output: Float64Array): number {
    const state = requireWorld(world);
    validateIdle(state);
    if (!finiteCoordinate(ox)
        || !finiteCoordinate(oy) || !finiteCoordinate(oz) || !Number.isFinite(dx) || !Number.isFinite(dy) || !Number.isFinite(dz)
        || !Number.isFinite(maximumDistance) || maximumDistance < 0 || maximumDistance > 20000 || !(output instanceof Float64Array) || output.length < 4)
        throw new RangeError("physics ray input is invalid");
    const length = Math.hypot(dx, dy, dz);
    if (length === 0)
        throw new RangeError("physics ray direction is zero");
    dx /= length;
    dy /= length;
    dz /= length;
    let best = maximumDistance, bestSlot = -1, bnx = 0, bny = 0, bnz = 0;
    for (let slot = 0; slot < state.capacity; slot += 1)
        if (state.occupied![slot] === 1) {
            const shape = state.shapes![slot]!, kind = state.shapeKinds![shape]!;
            let distance = Number.POSITIVE_INFINITY, nx = 0, ny = 0, nz = 0;
            if (kind === 1) {
                const cx = state.positions![slot * 3]! - ox, cy = state
                    .positions![slot * 3 + 1]! - oy, cz = state.positions![slot * 3 + 2]! - oz, projection = cx * dx + cy * dy + cz * dz, perpendicular
                    = cx * cx + cy * cy + cz * cz - projection * projection, r = state.shapeParameters![shape * 4]!, disc = r * r - perpendicular;
                if (disc >= 0) {
                    const root = Math.sqrt(disc);
                    if (projection + root >= 0)
                        distance = Math.max(0, projection - root);
                }
                if (Number.isFinite(distance)) {
                    const hx = ox + dx * distance - state.positions![slot * 3]!, hy = oy + dy * distance
                        - state.positions![slot * 3 + 1]!, hz = oz + dz * distance - state.positions![slot * 3 + 2]!, hl = Math.hypot(hx, hy, hz);
                    nx = hl === 0 ? -dx : hx / hl;
                    ny = hl === 0 ? -dy : hy / hl;
                    nz = hl === 0 ? -dz : hz / hl;
                }
            }
            else {
                nx = state.shapeParameters![shape * 4]!;
                ny = state.shapeParameters![shape * 4 + 1]!;
                nz = state.shapeParameters![shape * 4 + 2]!;
                const denominator = nx * dx + ny * dy + nz * dz;
                if (Math.abs(denominator) > 1e-15)
                    distance = (currentPlaneOffset(state, slot) - nx * ox - ny * oy - nz * oz) / denominator;
            }
            if (distance >= 0 && (distance < best || (distance === best && (bestSlot < 0 || compareId(state, slot, bestSlot) < 0)))) {
                best = distance;
                bestSlot = slot;
                bnx = nx;
                bny = ny;
                bnz = nz;
            }
        }
    if (bestSlot < 0)
        return 0;
    output[0] = best;
    output[1] = bnx;
    output[2] = bny;
    output[3] = bnz;
    return state.generations![bestSlot]! * state.capacity + bestSlot + 1;
}
/** AX-PHY-011 */
export function overlapPhysicsSphere(world: PhysicsWorld, x: number, y: number, z: number, queryRadius: number, output: Float64Array): number {
    const state = requireWorld(world);
    validateIdle(state);
    if (!finiteCoordinate(x) || !finiteCoordinate(y)
        || !finiteCoordinate(z) || !Number.isFinite(queryRadius) || queryRadius < 1e-4 || queryRadius > 1e4 || !(output instanceof Float64Array))
        throw new RangeError("physics overlap input is invalid");
    let total = 0, stored = 0;
    for (let slot = 0; slot < state.capacity; slot += 1)
        if (state.occupied![slot] === 1) {
            const shape = state.shapes![slot]!, kind = state.shapeKinds![shape]!;
            let hit = false;
            if (kind === 1) {
                const dx = state.positions![slot * 3]! - x, dy
                = state.positions![slot * 3 + 1]! - y, dz = state.positions![slot * 3 + 2]! - z, r = queryRadius + state.shapeParameters![shape * 4]!;
                hit = dx * dx + dy * dy + dz * dz <= r * r;
            }
            else
                hit = Math.abs(state.shapeParameters![shape * 4]! * x + state
                    .shapeParameters![shape * 4 + 1]! * y + state.shapeParameters![shape * 4 + 2]! * z - currentPlaneOffset(state, slot)) <= queryRadius;
            if (hit) {
                total += 1;
                const handle = state.generations![slot]! * state.capacity + slot + 1;
                if (stored < output.length) {
                    let position = stored;
                    while (position > 0) {
                        const prior = decodeHandle(state, output[position - 1]!);
                        if (compareId(state, prior, slot) <= 0)
                            break;
                        if (position < output.length)
                            output[position] = output[position - 1]!;
                        position -= 1;
                    }
                    output[position] = handle;
                    stored += 1;
                }
                else if (output.length > 0) {
                    const last = decodeHandle(state, output[output.length - 1]!);
                    if (compareId(state, slot, last) < 0) {
                        let position = output.length - 1;
                        while (position > 0) {
                            const prior = decodeHandle(state, output[position - 1]!);
                            if (compareId(state, prior, slot) <= 0)
                                break;
                            output[position] = output[position - 1]!;
                            position -= 1;
                        }
                        output[position] = handle;
                    }
                }
            }
        }
    return total;
}
/** AX-PHY-012 */
export function shiftPhysicsOrigin(world: PhysicsWorld, x: number, y: number, z: number): number {
    const state = requireWorld(world);
    validateIdle(state);
    if (!finiteCoordinate(x) || !finiteCoordinate(y) || !finiteCoordinate(z))
        throw new RangeError("physics origin shift is invalid");
    for (let slot = 0; slot < state.capacity; slot += 1)
        if (state.occupied![slot] === 1 && (!finiteCoordinate(state.positions![slot * 3]! - x)
            || !finiteCoordinate(state.positions![slot * 3 + 1]! - y) || !finiteCoordinate(state.positions![slot * 3 + 2]! - z)))
            throw new RangeError("physics origin shift exceeds limits");
    for (let slot = 0; slot < state.capacity; slot += 1)
        if (state.occupied![slot] === 1) {
            state.positions![slot * 3] = state.positions![slot * 3]! - x;
            state.positions![slot * 3 + 1] = state.positions![slot * 3 + 1]! - y;
            state.positions![slot * 3 + 2] = state.positions![slot * 3 + 2]! - z;
        }
    state.lastPairs = 0;
    state.lastContacts = 0;
    state.lastSensors = 0;
    state.generation += 1;
    return state.generation;
}
/** AX-PHY-013 */
export function destroyPhysicsWorld(world: PhysicsWorld): void {
    const state = worlds.get(world);
    if (state === undefined || !Object.isFrozen(world))
        throw new TypeError("physics world is foreign");
    if (!state.closed) {
        state.shapeIds = null;
        state.shapeKinds = null;
        state.shapeParameters = null;
        state.shapeRanks = null;
        state.ids = null;
        state.idWords = null;
        state.generations = null;
        state.occupied = null;
        state.types = null;
        state.shapes = null;
        state.positions = null;
        state.velocities = null;
        state.workPositions = null;
        state.workVelocities = null;
        state.inverseMasses = null;
        state.frictions = null;
        state.restitutions = null;
        state.bullets = null;
        state.sensors = null;
        state.asleep = null;
        state.workAsleep = null;
        state.quietTicks = null;
        state.workQuietTicks = null;
        state.order = null;
        state.planeOrder = null;
        state.pairA = null;
        state.pairB = null;
        state.normalX = null;
        state.normalY = null;
        state.normalZ = null;
        state.penetration = null;
        state.contactSensors = null;
        state.contactOutput = null;
        state.count = 0;
        state.byteLength = 0;
        state.closed = true;
    }
}
/** AX-PHY-014 */
export function destroyPhysicsShapeCatalog(catalog: PhysicsShapeCatalog): void {
    const state = catalogs.get(catalog);
    if (state === undefined || !Object.isFrozen(catalog))
        throw new TypeError("physics catalog is foreign");
    if (!state.closed) {
        state.ids = null;
        state.kinds = null;
        state.parameters = null;
        state.byteLength = 0;
        state.closed = true;
    }
}
