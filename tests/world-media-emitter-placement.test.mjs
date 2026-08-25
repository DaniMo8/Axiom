import assert from "node:assert/strict";
import test from "node:test";
import { createWorldMediaEmitterPlacementDefinition } from "../src/world/world-media-emitter-placement.ts";
const scene = "019b86c7-4100-7000-8000-000000000001",
asset = "a".repeat(32), intent = "b".repeat(64), draft = Object.freeze({ name: "Emitter", count: 1, x: 1, y: 2, z: 3, stepX: 0, stepY: 0, stepZ: 0 });
function authority(documentValue = Object.freeze({ sceneId: scene, revision: 0, entities: Object.freeze([]) })) {
    const state = { documentValue,
        undo: [], redo: [] }, session = Object.freeze({ format: "FAKESCENE1" }), read = Object.freeze(owner => {
        if (owner !== session)
            throw new TypeError("foreign session");
        return state.documentValue;
    }), create = Object.freeze((owner, revision, entities) => {
        if (owner !== session || revision !== state.documentValue.revision)
            throw new RangeError("stale");
        const ids = new Set(state.documentValue.entities
            .map(value => value.id));
        if (entities.some(value => ids.has(value.id)))
            throw new RangeError("duplicate");
        state.undo.push(state.documentValue);
        state.redo.length = 0;
        state.documentValue = Object.freeze({ sceneId: state.documentValue.sceneId, revision: revision + 1,
            entities: Object.freeze([...state.documentValue.entities, ...entities]) });
    }), restore = (from, to) => {
        const prior = from.pop();
        if (prior === undefined)
            return false;
        to.push(state.documentValue);
        state.documentValue = Object.freeze({ ...prior,
            revision: state.documentValue.revision + 1 });
        return true;
    };
    return { session, read, create, state, undo: () => restore(state.undo, state.redo), redo: () => restore(state.redo, state.undo) };
}
function fixture(input) {
    const store = authority(input), definition = createWorldMediaEmitterPlacementDefinition(store.read, store.create);
    let next = 2;
    const command = definition.bind(store.session, Object.freeze(() => `019b86c7-4100-7000-8000-${String(next++).padStart(12, "0")}`));
    return { ...store, definition, command };
}
const payload = (entity, kind) => entity.components.find(value => value.kind === kind)?.payload;
test("factory owns exact schemas and rejects mutable adapters", () => {
    const value = fixture();
    assert.ok(Object.isFrozen(value.definition.schemas));
    assert.deepEqual(value.definition.schemas.map(item => item.kind), ["world.placement-intent", "audio.source", "vfx.emitter"]);
    assert.throws(() => createWorldMediaEmitterPlacementDefinition(() => null, value.create), /frozen/u);
});
test("audio batch is atomic and yields one durable receipt", () => {
    const value = fixture();
    value.command.place(intent, asset, "audio", draft, scene, 0);
    assert.equal(value.read(value.session).revision, 1);
    assert.equal(payload(value.read(value.session).entities[0], "audio.source").spatialMode, "hrtf");
    assert.equal(value.command.lookup(intent).receipt.entityCount, 1);
});
test("VFX batch is cosmetic, ordered, and one revision", () => {
    const value = fixture();
    value.command.place(intent, asset, "vfx", Object.freeze({ ...draft, count: 3, stepX: 2 }), scene, 0);
    const documentValue = value.read(value.session);
    assert.deepEqual(documentValue.entities.map(item => payload(item, "world.transform").positionX), [1, 3, 5]);
    assert.equal(documentValue.entities.some(item => item.components.some(component => /physics|gameplay/u.test(component.kind))), false);
});
test("invalid and stale input allocates nothing and publishes nothing", () => {
    const store = authority(), definition = createWorldMediaEmitterPlacementDefinition(store.read, store.create);
    let ids = 0;
    const command = definition.bind(store.session, Object.freeze(() => { ids++; return "bad"; }));
    assert.throws(() => command.place(intent, asset, "audio", draft, scene, 1), /Scene changed/u);
    assert.throws(() => command.place(intent, asset, "audio", Object.freeze({ ...draft, x: Infinity }), scene, 0), /draft/u);
    assert.equal(ids, 0);
    assert.equal(store.read(store.session).revision, 0);
    assert.throws(() => command.place(intent, asset, "audio", draft, scene, 0), /identity/u);
    assert.equal(store.read(store.session).revision, 0);
});
test("lookup distinguishes absent, complete, and incomplete durable authority", () => {
    const value = fixture();
    assert.equal(value.command.lookup(intent).status, "no-outcome");
    value.command.place(intent, asset, "audio", Object.freeze({ ...draft, count: 2 }), scene, 0);
    assert.equal(value.command.lookup(intent).status, "outcome");
    const partial = Object.freeze({ ...value.read(value.session),
        entities: Object.freeze([value.read(value.session).entities[0]]) }), recovered = fixture(partial);
    assert.equal(recovered.command.lookup(intent).status, "unknown");
});
test("duplicate intent cannot publish twice", () => {
    const value = fixture();
    value.command.place(intent, asset, "audio", draft, scene, 0);
    assert.throws(() => value.command.place(intent, asset, "audio", draft, scene, 1), /already exists/u);
    assert.equal(value.read(value.session).entities.length, 1);
});
test("fake atomic undo and redo preserve durable intent shape", () => {
    const value = fixture();
    value.command.place(intent, asset, "vfx", Object.freeze({ ...draft, count: 2 }), scene, 0);
    assert.equal(value.undo(), true);
    assert.equal(value.command.lookup(intent).status, "no-outcome");
    assert.equal(value.redo(), true);
    assert.equal(value.command.lookup(intent).receipt.entityCount, 2);
    assert.equal(value.read(value.session).revision, 3);
});
test("JSON round-trip preserves structural Scene boundary", () => {
    const value = fixture();
    value.command.place(intent, asset, "audio", draft, scene, 0);
    const roundTrip = JSON.parse(JSON.stringify(value.read(value.session)));
    assert.deepEqual(roundTrip, value.read(value.session));
    assert.deepEqual(roundTrip.entities[0].components.map(item => item.kind).sort(), ["audio.source", "world.identity", "world.placement-intent",
        "world.transform"]);
});
test("4096 VFX entities remain one bounded publication", () => {
    const value = fixture();
    value.command.place(intent, asset, "vfx", Object.freeze({ ...draft, count: 4096, stepX: .01 }), scene, 0);
    assert.equal(value.command.lookup(intent).receipt.entityCount, 4096);
    assert.equal(value.read(value.session).revision, 1);
});
test("thrown atomic publication leaves no outcome and permits caller-controlled retry", () => {
    const base = authority(), fail = { once: true }, create = Object.freeze((session, revision, entities) => {
        if (fail.once) {
            fail.once = false;
            throw new Error("before publication");
        }
        base.create(session, revision, entities);
    }), definition = createWorldMediaEmitterPlacementDefinition(base.read, create);
    let next = 2;
    const command = definition.bind(base.session, Object.freeze(() => `019b86c7-4100-7000-8000-${String(next++).padStart(12, "0")}`));
    assert.throws(() => command.place(intent, asset, "audio", draft, scene, 0), /before publication/u);
    assert.equal(command.lookup(intent).status, "no-outcome");
    command.place(intent, asset, "audio", draft, scene, 0);
    assert.equal(command.lookup(intent).status, "outcome");
});
