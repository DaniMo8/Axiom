import assert from "node:assert/strict";
import test from "node:test";
import { prepareDataEffectLane } from "../src/gameplay/data-effect-lane-adapter.ts";
const id = (value: string) => value.repeat(32);
test("AX-EVT-022 prepares prior Data and rolls committed writes back", () => {
    const values = new Map([[`${id("a")}:${id("b")}`, 2]]), authority = Object.freeze({ read: (owner: string, definition: string) => values.get(`${owner}:${definition}`)!,
        write: (owner: string, definition: string, value: boolean | number | string) => { values.set(`${owner}:${definition}`, value as number); } }), candidate = prepareDataEffectLane(authority, Object.freeze([Object.freeze({ lane: "data" as const, typeId: "data.set",
            payload: Object.freeze({ ownerId: id("a"), definitionId: id("b"), value: 9 }) })]));
    candidate.commit();
    assert.equal(values.values().next().value, 9);
    candidate.rollback();
    assert.equal(values.values().next().value, 2);
});
