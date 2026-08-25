import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { decodePrefabTemplate, encodePrefabTemplate } from "../src/entity/prefab-persistence.ts";
import { createPrefabTemplate, destroyPrefabTemplate, readPrefabTemplateSnapshot } from "../src/entity/prefab-template.ts";
import { createProjectIdGenerator } from "../src/project/project-identity.ts";
import { closeProjectWorkspace, commitWorkspacePrefabTemplate,
copyWorkspacePrefabTemplate, createProjectWorkspace, exportWorkspaceProject, openWorkspaceProject } from "../src/project/project-workspace.ts";
const localId = "10000000000000000000000000000000";
test("AX-ENT-023/024 canonically round-trip independent prefab ownership", () => {
    const source = createPrefabTemplate("20000000000000000000000000000000", Object.freeze([Object.freeze({
            localId, parentLocalId: null, componentMask: 3,
            translation: Object.freeze([1, 2, 3] as const)
        })]));
    const bytes = encodePrefabTemplate(source), decoded = decodePrefabTemplate(bytes);
    assert.deepEqual(readPrefabTemplateSnapshot(decoded), readPrefabTemplateSnapshot(source));
    assert.notEqual(decoded, source);
    assert.throws(() => decodePrefabTemplate(new TextEncoder().encode(`${new TextDecoder().decode(bytes)} `)), /canonical/u);
    destroyPrefabTemplate(decoded);
    destroyPrefabTemplate(source);
});
test("AX-PRJ-091/092 and AX-APP-367 are wired to the production project route", async () => {
    const workspace = await readFile("src/project/project-workspace.ts",
    "utf8"), main = await readFile("src/app/main.ts", "utf8"), ui = await readFile("src/app/world-scene-authority-ui.ts", "utf8");
    assert.match(workspace, /export async function commitWorkspacePrefabTemplate/u);
    assert.match(workspace, /export function copyWorkspacePrefabTemplate/u);
    assert.match(main, /setWorldScenePrefabPublisher\(worldSceneAuthorityUi/u);
    assert.match(ui, /Prefab registered/u);
});
test("AX-PRJ-091/092 preserve prefab ownership through ordinary Save/Open", async () => {
    const sha = async (bytes: Uint8Array): Promise<Uint8Array> => new Uint8Array(await crypto.subtle.digest("SHA-256", bytes.slice().buffer));
    const entropy = (bytes: Uint8Array): void => { bytes.fill(7); };
    const workspace = await createProjectWorkspace(null, null, "aa".repeat(16), 1000, 5000, sha, createProjectIdGenerator(),
    entropy, "Prefab project"), source = createPrefabTemplate("20000000000000000000000000000000", Object.freeze([Object.freeze({ localId,
            parentLocalId: null, componentMask: 1, translation: Object.freeze([0, 0, 0] as const) })]));
    const entryId = "01890f50-7b2c-7cc8-98c4-dc0c0c07398f";
    await commitWorkspacePrefabTemplate(workspace, source, entryId, "Crate", "01890f51-7b2c-7cc8-98c4-dc0c0c07398f");
    const saved = exportWorkspaceProject(workspace),
    reopened = await createProjectWorkspace(null, null, "bb".repeat(16), 1001, 5000, sha, createProjectIdGenerator(), entropy, "Replacement");
    await openWorkspaceProject(reopened, saved.bytes, 1002);
    const copied = copyWorkspacePrefabTemplate(reopened, entryId);
    assert.equal(copied.name, "Crate");
    assert.deepEqual(readPrefabTemplateSnapshot(copied.template), readPrefabTemplateSnapshot(source));
    destroyPrefabTemplate(copied.template);
    destroyPrefabTemplate(source);
    closeProjectWorkspace(reopened);
    closeProjectWorkspace(workspace);
});
