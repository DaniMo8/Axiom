import test from "node:test";
import assert from "node:assert/strict";
import { createProjectIdGenerator } from "../src/project/project-identity.ts";
import { closeProjectWorkspace, commitWorkspaceTerrainMaterial,
copyWorkspaceTerrainMaterial, createProjectWorkspace, exportWorkspaceProject, openWorkspaceProject } from "../src/project/project-workspace.ts";
test("AX-PRJ-111/112 preserve the terrain material through Save/Open", async () => {
    const sha = async (bytes: Uint8Array): Promise<Uint8Array> => new Uint8Array(await crypto.subtle.digest("SHA-256", bytes.slice().buffer));
    const entropy = (bytes: Uint8Array): void => { bytes.fill(6); }, definition = Object.freeze({ roughness: .4,
        metallic: .1, normalStrength: 1.5, tint: Object.freeze([20, 80, 35] as const) });
    const workspace = await createProjectWorkspace(null, null, "cc".repeat(16), 2000, 5000, sha, createProjectIdGenerator(), entropy, "Material");
    await commitWorkspaceTerrainMaterial(workspace, definition, "01890f50-7b2c-7cc8-98c4-dc0c0c073999", "01890f51-7b2c-7cc8-98c4-dc0c0c073999");
    const saved = exportWorkspaceProject(workspace),
    reopened = await createProjectWorkspace(null, null, "dd".repeat(16), 2001, 5000, sha, createProjectIdGenerator(), entropy, "Replacement");
    await openWorkspaceProject(reopened, saved.bytes, 2002);
    assert.deepEqual(copyWorkspaceTerrainMaterial(reopened), {
        entryId: "01890f50-7b2c-7cc8-98c4-dc0c0c073999", material: definition
    });
    closeProjectWorkspace(reopened);
    closeProjectWorkspace(workspace);
});
