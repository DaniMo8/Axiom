import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { previewSceneNodeLocalMatrix, type SceneEngine } from "../src/app/scene-engine.ts";
import { createComponentSchemaRegistry, destroyComponentSchemaRegistry } from "../src/world/component-schema-registry.ts";
import { validateWorldSceneDocument } from "../src/world/world-scene-document.ts";
import { commitWorldSelectionTransformAxisDelta,
createWorldSceneSession, destroyWorldSceneSession, readWorldSceneSessionDocument, undoWorldSceneSession } from "../src/world/world-scene-session.ts";
const sceneId = "019b86c7-4100-7000-8000-000000000011", entityId = "019b86c7-4100-7000-8000-000000000012";
test("rotation and scale preview matrices publish without mutating source assets", () => {
    const source = new Float32Array(16), local = new Float32Array(16), candidate = new Float32Array(16);
    source[0] = source[5] = source[10] = source[15] = 1;
    local.set(source);
    candidate.set(source);
    candidate[0] = 2;
    const engine = { destroyed: false, contextLost: false, poseGeneration: 2, asset: { nodes: [{ localMatrix: source }] },
        graph: { localMatrices: local } } as unknown as SceneEngine;
    const receipt = previewSceneNodeLocalMatrix(engine, 0, candidate);
    assert.equal(receipt.poseGeneration, 3);
    assert.equal(local[0], 2);
    assert.equal(source[0], 1);
    assert.ok(Object.isFrozen(receipt));
    assert.throws(() => previewSceneNodeLocalMatrix(engine, 0, new Float32Array(16)), RangeError);
    assert.equal(local[0], 2);
});
test("multi-entity rotate/scale drag commits exactly one undo transaction", () => {
    const numberField = (name: string, value: number, minimum: number, maximum: number) => Object.freeze({ name,
        type: "number" as const, required: true, defaultValue: value, minimum, maximum });
    const registry = createComponentSchemaRegistry(Object.freeze([
        Object.freeze({ kind: "world.identity", version: 1, displayName: "Identity", fields: Object.freeze([
                Object.freeze({ name: "enabled", type: "boolean" as const, required: true, defaultValue: true })
            ]) }),
        Object.freeze({ kind: "world.transform", version: 1, displayName: "Transform", fields: Object.freeze([
                numberField("rotationX", 0, -360, 360), numberField("scaleY", 1, .000001, 100000)
            ]) })
    ]));
    const entity = (id: string, order: number, rotationX: number, scaleY: number) => Object.freeze({ id, name: id, parentId: null,
        siblingOrder: order, enabled: true, visible: true, locked: false, components: Object.freeze([
            Object.freeze({ kind: "world.identity", version: 1, payload: Object.freeze({ enabled: true }) }),
            Object.freeze({ kind: "world.transform", version: 1, payload: Object.freeze({ rotationX, scaleY }) })
        ]) });
    const secondId = entityId.replace(/2$/u, "3"), documentValue = validateWorldSceneDocument(registry, Object.freeze({ sceneId, revision: 0,
        entities: Object.freeze([entity(entityId, 0, 10, 2), entity(secondId,
        1, -5, 4)]) })), session = createWorldSceneSession(registry, documentValue, 8), selection = Object.freeze([entityId, secondId]);
    commitWorldSelectionTransformAxisDelta(session, 0, selection, "rotate", 0, 15);
    assert.equal(session.undoCount, 1);
    assert.deepEqual(readWorldSceneSessionDocument(session)
        .entities.map(value => (value.components[1]!.payload as Record<string, number>)["rotationX"]), [25, 10]);
    assert.equal(undoWorldSceneSession(session), true);
    assert.deepEqual(readWorldSceneSessionDocument(session)
        .entities.map(value => (value.components[1]!.payload as Record<string, number>)["rotationX"]), [10, -5]);
    destroyWorldSceneSession(session);
    destroyComponentSchemaRegistry(registry);
});
test("viewport controls expose real shared translate/rotate/scale drag paths", async () => {
    const [html, gizmo, main, todo] = await Promise.all([readFile("index.html", "utf8"),
        readFile("src/app/viewport-transform-gizmo.ts", "utf8"), readFile("src/app/main.ts", "utf8"), readFile("TODO.md", "utf8")]);
    for (const mode of ["translate", "rotate", "scale"])
        assert.match(html, new RegExp(`value="${mode}"`, "u"));
    assert.match(gizmo, /previewSceneNodeLocalMatrix/u);
    assert.match(gizmo, /state\.startMatrix/u);
    assert.match(gizmo, /requestViewportTransformCommit\(facade/u);
    assert.match(gizmo, /export function requestViewportTransformCommit/u);
    assert.match(gizmo, /previewSceneNodeLocalMatrix\(engine\(\), shell\.selectedNode, state\.startMatrix\)/u);
    assert.match(main, /commitWorldSelectionTransformAxisDelta/u);
    assert.match(main, /entityIds: Object\.freeze\(\[\.\.\.selection\]\), revision: worldSceneSession\.revision/u);
    assert.match(todo, /\[x\] Edit transforms with numeric fields and viewport gizmos/u);
});
