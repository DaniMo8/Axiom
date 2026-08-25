import test from "node:test";
import assert from "node:assert/strict";
import { createProjectIdGenerator } from "../src/project/project-identity.ts";
import { closeProjectWorkspace, commitWorkspaceProceduralTerrain,
copyWorkspaceProceduralTerrain, createProjectWorkspace, exportWorkspaceProject, openWorkspaceProject } from "../src/project/project-workspace.ts";
const terrain = Object.freeze({ seed: 7, output: "height", nodes: Object.freeze([Object.freeze({ id: "height",
            kind: "noise" as const, period: 32, amplitudeMillimetres: 1000 })]) });
const biome = Object.freeze({ seed: 9, layers: Object.freeze([Object.freeze({ id: "grass", minHeightMillimetres: -10000,
            maxHeightMillimetres: 10000, fadeMillimetres: 100, maxSlopePermille: 1000,
            tint: Object.freeze([40, 100, 50] as const) })]) });
test("AX-PRJ-095/096 preserve procedural terrain and biome graphs through Save/Open", async () => {
    const sha = async (bytes: Uint8Array): Promise<Uint8Array> => new Uint8Array(await crypto.subtle.digest("SHA-256", bytes.slice().buffer));
    const entropy = (bytes: Uint8Array): void => { bytes.fill(5); };
    const workspace = await createProjectWorkspace(null, null, "aa".repeat(16), 1000, 5000, sha, createProjectIdGenerator(), entropy, "Terrain");
    await commitWorkspaceProceduralTerrain(workspace, terrain, biome, "01890f50-7b2c-7cc8-98c4-dc0c0c07398f", "01890f51-7b2c-7cc8-98c4-dc0c0c07398f");
    const saved = exportWorkspaceProject(workspace),
    reopened = await createProjectWorkspace(null, null, "bb".repeat(16), 1001, 5000, sha, createProjectIdGenerator(), entropy, "Replacement");
    await openWorkspaceProject(reopened, saved.bytes, 1002);
    assert.deepEqual(copyWorkspaceProceduralTerrain(reopened), {
        entryId: "01890f50-7b2c-7cc8-98c4-dc0c0c07398f", terrain, biome
    });
    closeProjectWorkspace(reopened);
    closeProjectWorkspace(workspace);
});
