const durable = /^[0-9a-f]{32}$/u;
export interface PerceptionScheduler {
    readonly capacity: number;
    readonly candidateCount: number;
    readonly criticalCount: number;
    readonly fairnessViolations: number;
    readonly generation: number;
    readonly byteLength: number;
    readonly closed: boolean;
}
export interface PerceptionSchedulerSnapshot {
    readonly candidates: readonly Readonly<{
        readonly id: string;
        readonly handle: number;
        readonly critical: boolean;
        readonly threat: number;
        readonly lastUpdateTick: number;
        readonly lastServiceTick: number;
    }>[];
    readonly criticalCount: number;
    readonly fairnessViolations: number;
    readonly generation: number;
    readonly byteLength: number;
}
interface State {
    ids: (string | null)[] | null;
    idWords: Uint32Array | null;
    generations: Uint32Array | null;
    occupied: Uint8Array | null;
    critical: Uint8Array | null;
    threat: Uint16Array | null;
    lastUpdate: Float64Array | null;
    lastService: Float64Array | null;
    order: Uint32Array | null;
    capacity: number;
    criticalCapacity: number;
    maximumGap: number;
    count: number;
    criticalCount: number;
    fairnessViolations: number;
    generation: number;
    byteLength: number;
    closed: boolean;
}
const states = new WeakMap<PerceptionScheduler, State>();
function requireScheduler(owner: PerceptionScheduler): State {
    const state = states.get(owner);
    if (state === undefined || state.closed || state.ids === null || !Object.isFrozen(owner))
        throw new TypeError("perception scheduler is closed or foreign");
    return state;
}
function decodeHandle(state: State, handle: number): number {
    if (!Number.isSafeInteger(handle) || handle < 1)
        throw new TypeError("perception handle is invalid");
    const slot = (handle - 1) % state.capacity, generation = Math.floor((handle - 1) / state.capacity);
    if (state.occupied![slot] !== 1 || state.generations![slot] !== generation)
        throw new TypeError("perception handle is stale");
    return slot;
}
function compareDurable(state: State, left: number, right: number): number {
    for (let word = 0; word < 4; word += 1) {
        const order = state.idWords![left * 4 + word]! - state.idWords![right * 4 + word]!;
        if (order !== 0)
            return order;
    }
    return 0;
}
function comparePriority(state: State, left: number, right: number, tick: number): number {
    const criticalOrder = state.critical![right]! - state.critical![left]!;
    if (criticalOrder !== 0)
        return criticalOrder;
    const leftAge = state.lastService![left]! < 0 ? Number.MAX_SAFE_INTEGER :
        tick - state.lastService![left]!, rightAge = state.lastService![right]! < 0 ? Number.MAX_SAFE_INTEGER : tick - state.lastService![right]!;
    return rightAge - leftAge || state.threat![right]! - state.threat![left]! || compareDurable(state, left, right);
}
function siftOrder(state: State, root: number, size: number, tick: number): void {
    const value = state.order![root]!;
    let parent = root;
    while (parent * 2 + 1 < size) {
        let child = parent * 2 + 1;
        if (child + 1 < size && comparePriority(state, state.order![child]!, state.order![child + 1]!, tick) < 0)
            child += 1;
        if (comparePriority(state, value, state.order![child]!, tick) >= 0)
            break;
        state.order![parent] = state.order![child]!;
        parent = child;
    }
    state.order![parent] = value;
}
function sortOrder(state: State, tick: number): number {
    let count = 0;
    for (let slot = 0; slot < state.capacity; slot += 1)
        if (state.occupied![slot] === 1)
            state.order![count++] = slot;
    for (let root = Math.floor(count / 2) - 1; root >= 0; root -= 1)
        siftOrder(state, root, count, tick);
    for (let size = count - 1; size > 0; size -= 1) {
        const first = state.order![0]!;
        state.order![0] = state.order![size]!;
        state.order![size] = first;
        siftOrder(state, 0, size, tick);
    }
    return count;
}
/** AX-PER-001 */
export function createPerceptionScheduler(capacity: number, criticalCapacity: number, maximumGap: number): PerceptionScheduler {
    if (!Number.isSafeInteger(capacity) || capacity < 1 || capacity > 100000 || !Number.isSafeInteger(criticalCapacity)
        || criticalCapacity < 0 || criticalCapacity > capacity || !Number.isSafeInteger(maximumGap) || maximumGap < 1 || maximumGap > 65535)
        throw new RangeError("perception scheduler limits are invalid");
    const idWords = new Uint32Array(capacity * 4), generations = new Uint32Array(capacity), occupied
    = new Uint8Array(capacity), critical = new Uint8Array(capacity), threat = new Uint16Array(capacity), lastUpdate = new Float64Array(capacity),
    lastService = new Float64Array(capacity), order = new Uint32Array(capacity), ids = Array<string | null>(capacity).fill(null);
    generations.fill(1);
    lastService.fill(-1);
    const byteLength = idWords.byteLength + generations.byteLength + occupied.byteLength + critical.byteLength + threat.byteLength
        + lastUpdate.byteLength + lastService.byteLength
        + order.byteLength, state: State = { ids, idWords, generations, occupied, critical, threat, lastUpdate, lastService, order, capacity,
        criticalCapacity, maximumGap, count: 0, criticalCount: 0, fairnessViolations: 0, generation: 0, byteLength, closed: false };
    const facade = Object.freeze(Object.defineProperties({}, { capacity: { enumerable: true, value: capacity },
        candidateCount: { enumerable: true, get: () => state.count }, criticalCount: { enumerable: true, get: () => state.criticalCount },
        fairnessViolations: { enumerable: true, get: () => state.fairnessViolations }, generation: { enumerable: true, get: () => state.generation },
        byteLength: { enumerable: true, get: () => state.byteLength }, closed: { enumerable: true, get: () => state.closed } })) as PerceptionScheduler;
    states.set(facade, state);
    return facade;
}
/** AX-PER-002 */
export function allocatePerceptionCandidate(owner: PerceptionScheduler, id: string, critical: boolean, threat: number, tick: number): number {
    const state = requireScheduler(owner);
    if (typeof id !== "string" || !durable.test(id) || state.ids!.includes(id) || typeof critical !== "boolean"
        || !Number.isInteger(threat) || threat < 0 || threat > 65535 || !Number.isSafeInteger(tick) || tick < 0 || tick > Number.MAX_SAFE_INTEGER)
        throw new TypeError("perception candidate input is invalid");
    if (critical && state.criticalCount >= state.criticalCapacity)
        throw new RangeError("perception critical capacity is exhausted");
    const slot = state.occupied!.indexOf(0);
    if (slot < 0)
        throw new RangeError("perception candidate capacity is exhausted");
    const generation = state.generations![slot]!, handle = generation * state.capacity + slot + 1;
    if (!Number.isSafeInteger(handle))
        throw new RangeError("perception handle is exhausted");
    state.ids![slot] = id;
    for (let word = 0; word < 4; word += 1)
        state.idWords![slot * 4 + word] = Number.parseInt(id.slice(word * 8, word * 8 + 8), 16);
    state.critical![slot] = critical ? 1 : 0;
    state.threat![slot] = threat;
    state.lastUpdate![slot] = tick;
    state.lastService![slot] = tick;
    state.occupied![slot] = 1;
    state.count += 1;
    state.criticalCount += critical ? 1 : 0;
    state.byteLength += id.length * 2;
    state.generation += 1;
    return handle;
}
/** AX-PER-003 */
export function updatePerceptionCandidate(owner: PerceptionScheduler, handle: number, critical: boolean, threat: number, tick: number): void {
    const state = requireScheduler(owner), slot = decodeHandle(state, handle);
    if (typeof critical !== "boolean" || !Number.isInteger(threat) || threat < 0 || threat > 65535
        || !Number.isSafeInteger(tick) || tick < state.lastUpdate![slot]! || tick > Number.MAX_SAFE_INTEGER)
        throw new RangeError("perception candidate update is invalid");
    const criticalDelta = Number(critical) - state.critical![slot]!;
    if (criticalDelta > 0 && state.criticalCount >= state.criticalCapacity)
        throw new RangeError("perception critical capacity is exhausted");
    state.critical![slot] = critical ? 1 : 0;
    state.criticalCount += criticalDelta;
    state.threat![slot] = threat;
    state.lastUpdate![slot] = tick;
    state.generation += 1;
}
/** AX-PER-004 */
export function collectPerceptionRequests(owner: PerceptionScheduler, tick: number, budget: number, output: Float64Array): number {
    const state = requireScheduler(owner);
    if (!Number.isSafeInteger(tick) || tick < 0 || tick > Number.MAX_SAFE_INTEGER || !Number.isSafeInteger(budget)
        || budget < 1 || budget > state.capacity || !(output instanceof Float64Array) || output.length < budget)
        throw new RangeError("perception collection input is invalid");
    if (state.criticalCount > budget)
        throw new RangeError("perception budget cannot service critical candidates");
    const count = sortOrder(state, tick), selected = Math.min(count, budget);
    let violations = 0;
    for (let index = 0; index < count; index += 1) {
        const slot = state.order![index]!;
        if (state.critical![slot] === 0 && tick - state.lastService![slot]! > state.maximumGap)
            violations += 1;
    }
    for (let index = 0; index < selected; index += 1) {
        const slot = state.order![index]!;
        output[index] = state.generations![slot]! * state.capacity + slot + 1;
    }
    for (let index = 0; index < selected; index += 1)
        state.lastService![state.order![index]!] = tick;
    state.fairnessViolations += violations;
    state.generation += 1;
    return selected;
}
/** AX-PER-005 */
export function readPerceptionSchedulerSnapshot(owner: PerceptionScheduler): PerceptionSchedulerSnapshot {
    const state = requireScheduler(owner), candidates = [] as {
        id: string;
        handle: number;
        critical: boolean;
        threat: number;
        lastUpdateTick: number;
        lastServiceTick: number;
    }[];
    for (let slot = 0; slot < state.capacity; slot += 1)
        if (state.occupied![slot] === 1)
            candidates.push(Object.freeze({ id: state.ids![slot]!,
                handle: state.generations![slot]! * state.capacity + slot + 1, critical: state.critical![slot] !== 0, threat: state.threat![slot]!,
                lastUpdateTick: state.lastUpdate![slot]!, lastServiceTick: state.lastService![slot]! }));
    candidates.sort((left, right) => left.id < right.id ? -1 : left.id > right.id ? 1 : 0);
    return Object.freeze({ candidates: Object.freeze(candidates), criticalCount: state.criticalCount,
        fairnessViolations: state.fairnessViolations, generation: state.generation, byteLength: state.byteLength });
}
/** AX-PER-006 */
export function releasePerceptionCandidate(owner: PerceptionScheduler, handle: number): void {
    const state = requireScheduler(owner), slot = decodeHandle(state, handle), next = state.generations![slot]! + 1;
    state.criticalCount -= state.critical![slot]!;
    state.count -= 1;
    state.byteLength -= state.ids![slot]!.length * 2;
    state.ids![slot] = null;
    state.critical![slot] = 0;
    state.threat![slot] = 0;
    state.lastUpdate![slot] = 0;
    state.lastService![slot] = -1;
    if (next <= 0xffffffff) {
        state.generations![slot] = next;
        state.occupied![slot] = 0;
    }
    else
        state.occupied![slot] = 2;
    state.generation += 1;
}
/** AX-PER-007 */
export function destroyPerceptionScheduler(owner: PerceptionScheduler): void {
    const state = states.get(owner);
    if (state === undefined || !Object.isFrozen(owner))
        throw new TypeError("perception scheduler is foreign");
    if (!state.closed) {
        state.ids = null;
        state.idWords = null;
        state.generations = null;
        state.occupied = null;
        state.critical = null;
        state.threat = null;
        state.lastUpdate = null;
        state.lastService = null;
        state.order = null;
        state.count = 0;
        state.criticalCount = 0;
        state.byteLength = 0;
        state.closed = true;
    }
}
/** AX-PER-008 */
export function testPerceptionRangeCone(observerX: number, observerY: number, observerZ: number, facingX:
number, facingY: number, facingZ: number, targetX: number, targetY: number, targetZ: number, maximumRange: number, minimumCosine: number): boolean {
    if (!Number.isFinite(observerX) || !Number.isFinite(observerY) || !Number.isFinite(observerZ) || !Number.isFinite(facingX)
        || !Number.isFinite(facingY) || !Number.isFinite(facingZ) || !Number.isFinite(targetX) || !Number.isFinite(targetY)
        || !Number.isFinite(targetZ) || !Number.isFinite(maximumRange) || !Number.isFinite(minimumCosine)
        || Math.abs(observerX) > 1e9 || Math.abs(observerY) > 1e9 || Math.abs(observerZ) > 1e9 || Math.abs(facingX) > 1e9
        || Math.abs(facingY) > 1e9 || Math.abs(facingZ) > 1e9 || Math.abs(targetX) > 1e9 || Math.abs(targetY) > 1e9
        || Math.abs(targetZ) > 1e9 || maximumRange < 0 || maximumRange > 1e9 || minimumCosine < -1 || minimumCosine > 1)
        throw new RangeError("perception range/cone input is invalid");
    const facingLength = Math.hypot(facingX, facingY, facingZ);
    if (facingLength === 0)
        throw new RangeError("perception facing is zero");
    const dx = targetX - observerX, dy = targetY - observerY, dz = targetZ - observerZ, distance = Math.hypot(dx, dy, dz);
    return distance <= maximumRange && (distance === 0 || (dx * facingX + dy * facingY + dz * facingZ) / (distance * facingLength) >= minimumCosine);
}
