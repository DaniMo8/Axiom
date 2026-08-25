import assert from "node:assert/strict";
import test from "node:test";
import { executeEffectTransaction, type EffectLane, type EffectLanePreparer } from "../src/gameplay/effect-transaction-coordinator.ts";
const command = (lane: EffectLane) => Object.freeze({ lane, typeId: `${lane}.apply`, payload: null });
test("AX-EVT-016 prepares every lane before ordered commit", () => {
    const trace: string[] = [], prepare = (lane: string): EffectLanePreparer => Object.freeze(commands => {
        trace.push(`prepare:${lane}:${commands.length}`);
        return Object.freeze({ commit: () => trace.push(`commit:${lane}`),
            rollback: () => trace.push(`rollback:${lane}`) });
    }), preparers = Object.freeze({ data: prepare("data"), spawn: prepare("spawn"),
        scene: prepare("scene"), ui: prepare("ui"), event: prepare("event") });
    assert.deepEqual(executeEffectTransaction(Object.freeze([command("scene"), command("data")]), preparers), { commandCount: 2, laneCount: 2 });
    assert.deepEqual(trace, ["prepare:data:1", "prepare:scene:1", "commit:data", "commit:scene"]);
});
test("AX-EVT-016 rolls committed lanes back in reverse on commit failure", () => {
    const trace: string[] = [], preparers = Object.freeze({
        data: Object.freeze(() => Object.freeze({ commit: () => trace.push("data"), rollback: () => trace.push("undo:data") })),
        spawn: Object.freeze(() => Object.freeze({ commit: () => { throw new Error("fail"); }, rollback: () => trace.push("undo:spawn") })),
        scene: Object.freeze(() => Object.freeze({ commit: () => undefined, rollback: () => undefined })),
        ui: Object.freeze(() => Object.freeze({ commit: () => undefined, rollback: () => undefined })),
        event: Object.freeze(() => Object.freeze({ commit: () => undefined, rollback: () => undefined }))
    });
    assert.throws(() => executeEffectTransaction(Object.freeze([command("data"), command("spawn")]), preparers), /fail/u);
    assert.deepEqual(trace, ["data", "undo:data"]);
});
