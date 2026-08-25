import assert from "node:assert/strict";
import test from "node:test";
import { createProjectIdGenerator } from "../src/project/project-identity.ts";
import { closeProjectWorkspace, commitWorkspaceEventNodeRuntime,
copyWorkspaceEventNodeRuntime, createProjectWorkspace, exportWorkspaceProject, openWorkspaceProject } from "../src/project/project-workspace.ts";
const sha = async (bytes: Uint8Array): Promise<Uint8Array> => new Uint8Array(await crypto.subtle.digest("SHA-256", bytes.slice().buffer));
const entropy = (bytes: Uint8Array): void => { bytes.fill(7); };
test("AX-PRJ-099/100 journal, copy and reopen Event node runtime authority", async () => {
    const workspace = await createProjectWorkspace(null, null, "aa".repeat(16),
    1000, 5000, sha, createProjectIdGenerator(), entropy, "Event runtime"), nodeId = "1".repeat(32), records = Object.freeze([Object.freeze({
            nodeId, dueTick: 4, conditions: Object.freeze([Object.freeze({ kind: "input" as const, key: "interact",
                    operator: "active" as const, value: true as const })]),
            effects: Object.freeze([]),
        })]), entryId = "01890f50-7b2c-7cc8-98c4-dc0c0c07398f", commandId = "01890f51-7b2c-7cc8-98c4-dc0c0c07398f";
    await commitWorkspaceEventNodeRuntime(workspace, records, entryId, commandId);
    const copied = copyWorkspaceEventNodeRuntime(workspace)!;
    assert.equal(copied.entryId, entryId);
    assert.equal(copied.records[0]!.dueTick, 4);
    assert.notEqual(copied.records, records);
    const portable = exportWorkspaceProject(workspace), reopened = await openWorkspaceProject(workspace, portable.bytes, 1001);
    assert.equal(reopened.revision, 1);
    assert.equal(copyWorkspaceEventNodeRuntime(workspace)!.records[0]!.nodeId, nodeId);
    closeProjectWorkspace(workspace);
});
