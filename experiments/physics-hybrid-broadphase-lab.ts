import { createDynamicAabbTree, destroyDynamicAabbTree, insertDynamicAabbProxy, queryDynamicAabbTree } from "../src/spatial/dynamic-aabb-tree.ts";
export interface HybridBroadphaseMeasurement {
    readonly staticCount: number;
    readonly dynamicCount: number;
    readonly queryCount: number;
    readonly exact: boolean;
    readonly oneTreeMilliseconds: number;
    readonly hybridMilliseconds: number;
    readonly speedup: number;
}
interface StaticBvh {
    readonly root: number;
    readonly minX: Float64Array;
    readonly minY: Float64Array;
    readonly minZ: Float64Array;
    readonly maxX: Float64Array;
    readonly maxY: Float64Array;
    readonly maxZ: Float64Array;
    readonly left: Int32Array;
    readonly right: Int32Array;
    readonly entity: Int32Array;
    readonly stack: Int32Array;
}
function nowMilliseconds(): number {
    return typeof performance === "object" ? performance.now() : Date.now();
}
function createStaticBvh(boxes: Float64Array, count: number): StaticBvh {
    const capacity = count * 2;
    const minX = new Float64Array(capacity);
    const minY = new Float64Array(capacity);
    const minZ = new Float64Array(capacity);
    const maxX = new Float64Array(capacity);
    const maxY = new Float64Array(capacity);
    const maxZ = new Float64Array(capacity);
    const left = new Int32Array(capacity);
    const right = new Int32Array(capacity);
    const entity = new Int32Array(capacity);
    left.fill(-1);
    right.fill(-1);
    entity.fill(-1);
    let nodeCount = 0;
    const build = (ids: number[]): number => {
        const node = nodeCount++;
        let lowX = Number.POSITIVE_INFINITY;
        let lowY = Number.POSITIVE_INFINITY;
        let lowZ = Number.POSITIVE_INFINITY;
        let highX = Number.NEGATIVE_INFINITY;
        let highY = Number.NEGATIVE_INFINITY;
        let highZ = Number.NEGATIVE_INFINITY;
        for (const id of ids) {
            const offset = id * 6;
            lowX = Math.min(lowX, boxes[offset]!);
            lowY = Math.min(lowY, boxes[offset + 1]!);
            lowZ = Math.min(lowZ, boxes[offset + 2]!);
            highX = Math.max(highX, boxes[offset + 3]!);
            highY = Math.max(highY, boxes[offset + 4]!);
            highZ = Math.max(highZ, boxes[offset + 5]!);
        }
        minX[node] = lowX;
        minY[node] = lowY;
        minZ[node] = lowZ;
        maxX[node] = highX;
        maxY[node] = highY;
        maxZ[node] = highZ;
        if (ids.length === 1) {
            entity[node] = ids[0]! + 1;
            return node;
        }
        const extentX = highX - lowX;
        const extentY = highY - lowY;
        const extentZ = highZ - lowZ;
        const axis = extentX >= extentY && extentX >= extentZ ? 0 : extentY >= extentZ ? 1 : 2;
        ids.sort((a, b) => {
            const aOffset = a * 6;
            const bOffset = b * 6;
            return (boxes[aOffset + axis]! + boxes[aOffset + axis + 3]!)
                - (boxes[bOffset + axis]! + boxes[bOffset + axis + 3]!) || a - b;
        });
        const middle = ids.length >>> 1;
        left[node] = build(ids.slice(0, middle));
        right[node] = build(ids.slice(middle));
        return node;
    };
    const root = build(Array.from({ length: count }, (_, index) => index));
    return Object.freeze({
        root, minX, minY, minZ, maxX, maxY, maxZ,
        left, right, entity, stack: new Int32Array(capacity)
    });
}
function queryStaticBvh(bvh: StaticBvh, query: readonly number[], output: Int32Array, offset: number): number {
    let stackCount = 0;
    let count = offset;
    bvh.stack[stackCount++] = bvh.root;
    while (stackCount > 0) {
        const node = bvh.stack[--stackCount]!;
        if (bvh.maxX[node]! < query[0]! || bvh.minX[node]! > query[3]!
            || bvh.maxY[node]! < query[1]! || bvh.minY[node]! > query[4]!
            || bvh.maxZ[node]! < query[2]! || bvh.minZ[node]! > query[5]!)
            continue;
        if (bvh.entity[node]! > 0)
            output[count++] = bvh.entity[node]!;
        else {
            bvh.stack[stackCount++] = bvh.right[node]!;
            bvh.stack[stackCount++] = bvh.left[node]!;
        }
    }
    return count;
}
function overlaps(boxes: Float64Array, id: number, query: readonly number[]): boolean {
    const offset = id * 6;
    return boxes[offset + 3]! >= query[0]! && boxes[offset]! <= query[3]!
        && boxes[offset + 4]! >= query[1]! && boxes[offset + 1]! <= query[4]!
        && boxes[offset + 5]! >= query[2]! && boxes[offset + 2]! <= query[5]!;
}
export function measureHybridBroadphase(staticCount = 1500, dynamicCount = 500, queryCount = 1000): HybridBroadphaseMeasurement {
    const total = staticCount + dynamicCount;
    if (!Number.isSafeInteger(staticCount) || staticCount < 1
        || !Number.isSafeInteger(dynamicCount) || dynamicCount < 1
        || total > 10000)
        throw new RangeError("body counts");
    if (!Number.isSafeInteger(queryCount) || queryCount < 1 || queryCount > 10000) {
        throw new RangeError("queryCount");
    }
    const boxes = new Float64Array(total * 6);
    for (let id = 0; id < total; id += 1) {
        const x = (id % 100) * 2;
        const z = Math.floor(id / 100) * 2;
        const offset = id * 6;
        boxes.set([x, 0, z, x + 1, 1, z + 1], offset);
    }
    const staticBvh = createStaticBvh(boxes, staticCount);
    const oneTree = createDynamicAabbTree(total, 0);
    const dynamicTree = createDynamicAabbTree(dynamicCount, 0);
    for (let id = 0; id < total; id += 1) {
        const offset = id * 6;
        insertDynamicAabbProxy(oneTree,
        boxes[offset]!, boxes[offset + 1]!, boxes[offset + 2]!, boxes[offset + 3]!, boxes[offset + 4]!, boxes[offset + 5]!, 1, id + 1);
        if (id >= staticCount) {
            insertDynamicAabbProxy(dynamicTree,
            boxes[offset]!, boxes[offset + 1]!, boxes[offset + 2]!, boxes[offset + 3]!, boxes[offset + 4]!, boxes[offset + 5]!, 1, id + 1);
        }
    }
    const proxies = new Float64Array(total);
    const entities = new Float64Array(total);
    const hybrid = new Int32Array(total);
    const marks = new Uint32Array(total);
    let generation = 0;
    let exact = true;
    const queries = Array.from({ length: queryCount }, (_, index) => {
        const x = (index * 37 % 190);
        const z = (index * 53 % 35);
        return Object.freeze([x, -1, z, x + 8, 2, z + 8]);
    });
    const oneStart = nowMilliseconds();
    for (const query of queries) {
        queryDynamicAabbTree(oneTree, query[0]!, query[1]!, query[2]!, query[3]!, query[4]!, query[5]!, 1, proxies, entities);
    }
    const oneTreeMilliseconds = nowMilliseconds() - oneStart;
    const hybridStart = nowMilliseconds();
    for (const query of queries) {
        let count = queryStaticBvh(staticBvh, query, hybrid, 0);
        const dynamicHits = queryDynamicAabbTree(dynamicTree, query[0]!, query[1]!, query[2]!, query[3]!, query[4]!, query[5]!, 1, proxies, entities);
        for (let index = 0; index < dynamicHits; index += 1)
            hybrid[count++] = entities[index]!;
    }
    const hybridMilliseconds = nowMilliseconds() - hybridStart;
    for (const query of queries) {
        generation += 1;
        let count = queryStaticBvh(staticBvh, query, hybrid, 0);
        const dynamicHits = queryDynamicAabbTree(dynamicTree, query[0]!, query[1]!, query[2]!, query[3]!, query[4]!, query[5]!, 1, proxies, entities);
        for (let index = 0; index < dynamicHits; index += 1)
            hybrid[count++] = entities[index]!;
        for (let index = 0; index < count; index += 1)
            marks[hybrid[index]! - 1] = generation;
        for (let id = 0; id < total; id += 1) {
            if ((marks[id] === generation) !== overlaps(boxes, id, query))
                exact = false;
        }
    }
    destroyDynamicAabbTree(oneTree);
    destroyDynamicAabbTree(dynamicTree);
    return Object.freeze({
        staticCount, dynamicCount, queryCount, exact,
        oneTreeMilliseconds, hybridMilliseconds,
        speedup: oneTreeMilliseconds / hybridMilliseconds
    });
}
