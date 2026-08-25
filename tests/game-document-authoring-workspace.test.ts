import assert from "node:assert/strict";
import test from "node:test";
import { createProjectDomainMutationCommand } from "../src/project/project-domain-command.ts";
import { createProjectIdGenerator } from "../src/project/project-identity.ts";
import { closeProjectWorkspace, createProjectWorkspace, openWorkspaceProject, saveWorkspaceProjectV2,
    upsertWorkspaceGameDocumentV2 } from "../src/project/project-workspace.ts";

const hash = async (bytes: Uint8Array): Promise<Uint8Array> =>
    new Uint8Array(await crypto.subtle.digest("SHA-256", bytes.slice().buffer as ArrayBuffer));
const entropy = (bytes: Uint8Array): void => { bytes.fill(7); };
const commandId = (value: string) => Object.freeze({ kind: "receipt" as const, value });
const gameId = (value: string) => Object.freeze({ kind: "game-document" as const, value });
const receiptOne = commandId("01890f72-7b2c-7cc8-98c4-dc0c0c07398f");
const receiptTwo = commandId("01890f73-7b2c-7cc8-98c4-dc0c0c07398f");
const receiptThree = commandId("01890f74-7b2c-7cc8-98c4-dc0c0c07398f");

test("Game authoring persists identity, start Scene, controls, win objective, HUD, audio and captions", async () => {
    const workspace = await createProjectWorkspace(null, null, "aa".repeat(16), 1000, 5000, hash,
        createProjectIdGenerator(), entropy, "Game Slice"), game = workspace.project.gameplay[0]!.id,
        scene = workspace.project.scenes[0]!.id, draft = Object.freeze({ format: "AXGAME1" as const, startSceneId: scene,
            inputActions: Object.freeze([Object.freeze({ id: "move.left", label: "Move left", bindings: Object.freeze(["KeyA", "ArrowLeft"]) })]),
            objectives: Object.freeze([Object.freeze({ id: "finish.course", label: "Reach the finish", winWhen: "completed" as const })]),
            loseConditions: Object.freeze([Object.freeze({ id: "fall", label: "Fell off the course", loseWhen: "failed" as const })]),
            sceneTransitions: Object.freeze([Object.freeze({ id: "restart", fromSceneId: scene, eventId: "player.failed", toSceneId: scene })]),
            inputContexts: Object.freeze([Object.freeze({ id: "gameplay", priority: 100,
                devices: Object.freeze(["keyboard" as const, "gamepad" as const, "touch" as const]), accessibilityProfile: "one-handed" as const })]),
            advancedSystems: Object.freeze({ format: "AXADVGAME1" as const, visualFunctions: Object.freeze([]), behaviorTrees: Object.freeze([]),
                abilities: Object.freeze([]), multiplayer: Object.freeze({ commandModel: "authoritative" as const, rollbackFrames: 8,
                    replaySeconds: 30, diagnostics: true }), cinematics: Object.freeze([]), hudProfiles: Object.freeze([]), audioMixes: Object.freeze([]) }),
            hud: Object.freeze({ text: "Reach the finish", bindingDataId: null }),
            audio: Object.freeze({ musicAssetId: null, captionsEnabled: true, captionDataId: null }) }), payload
        = Object.freeze({ gameDocumentId: game, name: "Summit Rush", document: draft }), command
        = await createProjectDomainMutationCommand("game", receiptOne, workspace.project.revision, "game.document.upsert",
            Object.freeze([gameId(game)]), payload, hash);

    const receipt = await upsertWorkspaceGameDocumentV2(workspace, command, receiptTwo, game, "Summit Rush", draft);
    assert.equal(receipt.resultingRevision, 1);
    assert.equal(workspace.project.gameplay[0]!.name, "Summit Rush");
    assert.deepEqual(workspace.project.gameplay[0]!.payload, draft);
    assert.equal(workspace.v2PersistenceReady, true);

    const renamedPayload = Object.freeze({ gameDocumentId: game, name: "Summit Rush Alpine", document: draft }), rename
        = await createProjectDomainMutationCommand("game", receiptThree, workspace.project.revision, "game.document.upsert",
            Object.freeze([gameId(game)]), renamedPayload, hash), receiptFour = commandId("01890f75-7b2c-7cc8-98c4-dc0c0c07398f");
    await upsertWorkspaceGameDocumentV2(workspace, rename, receiptFour, game, "Summit Rush Alpine", draft);
    const saved = await saveWorkspaceProjectV2(workspace), reopened = await createProjectWorkspace(null, null, "bb".repeat(16), 1002, 5000,
        hash, createProjectIdGenerator(), entropy, "Replacement");
    await openWorkspaceProject(reopened, saved.bytes, 1003);
    assert.equal(reopened.project.gameplay[0]!.id, game);
    assert.equal(reopened.project.gameplay[0]!.name, "Summit Rush Alpine");
    assert.deepEqual(reopened.project.gameplay[0]!.payload, draft);
    closeProjectWorkspace(reopened);
    closeProjectWorkspace(workspace);
});

test("Game authoring rejects missing Scenes and duplicate semantic authoring IDs without publication", async () => {
    const workspace = await createProjectWorkspace(null, null, "aa".repeat(16), 1000, 5000, hash,
        createProjectIdGenerator(), entropy, "Atomic Game"), game = workspace.project.gameplay[0]!.id, before = workspace.project,
        draft = Object.freeze({ format: "AXGAME1" as const, startSceneId: "01890f76-7b2c-7cc8-98c4-dc0c0c07398f",
            inputActions: Object.freeze([Object.freeze({ id: "move", label: "Move", bindings: Object.freeze(["KeyW"]) }),
                Object.freeze({ id: "move", label: "Move again", bindings: Object.freeze(["KeyS"]) })]), objectives: Object.freeze([]),
            hud: Object.freeze({ text: "Ready", bindingDataId: null }),
            audio: Object.freeze({ musicAssetId: null, captionsEnabled: false, captionDataId: null }) }), payload
        = Object.freeze({ gameDocumentId: game, name: "Invalid", document: draft }), command
        = await createProjectDomainMutationCommand("game", receiptOne, 0, "game.document.upsert", Object.freeze([gameId(game)]), payload, hash);
    await assert.rejects(upsertWorkspaceGameDocumentV2(workspace, command, receiptTwo, game, "Invalid", draft));
    assert.equal(workspace.project, before);
    closeProjectWorkspace(workspace);
});
