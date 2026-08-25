import assert from "node:assert/strict";
import test from "node:test";
import { compileEventEffectCatalog, destroyEventEffectCatalog, partitionEventEffects, stageEventEffect } from "../src/gameplay/event-effect-catalog.ts";
const node = "10000000000000000000000000000000", entity = "019b86c7-4100-7000-8000-000000000001";
test("AX-EVT-005–008 stage and partition generic effect lanes", () => {
    const catalog = compileEventEffectCatalog(Object.freeze([
        Object.freeze({ typeId: "data.health", payloadKind: "number" as const }),
        Object.freeze({ typeId: "entity.state", payloadKind: "entity-state" as const }),
        Object.freeze({ typeId: "event.chain", payloadKind: "event" as const }),
        Object.freeze({ typeId: "scene.route", payloadKind: "scene-route" as const })
    ]));
    const first = stageEventEffect(catalog, "data.health", node, entity, 4, 0, 50), state = Object.freeze({ enabled: true, visible: false, locked: false });
    const second = stageEventEffect(catalog, "entity.state", node, entity, 4, 1, state);
    const lanes = partitionEventEffects(catalog, Object.freeze([first, second]));
    assert.equal(lanes.data.length, 1);
    assert.equal(lanes.entity.length, 1);
    assert.notEqual(lanes.entity[0]!.payload, state);
    destroyEventEffectCatalog(catalog);
    destroyEventEffectCatalog(catalog);
    assert.equal(catalog.closed, true);
});
test("AX-EVT-006 rejects payload and identity mismatches", () => {
    const catalog = compileEventEffectCatalog(Object.freeze([
        Object.freeze({ typeId: "data.health", payloadKind: "number" as const })
    ]));
    assert.throws(() => stageEventEffect(catalog, "data.health", node, entity, 0, 0, Number.NaN), RangeError);
    assert.throws(() => stageEventEffect(catalog, "unknown.effect", node, entity, 0, 0, 1), RangeError);
    destroyEventEffectCatalog(catalog);
});
