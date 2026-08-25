import assert from "node:assert/strict";
import test from "node:test";
import { createProjectIdGenerator } from "../src/project/project-identity.ts";
import { closeProjectWorkspace,
commitWorkspaceNarrativeDetails, copyWorkspaceNarrativeDetails, createProjectWorkspace } from "../src/project/project-workspace.ts";
const sha = async (bytes: Uint8Array): Promise<Uint8Array> => new Uint8Array(await crypto.subtle.digest("SHA-256", bytes.slice().buffer));
test("AX-PRJ-101/102 journal and independently copy Narrative details", async () => {
    const workspace = await createProjectWorkspace(null, null, "aa".repeat(16), 1000, 5000, sha, createProjectIdGenerator(),
    bytes => { bytes.fill(7); }, "Narrative details"), nodeId = "1".repeat(32), records = Object.freeze([Object.freeze({ nodeId,
            localizationKey: "dialogue.intro", choiceConditions: Object.freeze([]), techX: 0, techY: 0, prerequisiteIds: Object.freeze([]) })]);
    await commitWorkspaceNarrativeDetails(workspace,
    records, Object.freeze([nodeId]), "01890f50-7b2c-7cc8-98c4-dc0c0c07398f", "01890f51-7b2c-7cc8-98c4-dc0c0c07398f");
    const copy = copyWorkspaceNarrativeDetails(workspace, Object.freeze([nodeId]))!;
    assert.equal(copy.records[0]!.localizationKey, "dialogue.intro");
    assert.notEqual(copy.records, records);
    closeProjectWorkspace(workspace);
});
