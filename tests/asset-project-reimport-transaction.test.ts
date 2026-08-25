import assert from "node:assert/strict";
import test from "node:test";
import { abortAssetProjectReimportTransaction,
commitAssetProjectReimportTransaction, prepareAssetProjectReimportTransaction } from "../src/app/asset-project-reimport-transaction.ts";
const port = (name: "catalog" | "project", trace: string[], fail = false) => Object.freeze({ name,
    commit: async () => {
        trace.push(`commit:${name}`);
        if (fail)
            throw new Error(`${name} failed`);
        return `${name}-token`;
    },
    rollback: async (token: string) => { trace.push(`rollback:${token}`); }, abort: () => { trace.push(`abort:${name}`); } });
test("AX-APP-493–495 commit prepared catalog then project and return exact tokens", async () => {
    const trace: string[] = [], transaction = prepareAssetProjectReimportTransaction(port("catalog", trace), port("project", trace));
    const receipt = await commitAssetProjectReimportTransaction<string, string>(transaction);
    assert.deepEqual(trace, ["commit:catalog", "commit:project"]);
    assert.deepEqual(receipt, { catalogToken: "catalog-token", projectToken: "project-token", rolledBack: false });
    assert.equal(transaction.state, "committed");
});
test("AX-APP-494 rolls catalog back when project publication fails", async () => {
    const trace: string[] = [], transaction = prepareAssetProjectReimportTransaction(port("catalog", trace), port("project", trace, true));
    await assert.rejects(() => commitAssetProjectReimportTransaction(transaction), /project failed/u);
    assert.deepEqual(trace, ["commit:catalog", "commit:project", "rollback:catalog-token", "abort:project"]);
    assert.equal(transaction.state, "rolled-back");
});
test("AX-APP-495 aborts both prepared participants once", () => {
    const trace: string[] = [], transaction = prepareAssetProjectReimportTransaction(port("catalog", trace), port("project", trace));
    abortAssetProjectReimportTransaction(transaction);
    abortAssetProjectReimportTransaction(transaction);
    assert.deepEqual(trace, ["abort:project", "abort:catalog"]);
    assert.equal(transaction.state, "aborted");
});
