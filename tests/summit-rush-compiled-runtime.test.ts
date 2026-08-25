import assert from "node:assert/strict";
import test from "node:test";
import { bindCompiledSummitRushRuntime, evaluateSummitRushRuntimeFeedback,
    SUMMIT_RUSH_PROJECT_ID } from "../src/app/summit-rush-compiled-runtime.ts";
import { createSummitRushState, sampleSummitTerrain } from "../src/gameplay/summit-rush.ts";
const id = (kind: "game-document" | "scene" | "asset" | "data-schema", value: string) => Object.freeze({ kind, value });
const document = (kind: string, stable: ReturnType<typeof id>) => Object.freeze({ id: stable, name: kind, kind,
    payload: Object.freeze({}), payloadHash: "a".repeat(64) });
const ir = Object.freeze({ format: "AXGAMEIR1" as const, projectId: SUMMIT_RUSH_PROJECT_ID, projectRevision: 1,
    entryGameKey: "game-document:g", startSceneKey: "scene:s", closureHash: "b".repeat(64), capabilities: Object.freeze([]),
    documents: Object.freeze([document("game", id("game-document", "g")), document("scene", id("scene", "s")),
        document("model", id("asset", "a")), document("schema", id("data-schema", "d"))]), digest: "c".repeat(64) });
test("AX-APP-573 binds the exact compiled four-domain Summit runtime", () => {
    const binding = bindCompiledSummitRushRuntime(ir); assert.equal(binding.format, "AXSUMMITRUNTIME1"); assert.ok(Object.isFrozen(binding));
});
test("AX-APP-573 rejects another project and incomplete closure", () => {
    assert.throws(() => bindCompiledSummitRushRuntime(Object.freeze({ ...ir, projectId: "other" })), /authority/u);
    assert.throws(() => bindCompiledSummitRushRuntime(Object.freeze({ ...ir, documents: Object.freeze(ir.documents.slice(0, 3)) })), /incomplete/u);
});
test("AX-APP-583 combines course contact, typed finish trigger and visible audio denial", () => {
    const initial = createSummitRushState(), prior = Object.freeze({ ...initial, phase: "racing" as const, z: -209 }), current
        = Object.freeze({ ...prior, phase: "finished" as const, z: -210, height: sampleSummitTerrain(0, -210) });
    const feedback = evaluateSummitRushRuntimeFeedback(prior, current, false);
    assert.equal(feedback.colliderContact, true);
    assert.equal(feedback.typedTrigger, "summit.finish.entered");
    assert.equal(feedback.audio, "denied-caption");
    assert.equal(feedback.caption, "Finish sound unavailable");
});
