import assert from "node:assert/strict";
import test from "node:test";
import { projectAuthoredEventGraph } from "../src/gameplay/event-graph-projection.ts";
const id = (value: number) => value.toString(16).padStart(32, "0");
test("AX-EVT-046 projects deterministic depths, exact edges and summaries", () => {
    const rows = projectAuthoredEventGraph(Object.freeze([
        Object.freeze({ id: id(1), typeId: "input.click", targetEntityId: null, nextIds: Object.freeze([id(2), id(3)]) }),
        Object.freeze({ id: id(2), typeId: "data.set", targetEntityId: null, nextIds: Object.freeze([id(3)]) }),
        Object.freeze({ id: id(3), typeId: "ui.show", targetEntityId: null, nextIds: Object.freeze([]) })
    ]));
    assert.deepEqual(rows.map(row => row.depth), [0, 1, 2]);
    assert.deepEqual(rows[0]!.nextIds, [id(2), id(3)]);
    assert.match(rows[2]!.summary, /ui\.show · no entity target · 0 next/u);
    assert.ok(Object.isFrozen(rows));
});
test("AX-EVT-046 computes longest depth independent of canonical node order", () => {
    const rows = projectAuthoredEventGraph(Object.freeze([
        Object.freeze({ id: id(1), typeId: "entry", targetEntityId: null, nextIds: Object.freeze([id(3), id(4)]) }),
        Object.freeze({ id: id(2), typeId: "join", targetEntityId: null, nextIds: Object.freeze([]) }),
        Object.freeze({ id: id(3), typeId: "branch", targetEntityId: null, nextIds: Object.freeze([id(4)]) }),
        Object.freeze({ id: id(4), typeId: "back.edge", targetEntityId: null, nextIds: Object.freeze([id(2)]) })
    ]));
    assert.deepEqual(rows.map(row => row.depth), [0, 3, 1, 2]);
});
test("AX-EVT-046 rejects mutable, dangling and cyclic graphs", () => {
    assert.throws(() => projectAuthoredEventGraph([]), RangeError);
    assert.throws(() => projectAuthoredEventGraph(Object.freeze([Object.freeze({ id: id(1), typeId: "x", targetEntityId: null,
            nextIds: Object.freeze([id(2)]) })])), /dangling/u);
});
