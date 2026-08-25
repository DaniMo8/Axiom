import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { createComponentSchemaRegistry, destroyComponentSchemaRegistry } from "../src/world/component-schema-registry.ts";
import { CORE_SCENE_COMPONENT_SCHEMAS, createCoreSceneComponentRecord } from "../src/world/core-scene-components.ts";
import { decodeWorldSceneAuthorityV2, encodeWorldSceneAuthorityV2,
migrateWorldSceneDocumentV1, queryWorldComponentIdentity } from "../src/world/world-scene-authority-v2.ts";
import { validateWorldSceneDocument } from "../src/world/world-scene-document.ts";

const baseSchemas = Object.freeze([
    Object.freeze({ kind: "world.identity", version: 1, displayName: "Identity", fields: Object.freeze([
        Object.freeze({ name: "enabled", type: "boolean" as const, required: true, defaultValue: true }),
    ]) }),
    Object.freeze({ kind: "world.transform", version: 1, displayName: "Transform", fields: Object.freeze([
        ...["positionX", "positionY", "positionZ", "rotationX", "rotationY", "rotationZ"].map(name => Object.freeze({
            name, type: "number" as const, required: true, defaultValue: 0,
        })),
        ...["scaleX", "scaleY", "scaleZ"].map(name => Object.freeze({
            name, type: "number" as const, required: true, defaultValue: 1,
        })),
    ]) }),
    ...CORE_SCENE_COMPONENT_SCHEMAS,
]);

test("native Scene essentials retain component IDs and authored settings through v2 round-trip", async () => {
    const registry = createComponentSchemaRegistry(baseSchemas), entityId = "01890f72-7b2c-7cc8-98c4-dc0c0c073991",
    documentSceneId = "01890f72-7b2c-7cc8-98c4-dc0c0c073990";
    try {
        const documentValue = validateWorldSceneDocument(registry, Object.freeze({
            sceneId: documentSceneId, revision: 4, entities: Object.freeze([Object.freeze({
                id: entityId, name: "Player start", parentId: null, siblingOrder: 0, enabled: true, visible: true, locked: false,
                components: Object.freeze([
                    Object.freeze({ kind: "world.identity", version: 1, payload: Object.freeze({ enabled: true }) }),
                    Object.freeze({ kind: "world.transform", version: 1, payload: Object.freeze({ positionX: 1, positionY: 2,
                        positionZ: 3, rotationX: 0, rotationY: 90, rotationZ: 0, scaleX: 1, scaleY: 1, scaleZ: 1 }) }),
                    createCoreSceneComponentRecord("world.model", Object.freeze({ assetId: "a".repeat(32) })),
                    createCoreSceneComponentRecord("world.camera", Object.freeze({ active: true })),
                    createCoreSceneComponentRecord("world.light", Object.freeze({ active: true, intensity: 2 })),
                    createCoreSceneComponentRecord("world.collider"), createCoreSceneComponentRecord("world.physics-body",
                    Object.freeze({ motion: "dynamic", layer: "player" })), createCoreSceneComponentRecord("world.physics-joint",
                    Object.freeze({ connectedEntityId: entityId.replace(/1$/u, "2") })), createCoreSceneComponentRecord("world.spawn"),
                    createCoreSceneComponentRecord("world.navigation-profile", Object.freeze({ profileId: "agent.player" })),
                    createCoreSceneComponentRecord("world.navigation-modifier"), createCoreSceneComponentRecord("world.camera-rail",
                    Object.freeze({ viewport: "left", playerIndex: 0 })), createCoreSceneComponentRecord("world.lighting-probe"),
                    createCoreSceneComponentRecord("world.scene-variant", Object.freeze({ baseSceneId: documentSceneId })),
                    createCoreSceneComponentRecord("world.background-compile"),
                ]),
            })]),
        }));
        const digest = async (bytes: Uint8Array) => new Uint8Array(await crypto.subtle.digest("SHA-256", bytes.slice().buffer));
        const migrated = await migrateWorldSceneDocumentV1("01890f72-7b2c-7cc8-98c4-dc0c0c07398f", registry, documentValue, digest);
        const reopened = decodeWorldSceneAuthorityV2(registry, encodeWorldSceneAuthorityV2(registry, migrated.authority));
        assert.equal(reopened.componentIdentities.length, 15);
        for (const component of reopened.document.entities[0]!.components)
            assert.equal(queryWorldComponentIdentity(reopened, entityId, component.kind)?.kind, "component");
        const camera = reopened.document.entities[0]!.components.find(value => value.kind === "world.camera")!;
        const light = reopened.document.entities[0]!.components.find(value => value.kind === "world.light")!;
        assert.equal((camera.payload as Record<string, unknown>)["active"], true);
        assert.equal((light.payload as Record<string, unknown>)["intensity"], 2);
    }
    finally { destroyComponentSchemaRegistry(registry); }
});

test("production Save and every Scene open path use the v2 authority adapter", async () => {
    const main = await readFile("src/app/main.ts", "utf8");
    assert.match(main, /migrateWorldSceneDocumentV1\(projectUi\.workspace\.projectId/u);
    assert.match(main, /encodeWorldSceneAuthorityV2\(componentSchemaRegistry, migratedScene\.authority\)/u);
    assert.ok((main.match(/decodeWorkspaceSceneDocument\(/gu) ?? []).length >= 3);
});
