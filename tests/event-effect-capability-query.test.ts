import assert from "node:assert/strict";
import test from "node:test";
import { compileEventEffectCatalog, destroyEventEffectCatalog, queryEventEffectCapabilities } from "../src/gameplay/event-effect-catalog.ts";
test("AX-EVT-042 returns canonical machine-readable effect capabilities", () => {
    const catalog = compileEventEffectCatalog(Object.freeze([
        Object.freeze({ typeId: "data.number", payloadKind: "number" as const }),
        Object.freeze({ typeId: "entity.state", payloadKind: "entity-state" as const }),
        Object.freeze({ typeId: "scene.route", payloadKind: "scene-route" as const })
    ]));
    const entity = queryEventEffectCapabilities(catalog, Object.freeze({ prefix: "entity.", payloadKind: null, maximum: 8 }));
    assert.deepEqual(entity, [Object.freeze({ typeId: "entity.state", payloadKind: "entity-state",
            lane: "entity", requiresTarget: true })]);
    const routes = queryEventEffectCapabilities(catalog, Object.freeze({ prefix: "", payloadKind: "scene-route", maximum: 8 }));
    assert.equal(routes[0]!.typeId, "scene.route");
    destroyEventEffectCatalog(catalog);
    assert.throws(() => queryEventEffectCapabilities(catalog, Object.freeze({ prefix: "", payloadKind: null, maximum: 8 })), /unavailable/u);
});
test("AX-EVT-042 rejects mutable, uppercase and unbounded queries", () => {
    const catalog = compileEventEffectCatalog(Object.freeze([
        Object.freeze({ typeId: "data.number", payloadKind: "number" as const })
    ]));
    assert.throws(() => queryEventEffectCapabilities(catalog, { prefix: "", payloadKind: null, maximum: 8 }), /query/u);
    assert.throws(() => queryEventEffectCapabilities(catalog, Object.freeze({ prefix: "Data", payloadKind: null, maximum: 8 })), /query/u);
    destroyEventEffectCatalog(catalog);
});
