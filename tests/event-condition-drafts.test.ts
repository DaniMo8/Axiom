import assert from "node:assert/strict";
import test from "node:test";
import { compileEventConditionDrafts } from "../src/gameplay/event-condition-drafts.ts";
test("AX-EVT-040 lowers area, asset and time drafts to primitive runtime lanes", () => {
    const output = compileEventConditionDrafts(Object.freeze([
        Object.freeze({ kind: "area" as const, stableId: "a".repeat(32) }),
        Object.freeze({ kind: "asset" as const, stableId: "b".repeat(32) }),
        Object.freeze({ kind: "time" as const, clock: "scene" as const, operator: "gte" as const, seconds: 3.5 })
    ]));
    assert.deepEqual(output.map(value => value.kind), ["contact", "contact", "data"]);
    assert.equal(output[0]!.key, `area.${"a".repeat(32)}`);
    assert.equal(output[2]!.key, "time.scene.seconds");
});
test("AX-EVT-040 rejects malformed spatial IDs and time ranges", () => {
    assert.throws(() => compileEventConditionDrafts(Object.freeze([
        Object.freeze({ kind: "area" as const, stableId: "bad" })
    ])), /identity/u);
    assert.throws(() => compileEventConditionDrafts(Object.freeze([
        Object.freeze({ kind: "time" as const, clock: "game" as const, operator: "gte" as const, seconds: Infinity })
    ])), /Time/u);
});
