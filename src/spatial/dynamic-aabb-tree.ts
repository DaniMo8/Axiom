export interface DynamicAabbTree {
    readonly capacity: number;
    readonly leafCount: number;
    readonly byteLength: number;
    readonly closed: boolean;
}
export interface DynamicTreeMetrics {
    readonly leafCount: number;
    readonly nodeCount: number;
    readonly height: number;
    readonly areaRatio: number;
    readonly byteLength: number;
    readonly nodeVisits: number;
    readonly leafVisits: number;
    readonly generation: number;
}
interface State {
    capacity: number;
    margin: number;
    root: number;
    leafFree: number;
    internalFree: number;
    leafCount: number;
    nodeCount: number;
    generation: number;
    lastNodeVisits: number;
    lastLeafVisits: number;
    closed: boolean;
    proxyGenerations: Uint32Array;
    next: Int32Array;
    parent: Int32Array;
    left: Int32Array;
    right: Int32Array;
    height: Int32Array;
    minX: Float32Array;
    minY: Float32Array;
    minZ: Float32Array;
    maxX: Float32Array;
    maxY: Float32Array;
    maxZ: Float32Array;
    categories: Uint32Array;
    entities: Float64Array;
    stack: Int32Array;
    byteLength: number;
}
const states = new WeakMap<DynamicAabbTree, State>(), PROXY_FACTOR = 131072, MAX_GENERATION = 65535;
function advanceGeneration(state: State): void {
    if (state.generation >= Number.MAX_SAFE_INTEGER)
        throw new RangeError("dynamic tree generation is exhausted");
    state.generation += 1;
}
function requireTree(tree: DynamicAabbTree): State {
    const state = states.get(tree);
    if (state === undefined || state.closed || !Object.isFrozen(tree))
        throw new TypeError("dynamic tree is unavailable");
    return state;
}
function validateBox(minX: number, minY: number, minZ: number, maxX: number, maxY: number, maxZ: number): void {
    const values = [minX, minY, minZ, maxX, maxY, maxZ];
    if (values.some(value => !Number.isFinite(value) || value < -10000000 || value > 10000000)
        || minX > maxX || minY > maxY || minZ > maxZ)
        throw new RangeError("dynamic tree AABB is invalid");
}
function surface(state: State, node: number): number {
    const x = state.maxX[node]! - state.minX[node]!, y = state.maxY[node]! - state.minY[node]!;
    const z = state.maxZ[node]! - state.minZ[node]!;
    return 2 * (x * y + y * z + z * x);
}
function combinedSurface(state: State, left: number, right: number): number {
    const x = Math.max(state.maxX[left]!, state.maxX[right]!) - Math.min(state.minX[left]!, state.minX[right]!);
    const y = Math.max(state.maxY[left]!, state.maxY[right]!) - Math.min(state.minY[left]!, state.minY[right]!);
    const z = Math.max(state.maxZ[left]!, state.maxZ[right]!) - Math.min(state.minZ[left]!, state.minZ[right]!);
    return 2 * (x * y + y * z + z * x);
}
function refit(state: State, node: number): void {
    const left = state.left[node]!, right = state.right[node]!;
    state.minX[node] = Math.min(state.minX[left]!, state.minX[right]!);
    state.minY[node] = Math.min(state.minY[left]!, state.minY[right]!);
    state.minZ[node] = Math.min(state.minZ[left]!, state.minZ[right]!);
    state.maxX[node] = Math.max(state.maxX[left]!, state.maxX[right]!);
    state.maxY[node] = Math.max(state.maxY[left]!, state.maxY[right]!);
    state.maxZ[node] = Math.max(state.maxZ[left]!, state.maxZ[right]!);
    state.height[node] = 1 + Math.max(state.height[left]!, state.height[right]!);
    state.categories[node] = state.categories[left]! | state.categories[right]!;
}
function replaceChild(state: State, parent: number, oldChild: number, newChild: number): void {
    if (parent < 0)
        state.root = newChild;
    else if (state.left[parent] === oldChild)
        state.left[parent] = newChild;
    else
        state.right[parent] = newChild;
    state.parent[newChild] = parent;
}
function balance(state: State, index: number): number {
    const left = state.left[index]!, right = state.right[index]!;
    if (left < 0 || state.height[index]! < 2)
        return index;
    const difference = state.height[right]! - state.height[left]!;
    if (difference > 1) {
        const f = state.left[right]!, g = state.right[right]!, former = state.parent[index]!;
        replaceChild(state, former, index, right);
        state.left[right] = index;
        state.parent[index] = right;
        if (state.height[f]! > state.height[g]!) {
            state.right[right] = f;
            state.right[index] = g;
            state.parent[f] = right;
            state.parent[g] = index;
        }
        else {
            state.right[right] = g;
            state.right[index] = f;
            state.parent[g] = right;
            state.parent[f] = index;
        }
        refit(state, index);
        refit(state, right);
        return right;
    }
    if (difference < -1) {
        const d = state.left[left]!, e = state.right[left]!, former = state.parent[index]!;
        replaceChild(state, former, index, left);
        state.left[left] = index;
        state.parent[index] = left;
        if (state.height[d]! > state.height[e]!) {
            state.right[left] = d;
            state.left[index] = e;
            state.parent[d] = left;
            state.parent[e] = index;
        }
        else {
            state.right[left] = e;
            state.left[index] = d;
            state.parent[e] = left;
            state.parent[d] = index;
        }
        refit(state, index);
        refit(state, left);
        return left;
    }
    return index;
}
function refitUpward(state: State, start: number): void {
    for (let cursor = start; cursor >= 0;) {
        const root = balance(state, cursor);
        refit(state, root);
        cursor = state.parent[root]!;
    }
}
function allocateInternal(state: State): number {
    const node = state.internalFree;
    if (node < 0)
        throw new Error("dynamic tree internal capacity exhausted");
    state.internalFree = state.next[node]!;
    state.next[node] = -1;
    state.nodeCount += 1;
    return node;
}
function releaseInternal(state: State, node: number): void {
    state.height[node] = -1;
    state.left[node] = -1;
    state.right[node] = -1;
    state.parent[node] = -1;
    state.categories[node] = 0;
    state.next[node] = state.internalFree;
    state.internalFree = node;
    state.nodeCount -= 1;
}
function insertLeaf(state: State, leaf: number): void {
    if (state.root < 0) {
        state.root = leaf;
        state.parent[leaf] = -1;
        return;
    }
    let sibling = state.root;
    while (state.left[sibling]! >= 0) {
        const left = state.left[sibling]!, right = state.right[sibling]!;
        const leftCost = combinedSurface(state, left, leaf) - surface(state, left);
        const rightCost = combinedSurface(state, right, leaf) - surface(state, right);
        sibling = leftCost < rightCost || leftCost === rightCost && left < right ? left : right;
    }
    const oldParent = state.parent[sibling]!, parent = allocateInternal(state);
    state.parent[parent] = oldParent;
    state.left[parent] = sibling;
    state.right[parent] = leaf;
    state.height[parent] = 1;
    state.parent[sibling] = parent;
    state.parent[leaf] = parent;
    replaceChild(state, oldParent, sibling, parent);
    refit(state, parent);
    refitUpward(state, state.parent[parent]!);
}
function detachLeaf(state: State, leaf: number): void {
    if (leaf === state.root) {
        state.root = -1;
        state.parent[leaf] = -1;
        return;
    }
    const parent = state.parent[leaf]!, grand = state.parent[parent]!, sibling = state.left[parent] === leaf ? state.right[parent]! : state.left[parent]!;
    replaceChild(state, grand, parent, sibling);
    releaseInternal(state, parent);
    state.parent[leaf] = -1;
    refitUpward(state, grand);
}
function decodeProxy(state: State, proxy: number): number {
    if (!Number.isSafeInteger(proxy) || proxy <= 0)
        return -1;
    const slot = proxy % PROXY_FACTOR - 1;
    const generation = Math.floor(proxy / PROXY_FACTOR);
    return slot >= 0 && slot < state.capacity && state.height[slot] === 0 && state.proxyGenerations[slot] === generation ? slot : -1;
}
function setFatBox(state:
State, leaf: number, minX: number, minY: number, minZ: number, maxX: number, maxY: number, maxZ: number, dx = 0, dy = 0, dz = 0): void {
    state.minX[leaf] = Math.fround(minX - state.margin + Math.min(0, dx));
    state.minY[leaf] = Math.fround(minY - state.margin + Math.min(0, dy));
    state.minZ[leaf] = Math.fround(minZ - state.margin + Math.min(0, dz));
    state.maxX[leaf] = Math.fround(maxX + state.margin + Math.max(0, dx));
    state.maxY[leaf] = Math.fround(maxY + state.margin + Math.max(0, dy));
    state.maxZ[leaf] = Math.fround(maxZ + state.margin + Math.max(0, dz));
}
/** AX-SPA-001 */
export function createDynamicAabbTree(capacity: number, margin: number): DynamicAabbTree {
    if (!Number.isInteger(capacity) || capacity < 1 || capacity > 100000 || !Number.isFinite(margin) || margin < 0 || margin > 100)
        throw new RangeError("dynamic tree configuration is invalid");
    const count = capacity * 2 - 1, proxyGenerations = new Uint32Array(capacity);
    proxyGenerations.fill(1);
    const next = new Int32Array(count), parent = new Int32Array(count), left = new Int32Array(count);
    const right = new Int32Array(count), height = new Int32Array(count);
    parent.fill(-1);
    left.fill(-1);
    right.fill(-1);
    height.fill(-1);
    for (let slot = 0; slot < capacity - 1; slot += 1)
        next[slot] = slot + 1;
    next[capacity - 1] = -1;
    for (let node = capacity; node < count - 1; node += 1)
        next[node] = node + 1;
    if (count > capacity)
        next[count - 1] = -1;
    const minX = new Float32Array(count), minY = new Float32Array(count), minZ = new Float32Array(count), maxX = new Float32Array(count);
    const maxY = new Float32Array(count), maxZ = new Float32Array(count), categories = new Uint32Array(count), entities = new Float64Array(count);
    const stack = new Int32Array(count), byteLength = [proxyGenerations, next, parent, left, right, height, minX, minY, minZ,
        maxX, maxY, maxZ, categories, entities, stack].reduce((sum, value) => sum + value.byteLength, 0);
    const state: State = { capacity, margin: Math.fround(margin), root: -1, leafFree: 0, internalFree: count > capacity ? capacity : -1,
        leafCount: 0, nodeCount: 0, generation: 0, lastNodeVisits: 0, lastLeafVisits: 0, closed: false, proxyGenerations, next,
        parent, left, right, height, minX, minY, minZ, maxX, maxY, maxZ, categories, entities, stack, byteLength };
    let facade: DynamicAabbTree;
    facade = Object.freeze(Object.defineProperties({}, { capacity: { enumerable: true, get: () => state.closed ? 0 : capacity },
        leafCount: { enumerable: true, get: () => state.closed ? 0 : state.leafCount }, byteLength: { enumerable: true,
            get: () => state.closed ? 0 : state.byteLength }, closed: { enumerable: true, get: () => state.closed } })) as DynamicAabbTree;
    states.set(facade, state);
    return facade;
}
/** AX-SPA-002 */
export function insertDynamicAabbProxy(tree:
DynamicAabbTree, minX: number, minY: number, minZ: number, maxX: number, maxY: number, maxZ: number, category: number, entity: number): number {
    const state = requireTree(tree);
    validateBox(minX, minY, minZ, maxX, maxY, maxZ);
    if (!Number.isInteger(category) || category <= 0 || category > 0xffffffff || !Number.isSafeInteger(entity) || entity <= 0)
        throw new RangeError("dynamic tree proxy metadata is invalid");
    const leaf = state.leafFree;
    if (leaf < 0)
        return 0;
    advanceGeneration(state);
    state.leafFree = state.next[leaf]!;
    state.next[leaf] = -1;
    state.height[leaf] = 0;
    state.categories[leaf] = category;
    state.entities[leaf] = entity;
    setFatBox(state, leaf, minX, minY, minZ, maxX, maxY, maxZ);
    insertLeaf(state, leaf);
    state.leafCount += 1;
    state.nodeCount += 1;
    return state.proxyGenerations[leaf]! * PROXY_FACTOR + leaf + 1;
}
/** AX-SPA-003 */
export function moveDynamicAabbProxy(tree: DynamicAabbTree,
proxy: number, minX: number, minY: number, minZ: number, maxX: number, maxY: number, maxZ: number, dx: number, dy: number, dz: number): boolean {
    const state = requireTree(tree), leaf = decodeProxy(state, proxy);
    validateBox(minX, minY, minZ, maxX, maxY, maxZ);
    if (leaf < 0 || [dx, dy, dz].some(value => !Number.isFinite(value) || value < -100000 || value > 100000))
        throw new RangeError("dynamic tree move is invalid");
    if (minX >= state.minX[leaf]! && minY >= state.minY[leaf]! && minZ >= state.minZ[leaf]!
        && maxX <= state.maxX[leaf]! && maxY <= state.maxY[leaf]! && maxZ <= state.maxZ[leaf]!)
        return false;
    advanceGeneration(state);
    detachLeaf(state, leaf);
    setFatBox(state, leaf, minX, minY, minZ, maxX, maxY, maxZ, dx, dy, dz);
    insertLeaf(state, leaf);
    return true;
}
/** AX-SPA-004 */
export function removeDynamicAabbProxy(tree: DynamicAabbTree, proxy: number): boolean {
    const state = requireTree(tree), leaf = decodeProxy(state, proxy);
    if (leaf < 0)
        return false;
    advanceGeneration(state);
    detachLeaf(state, leaf);
    state.height[leaf] = -1;
    state.categories[leaf] = 0;
    state.entities[leaf] = 0;
    if (state.proxyGenerations[leaf]! >= MAX_GENERATION)
        state.next[leaf] = -1;
    else {
        state.proxyGenerations[leaf] = state.proxyGenerations[leaf]! + 1;
        state.next[leaf] = state.leafFree;
        state.leafFree = leaf;
    }
    state.leafCount -= 1;
    state.nodeCount -= 1;
    return true;
}
/** AX-SPA-005 */
export function queryDynamicAabbTree(tree: DynamicAabbTree, minX: number,
minY: number, minZ: number, maxX: number, maxY: number, maxZ: number, categoryMask: number, proxies: Float64Array, entities: Float64Array): number {
    const state = requireTree(tree);
    validateBox(minX, minY, minZ, maxX, maxY, maxZ);
    if (!Number.isInteger(categoryMask) || categoryMask <= 0 || categoryMask > 0xffffffff || !(proxies instanceof Float64Array)
        || !(entities instanceof Float64Array) || proxies.length < 1 || proxies.length !== entities.length || proxies.length > 100000)
        throw new RangeError("dynamic tree query is invalid");
    let stackCount = 0, total = 0, written = 0;
    if (state.root >= 0)
        state.stack[stackCount++] = state.root;
    state.lastNodeVisits = 0;
    state.lastLeafVisits = 0;
    while (stackCount > 0) {
        const node = state.stack[--stackCount]!;
        state.lastNodeVisits += 1;
        if ((state.categories[node]! & categoryMask) === 0 || state.maxX[node]! < minX || state.minX[node]! > maxX
            || state.maxY[node]! < minY || state.minY[node]! > maxY || state.maxZ[node]! < minZ || state.minZ[node]! > maxZ)
            continue;
        if (state.left[node]! >= 0) {
            state.stack[stackCount++] = state.right[node]!;
            state.stack[stackCount++] = state.left[node]!;
            continue;
        }
        state.lastLeafVisits += 1;
        total += 1;
        const proxy = state.proxyGenerations[node]! * PROXY_FACTOR + node + 1, entity = state.entities[node]!;
        let insert = written;
        while (insert > 0 && (entities[insert - 1]! > entity
            || entities[insert - 1] === entity && proxies[insert - 1]! > proxy))
            insert -= 1;
        if (insert < proxies.length) {
            const end = Math.min(written, proxies.length - 1);
            for (let output = end; output > insert; output -= 1) {
                proxies[output] = proxies[output - 1]!;
                entities[output] = entities[output - 1]!;
            }
            proxies[insert] = proxy;
            entities[insert] = entity;
            if (written < proxies.length)
                written += 1;
        }
    }
    return total;
}
/** AX-SPA-009 */
export function queryDynamicAabbTreeFrustum(tree: DynamicAabbTree, planes: Float32Array, proxies: Float64Array, entities: Float64Array): number {
    const state = requireTree(tree);
    if (!(planes instanceof Float32Array) || planes.length < 24 || !(proxies instanceof Float64Array)
        || !(entities instanceof Float64Array) || proxies.length < 1 || proxies.length !== entities.length || proxies.length > 100000
        || proxies.buffer === entities.buffer || proxies.buffer === state.entities.buffer || entities.buffer === state.entities.buffer)
        throw new RangeError("dynamic tree frustum query is invalid");
    for (let plane = 0; plane < 6; plane += 1) {
        const offset = plane * 4, x = planes[offset]!, y = planes[offset + 1]!, z = planes[offset + 2]!, w = planes[offset + 3]!;
        const length = Math.hypot(x, y, z);
        if (![x, y, z, w].every(value => Number.isFinite(value) && value >= -10000000 && value <= 10000000)
            || Math.abs(length - 1) > 1e-4)
            throw new RangeError("dynamic tree frustum plane is invalid");
    }
    let stackCount = 0, total = 0, written = 0;
    if (state.root >= 0)
        state.stack[stackCount++] = state.root;
    state.lastNodeVisits = 0;
    state.lastLeafVisits = 0;
    while (stackCount > 0) {
        const node = state.stack[--stackCount]!;
        state.lastNodeVisits += 1;
        let visible = true;
        for (let plane = 0; plane < 6; plane += 1) {
            const offset = plane * 4, x = planes[offset]!, y = planes[offset + 1]!;
            const z = planes[offset + 2]!, positiveX = x >= 0 ? state.maxX[node]! : state.minX[node]!;
            const positiveY = y >= 0 ? state.maxY[node]! : state.minY[node]!;
            const positiveZ = z >= 0 ? state.maxZ[node]! : state.minZ[node]!;
            if (x * positiveX + y * positiveY + z * positiveZ + planes[offset + 3]! < 0) {
                visible = false;
                break;
            }
        }
        if (!visible)
            continue;
        if (state.left[node]! >= 0) {
            state.stack[stackCount++] = state.right[node]!;
            state.stack[stackCount++] = state.left[node]!;
            continue;
        }
        state.lastLeafVisits += 1;
        total += 1;
        const proxy = state.proxyGenerations[node]! * PROXY_FACTOR + node + 1;
        const entity = state.entities[node]!;
        let insert = written;
        while (insert > 0 && (entities[insert - 1]! > entity
            || entities[insert - 1] === entity && proxies[insert - 1]! > proxy))
            insert -= 1;
        if (insert < proxies.length) {
            const end = Math.min(written, proxies.length - 1);
            for (let output = end; output > insert; output -= 1) {
                proxies[output] = proxies[output - 1]!;
                entities[output] = entities[output - 1]!;
            }
            proxies[insert] = proxy;
            entities[insert] = entity;
            if (written < proxies.length)
                written += 1;
        }
    }
    return total;
}
/** AX-SPA-006 */
export function readDynamicAabbTreeMetrics(tree: DynamicAabbTree): DynamicTreeMetrics {
    const state = requireTree(tree);
    let sum = 0;
    for (let node = 0; node < state.height.length; node += 1)
        if (state.height[node]! >= 0)
            sum += surface(state, node);
    const rootArea = state.root < 0 ? 0 : surface(state, state.root);
    return Object.freeze({ leafCount: state.leafCount, nodeCount: state.nodeCount, height: state.root < 0 ? 0 : state.height[state.root]!,
        areaRatio: rootArea === 0 ? 0 : sum / rootArea, byteLength: state.byteLength, nodeVisits: state.lastNodeVisits,
        leafVisits: state.lastLeafVisits, generation: state.generation });
}
/** AX-SPA-007 */
export function validateDynamicAabbTree(tree: DynamicAabbTree): boolean {
    const state = requireTree(tree), seen = new Uint8Array(state.height.length), stack: number[] = [];
    if (state.leafCount === 0) {
        if (state.root !== -1 || state.nodeCount !== 0)
            throw new Error("empty tree is corrupt");
    }
    else {
        if (state.root < 0 || state.parent[state.root] !== -1)
            throw new Error("tree root is corrupt");
        stack.push(state.root);
    }
    let leaves = 0, nodes = 0;
    while (stack.length > 0) {
        const node = stack.pop()!;
        if (node < 0 || node >= seen.length || seen[node] !== 0)
            throw new Error("tree topology is corrupt");
        seen[node] = 1;
        nodes += 1;
        if (state.left[node]! < 0) {
            if (node >= state.capacity || state.height[node] !== 0
                || state.right[node] !== -1 || state.categories[node] === 0 || !Number.isSafeInteger(state.entities[node])
                || state.entities[node]! <= 0)
                throw new Error("tree leaf is corrupt");
            leaves += 1;
            continue;
        }
        const left = state.left[node]!, right = state.right[node]!;
        if (node < state.capacity || left < 0 || right < 0
            || state.parent[left] !== node || state.parent[right] !== node)
            throw new Error("tree parent is corrupt");
        if (state.minX[node]! > state.minX[left]! || state.maxX[node]! < state.maxX[left]! || state.minX[node]! > state.minX[right]!
            || state.maxX[node]! < state.maxX[right]! || state.minY[node]! > state.minY[left]! || state.maxY[node]! < state.maxY[left]!
            || state.minY[node]! > state.minY[right]! || state.maxY[node]! < state.maxY[right]! || state.minZ[node]! > state.minZ[left]!
            || state.maxZ[node]! < state.maxZ[left]! || state.minZ[node]! > state.minZ[right]! || state.maxZ[node]! < state.maxZ[right]!
            || state.categories[node] !== ((state.categories[left]! | state.categories[right]!) >>> 0)
            || state.height[node] !== 1 + Math.max(state.height[left]!, state.height[right]!))
            throw new Error("tree bounds are corrupt");
        stack.push(right, left);
    }
    if (leaves !== state.leafCount || nodes !== state.nodeCount)
        throw new Error("tree counts are corrupt");
    for (let leaf = state.leafFree; leaf >= 0; leaf = state.next[leaf]!) {
        if (leaf >= state.capacity || seen[leaf] !== 0 || state.height[leaf] !== -1)
            throw new Error("tree leaf free list is corrupt");
        seen[leaf] = 2;
    }
    for (let node = state.internalFree; node >= 0; node = state.next[node]!) {
        if (node < state.capacity || node >= seen.length || seen[node] !== 0 || state.height[node] !== -1)
            throw new Error("tree internal free list is corrupt");
        seen[node] = 2;
    }
    for (let node = 0; node < seen.length; node += 1)
        if (seen[node] === 0
            && (node >= state.capacity || state.proxyGenerations[node] !== MAX_GENERATION || state.height[node] !== -1 || state.next[node] !== -1))
            throw new Error("tree ownership partition is corrupt");
    return true;
}
/** AX-SPA-008 */
export function destroyDynamicAabbTree(tree: DynamicAabbTree): void {
    const state = states.get(tree);
    if (state === undefined || !Object.isFrozen(tree))
        throw new TypeError("dynamic tree is foreign");
    if (state.closed)
        return;
    state.closed = true;
    state.capacity = 0;
    state.root = -1;
    state.leafCount = 0;
    state.nodeCount = 0;
    state.byteLength = 0;
    state.proxyGenerations = new Uint32Array(0);
    state.next = state.parent = state.left = state.right = state.height = state.stack = new Int32Array(0);
    state.minX = state.minY = state.minZ = state.maxX = state.maxY = state.maxZ = new Float32Array(0);
    state.categories = new Uint32Array(0);
    state.entities = new Float64Array(0);
}
