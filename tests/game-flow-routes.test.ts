import assert from "node:assert/strict";
import test from "node:test";
import { assessGameFlowRouteCompleteness, createGameFlowRouteCatalog, destroyGameFlowRouteCatalog,
readGameFlowRouteCatalogSnapshot, resolveGameFlowRoute, type GameFlowRouteDefinition } from "../src/scene-flow/game-flow-routes.ts";
const id = (value: number) => value.toString(16).padStart(32, "0"), scene = "01890f3e-7b2c-7cc8-98c4-dc0c0c07398f";
const route = (value: number, kind: "scene" | "ending" = "ending"): Readonly<GameFlowRouteDefinition> => Object.freeze({ intentId: id(value), kind,
    title: `Route ${value}`, message: `Message ${value}`, targetSceneId: kind === "scene" ? scene : null, flags: Object.freeze([
        Object.freeze({ id: `flag.${value}`, value: value % 2 === 0 })
    ]), allowDismiss: kind === "ending" });
test("AX-FLW-014–017 resolve canonical independent authored routes", () => {
    const input
    = Object.freeze([route(2, "scene"), route(1)]), catalog = createGameFlowRouteCatalog(input), snapshot = readGameFlowRouteCatalogSnapshot(catalog);
    assert.deepEqual(snapshot.definitions.map(value => value.intentId), [id(1), id(2)]);
    const resolved = resolveGameFlowRoute(catalog, Object.freeze({ kind: "ending", id: id(1), value: 0 }));
    assert.equal(resolved!.title, "Route 1");
    assert.ok(Object.isFrozen(resolved!.flags));
    assert.equal(resolveGameFlowRoute(catalog, Object.freeze({ kind: "event", id: id(9), value: 0 })), null);
    destroyGameFlowRouteCatalog(catalog);
    destroyGameFlowRouteCatalog(catalog);
    assert.equal(catalog.closed, true);
});
test("AX-FLW-014/015 reject duplicates, controls, bad targets, and kind mismatch", () => {
    assert.throws(() => createGameFlowRouteCatalog(Object.freeze([route(1), route(1)])), /duplicate/u);
    assert.throws(() => createGameFlowRouteCatalog(Object.freeze([Object.freeze({ ...route(1),
            title: "bad\ntext" })])), /title/u);
    assert.throws(() => createGameFlowRouteCatalog(Object.freeze([Object.freeze({ ...route(1, "scene"),
            targetSceneId: null })])), /policy/u);
    const catalog = createGameFlowRouteCatalog(Object.freeze([route(1)]));
    assert.throws(() => resolveGameFlowRoute(catalog, Object.freeze({ kind: "scene", id: id(1), value: 0 })), /kind/u);
    destroyGameFlowRouteCatalog(catalog);
    assert.throws(() => destroyGameFlowRouteCatalog(Object.freeze({}) as never), TypeError);
});
test("AX-FLW-014 handles the maximum order-invariant catalog", () => {
    const values = Object.freeze(Array.from({ length:
    4096 }, (_, index) => route(4096 - index))), catalog = createGameFlowRouteCatalog(values), snapshot = readGameFlowRouteCatalogSnapshot(catalog);
    assert.equal(snapshot.count, 4096);
    for (let index = 1; index < snapshot.definitions.length; index += 1)
        assert.ok(snapshot.definitions[index - 1]!.intentId < snapshot.definitions[index]!.intentId);
    assert.ok(snapshot.byteLength > 0);
    destroyGameFlowRouteCatalog(catalog);
});
test("AX-FLW-019 proves complete scene/ending routes and reports exact omissions", () => {
    const catalog = createGameFlowRouteCatalog(Object.freeze([route(1), route(2, "scene")])), intents = Object.freeze([
        Object.freeze({ kind: "ending" as const, id: id(1), value: 0 }), Object.freeze({ kind: "scene" as const, id: id(2), value: 0 })
    ]);
    assert.deepEqual(assessGameFlowRouteCompleteness(catalog, intents, Object.freeze([scene]), true, true), {
        complete: true, missingIntentIds: [], missingSceneIds: [], hasEnding: true, hasSceneTransition: true
    });
    const missing = assessGameFlowRouteCompleteness(catalog, Object.freeze([...intents,
        Object.freeze({ kind: "ending" as const, id: id(9), value: 0 })]), Object.freeze([]), true, true);
    assert.deepEqual(missing.missingIntentIds, [id(9)]);
    assert.deepEqual(missing.missingSceneIds, [scene]);
    assert.equal(missing.complete, false);
    destroyGameFlowRouteCatalog(catalog);
});
