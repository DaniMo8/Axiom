import assert from "node:assert/strict";
import test from "node:test";
import { clearIndoorGeneratorPreview, destroyIndoorGeneratorIntegration,
initializeIndoorGeneratorIntegration, translateIndoorGeneratorRoom } from "../src/app/indoor-generator-integration.ts";
import { commitWorkspaceProjectAssetImport, createProjectWorkspace, closeProjectWorkspace } from "../src/project/project-workspace.ts";
import { createProjectIdGenerator } from "../src/project/project-identity.ts";
import type { DecodedGltfScene } from "../src/assets/gltf-types.ts";
class FakeInput extends EventTarget {
    value = "";
    disabled = false;
    get valueAsNumber(): number { return Number(this.value); }
    input(): void { this.dispatchEvent(new Event("input")); }
}
class FakeSelect extends FakeInput {
}
class FakeButton extends EventTarget {
    disabled = false;
    click(): void { this.dispatchEvent(new Event("click")); }
}
class FakeOutput extends EventTarget {
    textContent: string | null = "";
}
class FakeDocument {
    readonly elements = new Map<string, EventTarget>();
    querySelector<T>(selector: string): T | null { return (this.elements.get(selector) ?? null) as T | null; }
}
Object.assign(globalThis, { HTMLInputElement: FakeInput, HTMLSelectElement: FakeSelect, HTMLButtonElement: FakeButton,
    HTMLOutputElement: FakeOutput });
function fixture(roomCount = 8) {
    const document = new FakeDocument(), seed = new FakeInput(), rooms = new FakeInput(), name = new FakeInput();
    const topology = new FakeSelect(), preview = new FakeButton(), save = new FakeButton(), status = new FakeOutput();
    const editRoom = new FakeInput(), editX = new FakeInput(), editY = new FakeInput(), editZ = new FakeInput(), editApply = new FakeButton();
    seed.value = "91";
    rooms.value = String(roomCount);
    name.value = "Generated Wing";
    topology.value = "linear";
    editRoom.value = editX.value = editY.value = editZ.value = "0";
    for (const [selector, value] of [["#indoor-seed", seed], ["#indoor-room-count", rooms], ["#indoor-scene-name", name],
        ["#indoor-topology", topology], ["#indoor-preview", preview], ["#indoor-save", save],
        ["#indoor-edit-room", editRoom], ["#indoor-edit-x", editX], ["#indoor-edit-y", editY], ["#indoor-edit-z", editZ],
        ["#indoor-edit-apply", editApply],
        ["#indoor-generator-status", status]] as const)
        document.elements.set(selector, value);
    return { document, seed, rooms, name, topology, preview, save, status, editRoom, editX, editY, editZ, editApply };
}
const settle = async (): Promise<void> => {
    for (let index = 0; index < 40; index += 1)
        await Promise.resolve();
};
const settleWork = async (owner: ReturnType<typeof initializeIndoorGeneratorIntegration>): Promise<void> => {
    for (let attempt = 0; attempt < 100 && owner.ui.busy; attempt += 1)
        await new Promise<void>(resolve => setTimeout(resolve, 2));
};
async function workspace() {
    const sha = async (bytes: Uint8Array) => new Uint8Array(await crypto.subtle.digest("SHA-256", bytes.slice().buffer));
    let entropyByte = 1;
    return createProjectWorkspace(null, null, "0123456789abcdef0123456789abcdef",
    1700000000000, 15000, sha, createProjectIdGenerator(), output => output.fill(entropyByte++), "Integration Test");
}
test("AX-APP-066 previews twice, retains the latest blockout, and commits an exact workspace scene", async () => {
    const view = fixture(), project = await workspace(), publications: Array<readonly [
        number,
        string
    ]> = [];
    const owner = initializeIndoorGeneratorIntegration(view.document as unknown as Document, project, async (scene, sceneId) => {
        publications.push([scene.nodes.length, sceneId]);
    });
    view.preview.click();
    await settle();
    assert.equal(owner.hasPreview, true);
    assert.equal(owner.roomCount, 8);
    assert.equal(view.save.disabled, false);
    assert.deepEqual(publications.map(value => value[0]), [8]);
    await translateIndoorGeneratorRoom(owner, 0, Object.freeze([2, 0, 0]));
    assert.deepEqual(publications.map(value => value[0]), [8, 8]);
    view.rooms.value = "12";
    view.rooms.input();
    view.preview.click();
    await settle();
    assert.equal(owner.roomCount, 12);
    assert.deepEqual(publications.map(value => value[0]), [8, 8, 12]);
    view.save.click();
    await settleWork(owner);
    assert.equal(project.project.revision, 1);
    const added = project.project.scenes.at(-1)!;
    assert.equal(added.name, "Generated Wing");
    assert.equal(added.kind, "generated-indoor-blockout");
    assert.equal((added.payload as {
        rooms: readonly unknown[];
    }).rooms.length, 12);
    clearIndoorGeneratorPreview(owner);
    clearIndoorGeneratorPreview(owner);
    assert.equal(owner.hasPreview, false);
    assert.equal(owner.roomCount, 0);
    assert.equal(view.save.disabled, true);
    destroyIndoorGeneratorIntegration(owner);
    destroyIndoorGeneratorIntegration(owner);
    assert.equal(owner.closed, true);
    assert.equal(owner.roomCount, 0);
    closeProjectWorkspace(project);
    assert.throws(() => destroyIndoorGeneratorIntegration(Object.freeze({}) as typeof owner), /foreign/u);
    assert.throws(() => clearIndoorGeneratorPreview(owner), /closed/u);
});
test("AX-APP-066 preserves the prior preview when candidate publication rejects", async () => {
    const view = fixture(2), project = await workspace();
    let calls = 0;
    const owner = initializeIndoorGeneratorIntegration(view.document as unknown as Document, project, async () => {
        calls += 1;
        if (calls === 2)
            throw new Error("handoff denied");
    });
    view.preview.click();
    await settle();
    assert.equal(owner.roomCount, 2);
    view.rooms.value = "128";
    view.rooms.input();
    view.preview.click();
    await settle();
    assert.equal(calls, 2);
    assert.equal(owner.roomCount, 2);
    assert.equal(owner.hasPreview, true);
    assert.match(view.status.textContent ?? "", /handoff denied/u);
    assert.equal(view.save.disabled, true);
    destroyIndoorGeneratorIntegration(owner);
    closeProjectWorkspace(project);
});
test("AX-APP-066 composes and saves a durable imported static prefab instead of blockout geometry", async () => {
    const sourceView = fixture(2), sourceProject = await workspace();
    let staticScene: DecodedGltfScene | null = null;
    const sourceOwner
    = initializeIndoorGeneratorIntegration(sourceView.document as unknown as Document, sourceProject, async (scene) => { staticScene = scene; });
    sourceView.preview.click();
    await settle();
    assert.notEqual(staticScene, null);
    destroyIndoorGeneratorIntegration(sourceOwner);
    closeProjectWorkspace(sourceProject);
    const view = fixture(3), project = await workspace(), bytes = new Uint8Array([1]);
    const hashBytes = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes));
    const hash = Array.from(hashBytes, value => value.toString(16).padStart(2, "0")).join("");
    const sourceKey = "4".repeat(32), record = Object.freeze({ assetId: sourceKey, displayName: "Static Room",
        kind: "model" as const, sourceHash: hash, recipeHash: "5".repeat(64), artifactKey: "6".repeat(64),
        dependencyIds: Object.freeze([]) });
    await commitWorkspaceProjectAssetImport(project,
    record, bytes, "model/gltf-binary", "01890f80-7b2c-7cc8-98c4-dc0c0c07398f", "01890f81-7b2c-7cc8-98c4-dc0c0c07398f");
    let publishedNodes = 0;
    const owner = initializeIndoorGeneratorIntegration(view
        .document as unknown as Document, project, async (scene) => { publishedNodes = scene.nodes.length; }, async () => Object.freeze({
        sourceKey, displayName: "Static Room", scene: staticScene!,
    }));
    view.preview.click();
    await settleWork(owner);
    assert.equal(owner.hasPreview, true);
    assert.equal(owner.roomCount, 3);
    assert.equal(publishedNodes, 9);
    assert.match(view.status.textContent ?? "", /prefab preview ready/u);
    await translateIndoorGeneratorRoom(owner, 1, Object.freeze([1, 0, -2]));
    assert.equal(publishedNodes, 9);
    view.save.click();
    await settleWork(owner);
    assert.equal(project.project.revision, 2);
    const saved = project.project.scenes.at(-1)!;
    assert.equal(saved.kind, "generated-indoor-prefab");
    const rooms = (saved.payload as {
        rooms: readonly {
            prefabSourceKey: string;
        }[];
    }).rooms;
    assert.equal(rooms.length, 3);
    assert.ok(rooms.every(room => room.prefabSourceKey === sourceKey));
    destroyIndoorGeneratorIntegration(owner);
    closeProjectWorkspace(project);
});
