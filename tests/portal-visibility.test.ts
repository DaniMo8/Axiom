import assert from "node:assert/strict";
import test from "node:test";
import { buildPortalRoomVisibility, createPortalVisibilityGraph,
createPortalInstanceRooms, createPortalVisibilityWorkspace, filterPortalVisibilityCandidates, } from "../src/render/portal-visibility.ts";
const rectangle = (x: number) => [
    [x, -1, -1], [x, 1, -1], [x, 1, 1], [x, -1, 1],
] as const;
test("AX-CUL-006 owns a stable room-grouped convex portal graph", () => {
    const vertices = rectangle(2);
    const sources = [
        { from: 1, to: 2, open: false, vertices },
        { from: 0, to: 1, open: true, vertices: rectangle(1) },
    ] as const;
    const graph = createPortalVisibilityGraph(3, sources);
    assert.equal(Object.isFrozen(graph), true);
    assert.deepEqual(Array.from(graph.offsets), [0, 1, 2, 2]);
    assert.deepEqual(Array.from(graph.targets), [1, 2]);
    assert.deepEqual(Array.from(graph.open), [1, 0]);
    assert.deepEqual(Array.from(graph.vertexOffsets), [0, 4, 8]);
    assert.deepEqual(Array.from(graph.vertices.slice(0, 12)), rectangle(1).flat());
    assert.equal(graph.portalPlanes.length, 8);
    assert.deepEqual(sources[0]!.vertices, vertices);
});
test("AX-CUL-010 compiles complete durable UUID rooms in instance order", () => {
    const first = "00000000-0000-8000-8000-000000000001";
    const second = "00000000-0000-8000-8000-000000000002";
    const ids = Object.freeze([second, first, second]);
    const assignments = Object.freeze([
        Object.freeze({ entityId: first, room: 3 }),
        Object.freeze({ entityId: second, room: 1 }),
    ]);
    const rooms = createPortalInstanceRooms(ids, assignments, 4);
    assert.deepEqual(Array.from(rooms), [1, 3, 1]);
    rooms[0] = 2;
    assert.deepEqual(ids, [second, first, second]);
    assert.deepEqual(assignments[1], { entityId: second, room: 1 });
});
test("AX-CUL-010 rejects incomplete duplicate unknown malformed and uppercase assignments", () => {
    const first = "00000000-0000-8000-8000-000000000001";
    const second = "00000000-0000-8000-8000-000000000002";
    const ids = Object.freeze([first, second]);
    assert.throws(() => createPortalInstanceRooms(ids, Object.freeze([
        Object.freeze({ entityId: first, room: 0 }),
    ]), 2), /incomplete/);
    assert.throws(() => createPortalInstanceRooms(ids, Object.freeze([
        Object.freeze({ entityId: first, room: 0 }), Object.freeze({ entityId: first, room: 1 }),
    ]), 2), /assignment/);
    assert.throws(() => createPortalInstanceRooms(Object.freeze([first]), Object.freeze([
        Object.freeze({ entityId: second, room: 0 }),
    ]), 1), /assignment/);
    const lettered = "a0000000-0000-8000-8000-000000000001";
    assert.throws(() => createPortalInstanceRooms(Object.freeze([lettered.toUpperCase()]), Object.freeze([
        Object.freeze({ entityId: first, room: 0 }),
    ]), 1), /identity/);
    assert.throws(() => createPortalInstanceRooms(Object.freeze([first]), Object.freeze([
        Object.freeze({ entityId: first, room: 1 }),
    ]), 1), /assignment/);
});
test("AX-CUL-010 requires frozen exact authoring records", () => {
    const id = "00000000-0000-8000-8000-000000000001";
    assert.throws(() => createPortalInstanceRooms([id], Object.freeze([
        Object.freeze({ entityId: id, room: 0 }),
    ]), 1), RangeError);
    assert.throws(() => createPortalInstanceRooms(Object.freeze([id]), [
        Object.freeze({ entityId: id, room: 0 }),
    ], 1), RangeError);
    assert.throws(() => createPortalInstanceRooms(Object.freeze([id]), Object.freeze([
        { entityId: id, room: 0 },
    ]), 1), RangeError);
});
test("AX-CUL-009 stably intersects spatial candidates with visible rooms", () => {
    const candidates = new Float64Array([5, 1, 3, 3, 2, 4]);
    const rooms = new Uint16Array([0, 1, 2, 3, 2]);
    const visible = new Uint8Array([1, 0, 1, 0]);
    assert.equal(filterPortalVisibilityCandidates(candidates, 6, rooms, visible), 4);
    assert.deepEqual(Array.from(candidates.slice(0, 4)), [5, 1, 3, 3]);
    const fallback = new Float64Array([4, 2, 1]);
    assert.equal(filterPortalVisibilityCandidates(fallback, 3, rooms, new Uint8Array([1, 1, 1, 1])), 3);
    assert.deepEqual(Array.from(fallback), [4, 2, 1]);
});
test("AX-CUL-009 validates every candidate and room before mutation", () => {
    const candidates = new Float64Array([1, 2, 99]);
    const original = candidates.slice();
    assert.throws(() => filterPortalVisibilityCandidates(candidates, 3, new Uint16Array([0, 1]), new Uint8Array([1, 1])), /candidate/);
    assert.deepEqual(candidates, original);
    assert.throws(() => filterPortalVisibilityCandidates(new Float64Array([1]), 1, new Uint16Array([2]), new Uint8Array([1, 1])), /instance room/);
    assert.throws(() => filterPortalVisibilityCandidates(new Float64Array([1]), 1, new Uint16Array([0]), new Uint8Array([2])), /room visibility/);
});
test("AX-CUL-009 matches brute force across 10,000 warm stable filters without allocation", () => {
    const instanceCount = 256;
    const rooms = new Uint16Array(instanceCount);
    for (let instance = 0; instance < instanceCount; instance += 1)
        rooms[instance] = instance % 16;
    const visibility = new Uint8Array(16);
    for (let room = 0; room < visibility.length; room += 1)
        visibility[room] = room % 3 === 0 ? 1 : 0;
    const candidates = new Float64Array(instanceCount);
    const expected: number[] = [];
    for (let instance = 0; instance < instanceCount; instance += 1) {
        candidates[instance] = instanceCount - instance;
        const entity = instanceCount - instance;
        if (visibility[rooms[entity - 1]!] !== 0)
            expected.push(entity);
    }
    const original = globalThis.Float64Array;
    let constructions = 0;
    Object.defineProperty(globalThis, "Float64Array", {
        configurable: true,
        value: new Proxy(original, {
            construct(target, argumentsList, newTarget) {
                constructions += 1;
                return Reflect.construct(target, argumentsList, newTarget);
            },
        }),
    });
    try {
        for (let iteration = 0; iteration < 10000; iteration += 1) {
            for (let instance = 0; instance < instanceCount; instance += 1) {
                candidates[instance] = instanceCount - instance;
            }
            const count = filterPortalVisibilityCandidates(candidates, instanceCount, rooms, visibility);
            assert.equal(count, expected.length);
            for (let index = 0; index < count; index += 1)
                assert.equal(candidates[index], expected[index]);
        }
    }
    finally {
        Object.defineProperty(globalThis, "Float64Array", { configurable: true, value: original });
    }
    assert.equal(constructions, 0);
});
test("AX-CUL-008 publishes exact ascending 3D portal rooms and coplanar policy", () => {
    const graph = createPortalVisibilityGraph(4, [
        { from: 0, to: 1, open: true, vertices: rectangle(1) },
        { from: 1, to: 2, open: true, vertices: rectangle(2) },
        { from: 1, to: 3, open: true, vertices: [
                [2, 3, -1], [2, 5, -1], [2, 5, 1], [2, 3, 1],
            ] },
    ]);
    const workspace = createPortalVisibilityWorkspace(4, 8, 16, 16);
    const output = new Uint16Array(4);
    assert.equal(buildPortalRoomVisibility(graph, 0, new Float64Array([0, 0, 0]), workspace, output), 3);
    assert.deepEqual(Array.from(output.slice(0, 3)), [0, 1, 2]);
    assert.deepEqual(Array.from(workspace.counters), [3, 3]);
    assert.equal(buildPortalRoomVisibility(graph, 0, new Float64Array([1, 0, 0]), workspace, output), 4);
    assert.deepEqual(Array.from(output), [0, 1, 2, 3]);
});
test("AX-CUL-008 keeps output unchanged and zeroes counters on every dynamic overflow", () => {
    const graph = createPortalVisibilityGraph(2, [
        { from: 0, to: 1, open: true, vertices: rectangle(1) },
    ]);
    for (const workspace of [
        createPortalVisibilityWorkspace(2, 1, 8, 8),
        createPortalVisibilityWorkspace(2, 2, 3, 8),
        createPortalVisibilityWorkspace(2, 2, 8, 3),
    ]) {
        workspace.counters.set([99, 99]);
        const output = new Uint16Array([77, 88]);
        assert.throws(() => buildPortalRoomVisibility(graph, 0, new Float64Array([0, 0, 0]), workspace, output), /capacity/);
        assert.deepEqual(Array.from(output), [77, 88]);
        assert.deepEqual(Array.from(workspace.counters), [0, 0]);
    }
});
test("AX-CUL-008 rejects foreign, malformed, short, and aliased storage before mutation", () => {
    const graph = createPortalVisibilityGraph(2, [{ from: 0, to: 1, open: true, vertices: rectangle(1) }]);
    const workspace = createPortalVisibilityWorkspace(2, 2, 8, 8);
    const output = new Uint16Array([71, 72]);
    workspace.counters.set([5, 6]);
    assert.throws(() => buildPortalRoomVisibility(graph, 2, new Float64Array([0, 0, 0]), workspace, output), RangeError);
    assert.throws(() => buildPortalRoomVisibility(graph, 0, new Float64Array([Number.NaN, 0, 0]), workspace, output), RangeError);
    assert.throws(() => buildPortalRoomVisibility(graph, 0, new Float64Array([0, 0, 0]), workspace, new Uint16Array(1)), RangeError);
    const aliasedOutput = new Uint16Array(workspace.stateRooms.buffer, 0, 2);
    assert.throws(() => buildPortalRoomVisibility(graph, 0, new Float64Array([0, 0, 0]), workspace, aliasedOutput), /storage/);
    assert.deepEqual(Array.from(output), [71, 72]);
    assert.deepEqual(Array.from(workspace.counters), [5, 6]);
});
test("AX-CUL-008 supports 130 rooms with deterministic multiword path ownership", () => {
    const roomCount = 130;
    const graph = createPortalVisibilityGraph(roomCount, Array.from({ length: roomCount - 1 }, (_, index) => ({
        from: 0, to: index + 1, open: true, vertices: rectangle(1),
    })));
    const workspace = createPortalVisibilityWorkspace(roomCount, roomCount, 8, 8);
    const output = new Uint16Array(roomCount);
    assert.equal(buildPortalRoomVisibility(graph, 0, new Float64Array([0, 0, 0]), workspace, output), roomCount);
    assert.deepEqual(Array.from(output), Array.from({ length: roomCount }, (_, index) => index));
    assert.deepEqual(Array.from(workspace.counters), [roomCount, roomCount]);
});
test("AX-CUL-006 rejects every documented hostile geometry class", () => {
    assert.throws(() => createPortalVisibilityGraph(0, []), RangeError);
    assert.throws(() => createPortalVisibilityGraph(1025, []), RangeError);
    assert.throws(() => createPortalVisibilityGraph(2, [{ from: 0, to: 2, open: true, vertices: rectangle(1) }]), RangeError);
    assert.throws(() => createPortalVisibilityGraph(2, [{ from: 0, to: 1, open: true, vertices: [
                [1, 0, 0], [1, 1, 0], [1, 2, 0],
            ] }]), /area/);
    assert.throws(() => createPortalVisibilityGraph(2, [{ from: 0, to: 1, open: true, vertices: [
                [1, -1, -1], [1, 1, -1], [1.1, 1, 1], [1, -1, 1],
            ] }]), /planarity/);
    assert.throws(() => createPortalVisibilityGraph(2, [{ from: 0, to: 1, open: true, vertices: [
                [1, -1, -1], [1, 1, -1], [1, 0, 0], [1, 1, 1], [1, -1, 1],
            ] }]), /convexity/);
    assert.throws(() => createPortalVisibilityGraph(2, [{ from: 0, to: 1, open: true, vertices: [
                [1e9 + 1, -1, -1], [1e9 + 1, 1, -1], [1e9 + 1, 1, 1],
            ] }]), /coordinate/);
});
test("AX-CUL-007 owns exact bounded zeroed workspace storage", () => {
    const workspace = createPortalVisibilityWorkspace(130, 256, 32);
    assert.equal(Object.isFrozen(workspace), true);
    assert.equal(workspace.pathWordsPerState, 5);
    assert.equal(workspace.stateRooms.length, 256);
    assert.equal(workspace.statePaths.length, 1280);
    assert.equal(workspace.planes.length, 32768);
    assert.equal(workspace.scratchA.length, 96);
    assert.deepEqual(Array.from(workspace.counters), [0, 0]);
    assert.throws(() => createPortalVisibilityWorkspace(0, 1, 1), RangeError);
    assert.throws(() => createPortalVisibilityWorkspace(1025, 1, 1), RangeError);
    assert.throws(() => createPortalVisibilityWorkspace(1, 0, 1), RangeError);
    assert.throws(() => createPortalVisibilityWorkspace(1, 65537, 1), RangeError);
    assert.throws(() => createPortalVisibilityWorkspace(1, 1, 0), RangeError);
    assert.throws(() => createPortalVisibilityWorkspace(1, 1, 257), RangeError);
    assert.throws(() => createPortalVisibilityWorkspace(1, 1, 1, 2), RangeError);
    assert.throws(() => createPortalVisibilityWorkspace(1, 1, 1, 257), RangeError);
});
test("AX-CUL-008 matches 1,000 independent ray-slope oracle chains", () => {
    let randomState = 0x8c28006d;
    let outcomeHash = 0x811c9dc5;
    for (let caseIndex = 0; caseIndex < 1000; caseIndex += 1) {
        const random = () => {
            randomState ^= randomState << 13;
            randomState ^= randomState >>> 17;
            randomState ^= randomState << 5;
            return (randomState >>> 0) / 4294967296;
        };
        const portalCount = 2 + Math.floor(random() * 5);
        const portals: Array<{
            from: number;
            to: number;
            open: boolean;
            vertices: readonly (readonly [
                number,
                number,
                number
            ])[];
        }> = [];
        let minimumY = Number.NEGATIVE_INFINITY;
        let maximumY = Number.POSITIVE_INFINITY;
        let minimumZ = Number.NEGATIVE_INFINITY;
        let maximumZ = Number.POSITIVE_INFINITY;
        let expectedCount = 1;
        let stillVisible = true;
        for (let portal = 0; portal < portalCount; portal += 1) {
            const x = portal + 1;
            const centerY = (random() * 2 - 1) * 0.7;
            const centerZ = (random() * 2 - 1) * 0.7;
            const halfY = 0.1 + random() * 0.9;
            const halfZ = 0.1 + random() * 0.9;
            const lowY = centerY - halfY, highY = centerY + halfY;
            const lowZ = centerZ - halfZ, highZ = centerZ + halfZ;
            portals.push({
                from: portal,
                to: portal + 1,
                open: true,
                vertices: [[x, lowY, lowZ], [x, highY, lowZ], [x, highY, highZ], [x, lowY, highZ]],
            });
            if (stillVisible) {
                minimumY = Math.max(minimumY, lowY / x);
                maximumY = Math.min(maximumY, highY / x);
                minimumZ = Math.max(minimumZ, lowZ / x);
                maximumZ = Math.min(maximumZ, highZ / x);
                stillVisible = minimumY <= maximumY + 1e-10 && minimumZ <= maximumZ + 1e-10;
                if (stillVisible)
                    expectedCount += 1;
            }
        }
        const graph = createPortalVisibilityGraph(portalCount + 1, portals);
        const workspace = createPortalVisibilityWorkspace(portalCount + 1, 16, 32, 16);
        const output = new Uint16Array(portalCount + 1);
        const count = buildPortalRoomVisibility(graph, 0, new Float64Array([0, 0, 0]), workspace, output);
        assert.equal(count, expectedCount);
        outcomeHash = Math.imul(outcomeHash ^ (count * 131 + workspace.counters[0]!), 0x01000193) >>> 0;
    }
    assert.equal(outcomeHash, 0x491e4c49);
});
test("AX-CUL-008 performs 10,000 warm traversals without typed-array construction", () => {
    const graph = createPortalVisibilityGraph(3, [
        { from: 0, to: 1, open: true, vertices: rectangle(1) },
        { from: 1, to: 2, open: true, vertices: rectangle(2) },
    ]);
    const workspace = createPortalVisibilityWorkspace(3, 4, 16, 16);
    const camera = new Float64Array([0, 0, 0]);
    const output = new Uint16Array(3);
    const originals = {
        Float64Array: globalThis.Float64Array,
        Uint32Array: globalThis.Uint32Array,
        Uint16Array: globalThis.Uint16Array,
        Uint8Array: globalThis.Uint8Array,
    };
    let constructions = 0;
    for (const key of Object.keys(originals) as Array<keyof typeof originals>) {
        Object.defineProperty(globalThis, key, {
            configurable: true,
            value: new Proxy(originals[key], {
                construct(target, argumentsList, newTarget) {
                    constructions += 1;
                    return Reflect.construct(target, argumentsList, newTarget);
                },
            }),
        });
    }
    try {
        for (let iteration = 0; iteration < 10000; iteration += 1) {
            camera[1] = (iteration % 41 - 20) * 0.01;
            assert.equal(buildPortalRoomVisibility(graph, 0, camera, workspace, output), 3);
        }
    }
    finally {
        for (const key of Object.keys(originals) as Array<keyof typeof originals>) {
            Object.defineProperty(globalThis, key, { configurable: true, value: originals[key] });
        }
    }
    assert.equal(constructions, 0);
});
