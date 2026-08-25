import assert from "node:assert/strict";
import test from "node:test";
import { activateMultiSceneRuntime } from "../src/app/multi-scene-runtime-activation.ts";
const sceneId = "01890f31-7b2c-7cc8-98c4-dc0c0c07398f";
test("AX-APP-205 prepares both candidates before ordered publication", async () => {
    const events: string[] = [];
    const receipt = await activateMultiSceneRuntime(sceneId, Object.freeze({ prepareWorld: async () => { events.push("prepare-world"); return 1; },
        prepareRenderer: async () => { events.push("prepare-renderer"); return 2; }, publishWorld: () => { events.push("world"); },
        publishRenderer: () => { events.push("renderer"); }, rollbackWorld: () => { events.push("rollback"); } }));
    assert.deepEqual(events, ["prepare-world", "prepare-renderer", "world", "renderer"]);
    assert.deepEqual(receipt, { sceneId, worldPublished: true, rendererPublished: true, residencyPublished: false });
});
test("AX-APP-205 rolls World back when renderer publication fails", async () => {
    const events: string[] = [];
    await assert.rejects(activateMultiSceneRuntime(sceneId, Object.freeze({ prepareWorld: async () => 1, prepareRenderer: async () => 2,
        publishWorld: () => { events.push("world"); }, publishRenderer: () => { throw new Error("GPU"); },
        rollbackWorld: () => { events.push("rollback"); } })), /GPU/u);
    assert.deepEqual(events, ["world", "rollback"]);
});
test("AX-APP-205 rolls residency back after failed renderer activation", async () => {
    const events: string[] = [];
    await assert.rejects(activateMultiSceneRuntime(sceneId, Object.freeze({ prepareResidency: async () => "plan",
        publishResidency: async () => { events.push("residency"); }, rollbackResidency: async () => { events.push("residency-rollback"); },
        prepareWorld: async () => 1, prepareRenderer: async () => 2, publishWorld: () => { events.push("world"); },
        publishRenderer: () => { throw new Error("GPU"); }, rollbackWorld: () => { events.push("world-rollback"); } })), /GPU/u);
    assert.deepEqual(events, ["residency", "world", "world-rollback", "residency-rollback"]);
});
