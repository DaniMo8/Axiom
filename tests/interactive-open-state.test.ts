import assert from "node:assert/strict";
import test from "node:test";
import { createComponentSchemaRegistry, destroyComponentSchemaRegistry } from "../src/world/component-schema-registry.ts";
import { materializeInteractiveOpenStates, setInteractiveOpenState } from "../src/world/interactive-open-state.ts";
import { createWorldSceneSession, destroyWorldSceneSession, readWorldSceneSessionDocument } from "../src/world/world-scene-session.ts";
test("AX-WLD-038/039 materialize and reversibly commit real door state", () => {
    const registry = createComponentSchemaRegistry(Object.freeze([Object.freeze({ kind: "interactive.open", version: 1, displayName: "Open",
            fields: Object.freeze([
                Object.freeze({ name: "open", type: "boolean" as const, required: true, defaultValue: false })
            ]) })])), entityId = crypto.randomUUID(),
            session = createWorldSceneSession(registry, Object.freeze({ sceneId: crypto.randomUUID(), revision: 0, entities: Object.freeze([
            Object.freeze({ id: entityId, name: "Door", parentId: null, siblingOrder: 0, enabled: true, visible: true, locked: false,
                components: Object.freeze([Object.freeze({ kind: "world.identity", version: 1, known: false,
                        payload: Object.freeze({ enabled: true }) }), Object.freeze({ kind: "template.metadata", version: 1, known: false,
                        payload: Object.freeze({ componentTypes: Object.freeze(["interactive.open"]) }) }),
                    Object.freeze({ kind: "world.transform", version: 1, known: false, payload: Object.freeze({ positionX: 0 }) })]) })
        ]) }), 4);
    materializeInteractiveOpenStates(session);
    const opened = setInteractiveOpenState(session, entityId, true);
    assert.equal(opened.priorOpen, false);
    assert.equal(opened.open, true);
    const live = readWorldSceneSessionDocument(session).entities[0]!.components.find(component => component.kind === "interactive.open")!;
    assert.equal((live.payload as Record<string, unknown>)["open"], true);
    const restored = setInteractiveOpenState(session, entityId, opened.priorOpen);
    assert.equal(restored.open, false);
    destroyWorldSceneSession(session);
    destroyComponentSchemaRegistry(registry);
});
