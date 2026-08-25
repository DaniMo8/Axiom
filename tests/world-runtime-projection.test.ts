import assert from "node:assert/strict";
import test from "node:test";
import { createComponentSchemaRegistry, destroyComponentSchemaRegistry } from "../src/world/component-schema-registry.ts";
import { compileWorldRuntimeProjection, destroyWorldRuntimeProjection } from "../src/world/world-runtime-projection.ts";
import { validateWorldSceneDocument } from "../src/world/world-scene-document.ts";
test("AX-WLD-025/026 compile stable dense runtime and preserve unknown problems", () => {
    const registry = createComponentSchemaRegistry(Object.freeze([
        Object.freeze({ kind: "world.identity", version: 1, displayName: "Identity", fields: Object.freeze([
                Object.freeze({ name: "enabled", type: "boolean" as const, required: true, defaultValue: true })
            ]) }),
        Object.freeze({ kind: "world.transform", version: 1, displayName: "Transform", fields: Object.freeze([
                ...["positionX", "positionY", "positionZ"].map(name => Object.freeze({ name, type: "number" as const,
                    required: true, defaultValue: 0 }))
            ]) })
    ]));
    const documentValue = validateWorldSceneDocument(registry, Object.freeze({ sceneId: "019b86c7-4100-7000-8000-000000000001", revision: 7,
        entities: Object.freeze([Object.freeze({ id: "019b86c7-4100-7000-8000-000000000002", name: "Player", parentId: null,
                siblingOrder: 0, enabled: true, visible: true, locked: false, components: Object.freeze([
                    Object.freeze({ kind: "world.identity", version: 1, payload: Object.freeze({ enabled: true }) }),
                    Object.freeze({ kind: "world.transform", version: 1,
                        payload: Object.freeze({ positionX: 1, positionY: 2, positionZ: 3 }) }),
                    Object.freeze({ kind: "vendor.future", version: 1, payload: Object.freeze({ value: 4 }) })
                ]) })]) }));
    const projection = compileWorldRuntimeProjection(documentValue);
    assert.equal(projection.world?.entityCount, 1);
    assert.deepEqual(projection.componentKinds, ["world.identity", "world.transform"]);
    assert.equal(projection.problems[0]!.componentKind, "vendor.future");
    destroyWorldRuntimeProjection(projection);
    destroyWorldRuntimeProjection(projection);
    assert.equal(projection.closed, true);
    destroyComponentSchemaRegistry(registry);
});
