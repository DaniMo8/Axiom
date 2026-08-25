import assert from "node:assert/strict";
import test from "node:test";
import { initializeComponentAssemblyUi,
destroyComponentAssemblyUi, requestComponentAssemblyAdd, requestComponentAssemblyRemove } from "../src/app/component-assembly-ui.ts";
import { createComponentSchemaRegistry, destroyComponentSchemaRegistry } from "../src/world/component-schema-registry.ts";
import { createWorldSceneSession, destroyWorldSceneSession, readWorldSceneSessionDocument } from "../src/world/world-scene-session.ts";
import { validateWorldSceneDocument } from "../src/world/world-scene-document.ts";
class Input {
    value = "";
    valueAsNumber = 1;
}
class Button extends EventTarget {
    click() { this.dispatchEvent(new Event("click")); }
}
class Output {
    textContent = "";
}
const entityId = "00000001-0000-4000-8000-000000000000";
test("AX-APP-236/237 add schema defaults and remove through World authority", () => {
    const field = (name: string, type: "boolean" | "number" | "string",
    defaultValue: unknown) => Object.freeze({ name, type, required: true, defaultValue }), registry = createComponentSchemaRegistry(Object.freeze([
        Object.freeze({ kind: "world.identity", version: 1, displayName: "Identity", fields: Object.freeze([field("enabled", "boolean", true)]) }),
        Object.freeze({ kind: "world.transform", version: 1, displayName: "Transform", fields: Object.freeze([
                ...["positionX", "positionY", "positionZ", "rotationX", "rotationY", "rotationZ"].map(name => field(name, "number", 0)),
                ...["scaleX", "scaleY", "scaleZ"].map(name => field(name, "number", 1))
            ]) }),
        Object.freeze({ kind: "game.health", version: 1, displayName: "Health", fields: Object.freeze([field("maximum", "number", 100)]) })
    ])), documentValue = validateWorldSceneDocument(registry, Object.freeze({ sceneId: entityId, revision: 0, entities: Object.freeze([
            Object.freeze({ id: entityId, name: "Unit", parentId: null, siblingOrder: 0, enabled: true, visible: true, locked: false,
                components: Object.freeze([Object.freeze({ kind: "world.identity", version: 1, payload: Object.freeze({ enabled: true }) }),
                    Object.freeze({ kind: "world.transform", version: 1, payload: Object.freeze({ positionX: 0, positionY: 0, positionZ: 0,
                            rotationX: 0, rotationY: 0, rotationZ: 0, scaleX: 1, scaleY: 1, scaleZ: 1 }) })]) })
        ]) })), session = createWorldSceneSession(registry, documentValue, 8), entity = new Input(), kind = new Input(), version = new Input(),
        add = new Button(), remove = new Button(), status = new Output(), controls = new Map<string, unknown>([["component-entity-id", entity],
        ["component-kind", kind], ["component-version", version], ["component-add", add], ["component-remove", remove],
        ["component-assembly-status", status]]), prior = [globalThis.HTMLInputElement, globalThis.HTMLButtonElement, globalThis.HTMLOutputElement];
    Object.assign(globalThis, { HTMLInputElement: Input, HTMLButtonElement: Button, HTMLOutputElement: Output });
    try {
        entity.value = entityId;
        kind.value = "game.health";
        const ui = initializeComponentAssemblyUi({ getElementById: (id: string) => controls.get(id) ?? null } as unknown as Document, registry, session);
        add.click();
        assert.deepEqual(readWorldSceneSessionDocument(session).entities[0]!.components[0]!.payload, { maximum: 100 });
        remove.click();
        assert.equal(readWorldSceneSessionDocument(session).entities[0]!.components.some(value => value.kind === "game.health"), false);
        const added = requestComponentAssemblyAdd(ui, entityId, "game.health", 1);
        assert.deepEqual([added.operation, added.entityId, added.kind, added.revision], ["add", entityId, "game.health", 3]);
        const removed = requestComponentAssemblyRemove(ui, entityId, "game.health");
        assert.deepEqual([removed.operation, removed.kind, removed.version, removed.revision], ["remove", "game.health", null, 4]);
        destroyComponentAssemblyUi(ui);
        destroyComponentAssemblyUi(ui);
    }
    finally {
        Object.assign(globalThis, { HTMLInputElement: prior[0], HTMLButtonElement: prior[1], HTMLOutputElement: prior[2] });
        destroyWorldSceneSession(session);
        destroyComponentSchemaRegistry(registry);
    }
});
