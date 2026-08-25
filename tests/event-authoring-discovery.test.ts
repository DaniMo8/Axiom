import assert from "node:assert/strict";
import test from "node:test";
import { compileEventEffectCatalog, destroyEventEffectCatalog } from "../src/gameplay/event-effect-catalog.ts";
import { queryEventConditionCapabilities, validateAndStageEventEffect } from "../src/gameplay/event-authoring-discovery.ts";
test("AX-EVT-043 returns structured accepted and rejected receipts", () => {
    const catalog = compileEventEffectCatalog(Object.freeze([Object.freeze({ typeId: "data.number", payloadKind: "number" as const })]));
    const accepted = validateAndStageEventEffect(catalog, "data.number", "a".repeat(32), null, 0, 0, 4);
    assert.equal(accepted.accepted, true);
    assert.equal(accepted.command?.payload, 4);
    const rejected = validateAndStageEventEffect(catalog, "data.number", "a".repeat(32), null, 0, 0, "bad");
    assert.deepEqual([rejected.code, rejected.field], ["invalid-payload", "payload"]);
    destroyEventEffectCatalog(catalog);
});
test("AX-EVT-044 exposes canonical condition field requirements", () => {
    const capabilities = queryEventConditionCapabilities();
    assert.deepEqual(capabilities.map(value => value.kind), ["area", "asset", "contact", "data", "input", "time"]);
    assert.equal(capabilities.find(value => value.kind === "time")!.valueRole, "seconds");
    assert.ok(Object.isFrozen(capabilities));
});
test("AX-EVT-043 validates typed VFX, AI, objective, checkpoint and cinematic payloads", () => {
    const definitions = Object.freeze([
        Object.freeze({ typeId: "ai.command", payloadKind: "ai-command" as const }),
        Object.freeze({ typeId: "checkpoint.capture", payloadKind: "checkpoint" as const }),
        Object.freeze({ typeId: "cinematic.play", payloadKind: "cinematic" as const }),
        Object.freeze({ typeId: "objective.set", payloadKind: "objective-state" as const }),
        Object.freeze({ typeId: "vfx.emit", payloadKind: "vfx" as const })
    ]), catalog = compileEventEffectCatalog(definitions), source = "a".repeat(32);
    const cases = [
        ["ai.command", Object.freeze({ command: "patrol.start", argument: null })],
        ["checkpoint.capture", Object.freeze({ slot: "checkpoint.auto" })],
        ["cinematic.play", Object.freeze({ sequenceId: "b".repeat(32) })],
        ["objective.set", Object.freeze({ objectiveId: "d".repeat(32), state: "succeeded" })],
        ["vfx.emit", Object.freeze({ cueId: "c".repeat(32), intensity: 0.75 })]
    ] as const;
    for (const [typeId, payload] of cases)
        assert.equal(validateAndStageEventEffect(catalog, typeId, source, null, 0, 0, payload).accepted, true);
    assert.equal(validateAndStageEventEffect(catalog,
    "vfx.emit", source, null, 0, 0, Object.freeze({ cueId: "c".repeat(32), intensity: 2 })).code, "invalid-payload");
    destroyEventEffectCatalog(catalog);
});
