const durable = /^[0-9a-f]{32}$/u, LIMIT = 10000, IMPULSE = 1e12;
export interface PhysicsManifoldPool {
    readonly capacity: number;
    readonly count: number;
    readonly generation: number;
    readonly byteLength: number;
    readonly closed: boolean;
}
export interface PhysicsManifoldSnapshot {
    readonly pairId: string;
    readonly materialGeneration: number;
    readonly shapeGeneration: number;
    readonly points: readonly Readonly<{
        feature: number;
        x: number;
        y: number;
        z: number;
        separation: number;
        normalImpulse: number;
        tangentImpulse1: number;
        tangentImpulse2: number;
    }>[];
}
interface State {
    ids: (string | null)[] | null;
    generations: Uint32Array | null;
    occupied: Uint8Array | null;
    counts: Uint8Array | null;
    material: Uint32Array | null;
    shape: Uint32Array | null;
    features: Uint32Array | null;
    positions: Float64Array | null;
    separations: Float64Array | null;
    normal: Float64Array | null;
    tangent: Float64Array | null;
    candidateOrder: Uint8Array | null;
    selected: Uint8Array | null;
    capacity: number;
    count: number;
    generation: number;
    byteLength: number;
    closed: boolean;
}
const states = new WeakMap<PhysicsManifoldPool, State>();
function requirePool(owner: PhysicsManifoldPool): State {
    const state = states.get(owner);
    if (state === undefined || state.closed || state.ids === null || !Object.isFrozen(owner))
        throw new TypeError("manifold pool is closed or foreign");
    return state;
}
function decode(state: State, handle: number): number {
    if (!Number.isSafeInteger(handle) || handle < 1)
        throw new TypeError("manifold handle is invalid");
    const slot = (handle - 1) % state.capacity, g = Math.floor((handle - 1) / state.capacity);
    if (state.occupied![slot] !== 1 || state.generations![slot] !== g)
        throw new TypeError("manifold handle is stale");
    return slot;
}
function validGeneration(value: number): boolean { return Number.isSafeInteger(value) && value >= 1 && value <= 0xffffffff; }
/** AX-PHY-020 */
export function createPhysicsManifoldPool(capacity: number): PhysicsManifoldPool {
    if (!Number.isSafeInteger(capacity) || capacity < 1 || capacity > 16384)
        throw new RangeError("manifold capacity is invalid");
    const ids = Array<string | null>(capacity).fill(null), generations = new Uint32Array(capacity),
    occupied = new Uint8Array(capacity), counts = new Uint8Array(capacity), material = new Uint32Array(capacity), shape = new Uint32Array(capacity),
    features = new Uint32Array(capacity * 4), positions = new Float64Array(capacity * 12), separations = new Float64Array(capacity * 4), normal
    = new Float64Array(capacity * 4), tangent = new Float64Array(capacity * 8), candidateOrder = new Uint8Array(64), selected = new Uint8Array(4);
    generations.fill(1);
    const arrays = [generations, occupied, counts, material, shape, features, positions, separations, normal, tangent,
        candidateOrder, selected], state: State = { ids, generations, occupied, counts, material, shape, features, positions, separations, normal, tangent,
        candidateOrder, selected, capacity, count: 0, generation: 0, byteLength: arrays.reduce((sum, value) => sum + value.byteLength, 0), closed: false };
    const facade = Object.freeze(Object.defineProperties({}, { capacity: { enumerable:
    true, value: capacity }, count: { enumerable: true, get: () => state.count }, generation: { enumerable: true, get: () => state.generation },
        byteLength: { enumerable: true, get: () => state.byteLength }, closed: { enumerable: true, get: () => state.closed } })) as PhysicsManifoldPool;
    states.set(facade, state);
    return facade;
}
/** AX-PHY-021 */
export function allocatePhysicsManifold(owner: PhysicsManifoldPool, pairId: string): number {
    const state = requirePool(owner);
    if (typeof pairId !== "string" || !durable.test(pairId) || state.ids!.includes(pairId))
        throw new TypeError("manifold pair ID is invalid");
    const slot = state.occupied!.indexOf(0);
    if (slot < 0)
        throw new RangeError("manifold capacity is exhausted");
    const handle = state.generations![slot]! * state.capacity + slot + 1;
    if (!Number.isSafeInteger(handle))
        throw new RangeError("manifold handle is exhausted");
    state
        .ids![slot] = pairId;
    state.occupied![slot] = 1;
    state.count += 1;
    state.byteLength += pairId.length * 2;
    state.generation += 1;
    return handle;
}
/** AX-PHY-022 */
export function updatePhysicsManifold(owner: PhysicsManifoldPool,
handle: number, candidates: Float64Array, candidateCount: number, materialGeneration: number, shapeGeneration: number, output: Uint32Array): void {
    const state = requirePool(owner), slot = decode(state, handle);
    if (!(candidates instanceof Float64Array) || !Number.isSafeInteger(candidateCount) || candidateCount < 0 || candidateCount > 64
        || candidates.length < candidateCount * 5 || !validGeneration(materialGeneration) || !validGeneration(shapeGeneration)
        || !(output instanceof Uint32Array) || output.length < 3)
        throw new RangeError("manifold update is invalid");
    for (let i = 0; i < candidateCount; i += 1) {
        const offset = i * 5, feature = candidates[offset]!,
        x = candidates[offset + 1]!, y = candidates[offset + 2]!, z = candidates[offset + 3]!, separation = candidates[offset + 4]!;
        if (!Number.isSafeInteger(feature) || feature < 0 || feature > 0xffffffff || !Number.isFinite(x) || !Number.isFinite(y)
            || !Number.isFinite(z) || !Number.isFinite(separation) || Math.abs(x) > LIMIT || Math.abs(y) > LIMIT || Math.abs(z) > LIMIT
            || Math.abs(separation) > 20)
            throw new RangeError("manifold candidate is invalid");
        for (let j = 0; j < i; j += 1)
            if (candidates[j * 5] === feature)
                throw new Error("duplicate contact feature");
        state.candidateOrder![i] = i;
    }
    let chosen = 0;
    if (candidateCount <= 4) {
        chosen = candidateCount;
        for (let i = 0; i < candidateCount; i += 1)
            state.selected![i] = i;
        for (let i = 1; i < chosen; i += 1) {
            const value = state.selected![i]!;
            let j = i;
            while (j > 0 && candidates[value * 5]! < candidates[state.selected![j - 1]! * 5]!) {
                state.selected![j] = state.selected![j - 1]!;
                j -= 1;
            }
            state.selected![j] = value;
        }
    }
    else {
        for (let i = 1; i < candidateCount; i += 1) {
            const value = state.candidateOrder![i]!;
            let j = i;
            while (j > 0) {
                const prior = state.candidateOrder![j - 1]!, aSeparation = candidates[value * 5 + 4]!, bSeparation = candidates[prior * 5 + 4]!;
                if (aSeparation > bSeparation || (aSeparation === bSeparation && candidates[value * 5]! >= candidates[prior * 5]!))
                    break;
                state.candidateOrder![j] = state.candidateOrder![j - 1]!;
                j -= 1;
            }
            state.candidateOrder![j] = value;
        }
        if (candidateCount > 0)
            state.selected![chosen++] = state.candidateOrder![0]!;
        while (chosen < 4 && chosen < candidateCount) {
            let best = -1, bestDistance = -1;
            for (let rank = 0; rank < candidateCount; rank += 1) {
                const candidateIndex = state.candidateOrder![rank]!;
                let used = false, min = Infinity;
                for (let s = 0; s < chosen; s += 1) {
                    if (state.selected![s] === candidateIndex)
                        used = true;
                    const old = state.selected![s]!, dx = candidates[candidateIndex * 5 + 1]! - candidates[old * 5 + 1]!, dy = candidates[candidateIndex * 5
                        + 2]! - candidates[old * 5 + 2]!, dz = candidates[candidateIndex * 5 + 3]! - candidates[old * 5 + 3]!;
                    min = Math.min(min, dx * dx + dy * dy + dz * dz);
                }
                if (!used && (min > bestDistance || (min === bestDistance && (best < 0 || candidates[candidateIndex * 5]! < candidates[best * 5]!)))) {
                    best = candidateIndex;
                    bestDistance = min;
                }
            }
            state.selected![chosen++] = best;
        }
        for (let i = 1; i < chosen; i += 1) {
            const value = state.selected![i]!;
            let j = i;
            while (j > 0 && candidates[value * 5]! < candidates[state.selected![j - 1]! * 5]!) {
                state.selected![j] = state.selected![j - 1]!;
                j -= 1;
            }
            state.selected![j] = value;
        }
    }
    const base
    = slot * 4, oldCount = state.counts![slot]!, warmAllowed = state.material![slot] === materialGeneration && state.shape![slot] === shapeGeneration;
    let warm = 0;
    for (let rank = 0; rank < chosen; rank += 1) {
        const candidateOffset = state.selected![rank]! * 5, feature = candidates[candidateOffset]!;
        let old = -1;
        if (warmAllowed)
            for (let i = 0; i < oldCount; i += 1)
                if (state.features![base + i] === feature)
                    old = i;
        const ni = old < 0 ?
            0 : state.normal![base + old]!, t1 = old < 0 ? 0 : state.tangent![(base + old) * 2]!, t2 = old < 0 ? 0 : state.tangent![(base + old) * 2 + 1]!;
        if (old >= 0)
            warm += 1;
        state.features![base + rank] = feature;
        state.positions![(base + rank) * 3] = candidates[candidateOffset + 1]!;
        state.positions![(base + rank) * 3 + 1] = candidates[candidateOffset + 2]!;
        state.positions![(base + rank) * 3 + 2] = candidates[candidateOffset + 3]!;
        state.separations![base + rank] = candidates[candidateOffset + 4]!;
        state.normal![base + rank] = ni;
        state.tangent![(base + rank) * 2] = t1;
        state.tangent![(base + rank) * 2 + 1] = t2;
    }
    for (let rank = chosen; rank < 4; rank += 1) {
        state.features![base + rank] = 0;
        state.positions!.fill(0, (base + rank) * 3, (base + rank) * 3 + 3);
        state.separations![base + rank] = 0;
        state.normal![base + rank] = 0;
        state.tangent!.fill(0, (base + rank) * 2, (base + rank) * 2 + 2);
    }
    state.counts![slot] = chosen;
    state.material![slot] = materialGeneration;
    state.shape![slot] = shapeGeneration;
    state.generation += 1;
    output[0] = chosen;
    output[1] = warm;
    output[2] = state.generation;
}
/** AX-PHY-023 */
export function setPhysicsManifoldImpulse(owner:
PhysicsManifoldPool, handle: number, pointRank: number, normalImpulse: number, tangentImpulse1: number, tangentImpulse2: number): number {
    const state = requirePool(owner), slot = decode(state, handle);
    if (!Number.isSafeInteger(pointRank) || pointRank < 0 || pointRank >= state.counts![slot]! || !Number.isFinite(normalImpulse)
        || normalImpulse < 0 || normalImpulse > IMPULSE || !Number.isFinite(tangentImpulse1) || Math.abs(tangentImpulse1) > IMPULSE
        || !Number.isFinite(tangentImpulse2) || Math.abs(tangentImpulse2) > IMPULSE)
        throw new RangeError("manifold impulse is invalid");
    const point = slot * 4 + pointRank;
    state.normal![point] = normalImpulse;
    state.tangent![point * 2] = tangentImpulse1;
    state.tangent![point * 2 + 1] = tangentImpulse2;
    state.generation += 1;
    return state.generation;
}
function clearSlot(state: State, slot: number): void {
    const base = slot * 4;
    state.counts![slot] = 0;
    state.material![slot] = 0;
    state.shape![slot] = 0;
    state.features!.fill(0, base, base + 4);
    state.positions!.fill(0, base * 3, base * 3 + 12);
    state.separations!.fill(0, base, base + 4);
    state.normal!.fill(0, base, base + 4);
    state.tangent!.fill(0, base * 2, base * 2 + 8);
}
/** AX-PHY-024 */
export function clearPhysicsManifold(owner: PhysicsManifoldPool, handle: number): number {
    const state = requirePool(owner), slot = decode(state, handle);
    clearSlot(state, slot);
    state.generation += 1;
    return state.generation;
}
/** AX-PHY-025 */
export function releasePhysicsManifold(owner: PhysicsManifoldPool, handle: number): void {
    const state = requirePool(owner), slot = decode(state, handle), next = state.generations![slot]! + 1;
    state.byteLength -= state.ids![slot]!.length * 2;
    state.ids![slot] = null;
    state.count -= 1;
    clearSlot(state, slot);
    if (next <= 0xffffffff) {
        state.generations![slot] = next;
        state.occupied![slot] = 0;
    }
    else
        state.occupied![slot] = 2;
    state.generation += 1;
}
/** AX-PHY-026 */
export function readPhysicsManifoldSnapshot(owner: PhysicsManifoldPool, handle: number): PhysicsManifoldSnapshot {
    const state = requirePool(owner), slot = decode(state, handle), base = slot * 4, points = [] as {
        feature: number;
        x: number;
        y: number;
        z: number;
        separation: number;
        normalImpulse: number;
        tangentImpulse1: number;
        tangentImpulse2: number;
    }[];
    for (let rank = 0; rank < state.counts![slot]!; rank += 1) {
        const point = base + rank;
        points.push(Object.freeze({
            feature: state.features![point]!, x: state.positions![point * 3]!, y: state.positions![point * 3 + 1]!,
            z: state.positions![point * 3 + 2]!, separation: state.separations![point]!, normalImpulse: state.normal![point]!,
            tangentImpulse1: state.tangent![point * 2]!, tangentImpulse2: state.tangent![point * 2 + 1]!
        }));
    }
    return Object.freeze({ pairId: state.ids![slot]!, materialGeneration: state.material![slot]!, shapeGeneration: state.shape![slot]!,
        points: Object.freeze(points) });
}
/** AX-PHY-027 */
export function destroyPhysicsManifoldPool(owner: PhysicsManifoldPool): void {
    const state = states.get(owner);
    if (state === undefined || !Object.isFrozen(owner))
        throw new TypeError("manifold pool is foreign");
    if (!state.closed) {
        state.ids = null;
        state.generations = null;
        state.occupied = null;
        state.counts = null;
        state.material = null;
        state.shape = null;
        state.features = null;
        state.positions = null;
        state.separations = null;
        state.normal = null;
        state.tangent = null;
        state.candidateOrder = null;
        state.selected = null;
        state.count = 0;
        state.byteLength = 0;
        state.closed = true;
    }
}
