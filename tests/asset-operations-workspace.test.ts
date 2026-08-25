import assert from "node:assert/strict";
import test from "node:test";
import { createProjectIdGenerator } from "../src/project/project-identity.ts";
import { closeProjectWorkspace,
commitWorkspaceAssetOperations, copyWorkspaceAssetOperations, createProjectWorkspace } from "../src/project/project-workspace.ts";
const digest = async (bytes: Uint8Array) => crypto.subtle.digest("SHA-256", bytes.slice().buffer as ArrayBuffer);
test("AX-PRJ-109/110 journal exact AXASSETOPS1 bytes", async () => {
    const workspace
    = await createProjectWorkspace(null, null, "aa".repeat(16), 1000, 5000, digest, createProjectIdGenerator(), bytes => bytes.fill(5), "Operations");
    const bytes = new TextEncoder().encode(JSON.stringify({ format: "AXASSETOPS1", records: [] }));
    await commitWorkspaceAssetOperations(workspace, bytes, "01890f83-7b2c-7cc8-98c4-dc0c0c07398f", "01890f84-7b2c-7cc8-98c4-dc0c0c07398f");
    assert.deepEqual(copyWorkspaceAssetOperations(workspace)?.bytes, bytes);
    closeProjectWorkspace(workspace);
});
