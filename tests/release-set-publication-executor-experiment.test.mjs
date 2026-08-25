import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { execFile } from "node:child_process";
import { access, mkdir, mkdtemp, readFile, realpath, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { promisify } from "node:util";
import test from "node:test";

const execute = promisify(execFile), tool = join(import.meta.dirname, "..", "experiments", "release-set-publication-executor.mjs"),
digest = value => createHash("sha256").update(value).digest("hex"), exists = path => access(path).then(() => true, () => false);
async function fixture(nested = false) {
    const root = await mkdtemp(join(tmpdir(), "axiom-release-executor-")), prior = Buffer.from("prior"), next = Buffer.from("next"),
    created = Buffer.from("created");
    await mkdir(join(root, "source")); await mkdir(join(root, "active"));
    await writeFile(join(root, "source", "replace.bin"), next); await writeFile(join(root, "source", "create.bin"), created);
    await writeFile(join(root, "active", "replace.bin"), prior);
    const plan = { format: "AXCAPRELEASESETJOURNALPLAN1", mutationAuthority: "none", setId: "SYNTHETIC-SET",
        lock: { target: ".axiom/locks/capability-publication.lock" },
        receiptTarget: "records/publication.json", files: [
            { target: "active/replace.bin", sha256: digest(next), priorSha256: digest(prior) },
            { target: nested ? "nested/a/b/create.bin" : "active/create.bin", sha256: digest(created), priorSha256: null }
        ] }, outputs = [
            { target: "active/replace.bin", source: "source/replace.bin", sha256: digest(next) },
            { target: nested ? "nested/a/b/create.bin" : "active/create.bin", source: "source/create.bin", sha256: digest(created) }
        ], pFinalSha256 = "f".repeat(64), authority = { format: "AXCAPRELEASESETEXECAUTH1",
            mutationAuthority: "synthetic-publication", planSha256: digest(Buffer.from(`${JSON.stringify(plan, null, 2)}\n`)),
            pFinalSha256, toolSha256: digest(await readFile(tool)), workspaceId: digest(Buffer.from(await realpath(root))),
            nonce: "synthetic-authority-nonce-1", expiresAt: "2099-01-01T00:00:00Z",
            durabilityPolicy: "windows-file-fsync-directory-best-effort", platformAdapter: "synthetic-node-no-handle-relative" },
    journal = { format: "AXCAPRELEASESETJOURNALEXPERIMENT1", operationId: "synthetic-operation",
        authoritySha256: digest(Buffer.from(`${JSON.stringify(authority, null, 2)}\n`)), receipt: plan.receiptTarget,
        transitionRecords: "diagnostic-only-not-recovery-authority",
        files: [{ ...plan.files[0], source: outputs[0].source, currentSha256: digest(prior), initialState: "replaced" },
            { ...plan.files[1], source: outputs[1].source, currentSha256: null, initialState: "created" }] };
    authority.expectedJournalSha256 = digest(Buffer.from(`${JSON.stringify(journal, null, 2)}\n`));
    const
    envelope = { format: "AXCAPRELEASESETEXECEXPERIMENT1", operationId: "synthetic-operation", pFinalSha256,
        authority, plan, outputs };
    await writeFile(join(root, "input.json"), `${JSON.stringify(envelope, null, 2)}\n`); return { root, envelope };
}
async function run(value, operation, boundary) {
    const arguments_ = [tool, "--workspace", value.root, "--input", "input.json", "--operation", operation];
    if (boundary !== undefined) arguments_.push("--interrupt-at", boundary);
    return execute(process.execPath, arguments_);
}
async function rebindJournal(value, states) {
    const { expectedJournalSha256, ...body } = value.envelope.authority, files = value.envelope.plan.files.map((file, index) => ({
        ...file, source: value.envelope.outputs[index].source,
        currentSha256: states[index] === "created" ? null : states[index] === "initially-next" ? file.sha256 : file.priorSha256,
        initialState: states[index]
    })), journal = { format: "AXCAPRELEASESETJOURNALEXPERIMENT1", operationId: value.envelope.operationId,
        authoritySha256: digest(Buffer.from(`${JSON.stringify(body, null, 2)}\n`)), receipt: value.envelope.plan.receiptTarget,
        transitionRecords: "diagnostic-only-not-recovery-authority", files };
    value.envelope.authority.expectedJournalSha256 = digest(Buffer.from(`${JSON.stringify(journal, null, 2)}\n`));
    await writeFile(join(value.root, "input.json"), `${JSON.stringify(value.envelope, null, 2)}\n`);
}
test("experimental executor publishes atomically and accepts an identical repeated receipt", async () => {
    const value = await fixture(); assert.equal(JSON.parse((await run(value, "publish")).stdout).status, "published");
    assert.equal(await readFile(join(value.root, "active/replace.bin"), "utf8"), "next");
    assert.equal(JSON.parse((await run(value, "publish")).stdout).status, "already-published");
    assert.equal(await exists(join(value.root, ".axiom/locks/capability-publication.lock")), false);
});
test("experimental recovery handles every declared interruption boundary", async () => {
    const boundaries = ["lock-acquired", "owner-durable", "outputs-staged", "journal-durable", "targets-replaced",
        "outputs-reverified", "receipt-renamed", "backups-removed", "lock-removed"];
    for (const boundary of boundaries) {
        const value = await fixture(); await assert.rejects(() => run(value, "publish", boundary), /AXIOM_SYNTHETIC_INTERRUPT/u);
        await run(value, "recover");
        assert.equal(await exists(join(value.root, ".axiom/locks/capability-publication.lock")), false, boundary);
        const committed = boundaries.indexOf(boundary) >= boundaries.indexOf("receipt-renamed"),
        replacement = await readFile(join(value.root, "active/replace.bin"), "utf8");
        assert.equal(replacement, committed ? "next" : "prior", boundary);
        assert.equal(await exists(join(value.root, "active/create.bin")), committed, boundary);
    }
});
test("preflight collision and stale bytes make zero workspace mutations", async () => {
    const value = await fixture(); await writeFile(join(value.root, "active/replace.bin"), "foreign");
    await assert.rejects(() => run(value, "publish"), /target collision/u);
    assert.equal(await exists(join(value.root, ".axiom")), false);
    assert.equal(await readFile(join(value.root, "active/replace.bin"), "utf8"), "foreign");
});
test("foreign partial recovery retains the exclusive lock", async () => {
    const value = await fixture(); await assert.rejects(() => run(value, "publish", "targets-replaced"));
    await writeFile(join(value.root, "active/replace.bin"), "foreign");
    await assert.rejects(() => run(value, "recover"), /foreign recovery target retains lock/u);
    assert.equal(await exists(join(value.root, ".axiom/locks/capability-publication.lock")), true);
});
test("exclusive lock rejects a concurrent publication without changing its owner", async () => {
    const value = await fixture(); await assert.rejects(() => run(value, "publish", "owner-durable"));
    const ownerPath = join(value.root, ".axiom/locks/capability-publication.lock/owner.json"), before = await readFile(ownerPath);
    await assert.rejects(() => run(value, "publish"), /EEXIST/u); assert.deepEqual(await readFile(ownerPath), before);
    await run(value, "recover");
});
test("contained-path preflight rejects symbolic-link traversal where supported", async t => {
    const value = await fixture(); await mkdir(join(value.root, "foreign"));
    try { await symlink(join(value.root, "foreign"), join(value.root, "linked"), "junction"); } catch (error) {
        if (error.code === "EPERM") return t.skip("symbolic links unavailable"); throw error;
    }
    value.envelope.plan.files[0].target = "linked/output.bin"; value.envelope.outputs[0].target = "linked/output.bin";
    value.envelope.authority.planSha256 = digest(Buffer.from(`${JSON.stringify(value.envelope.plan, null, 2)}\n`));
    await writeFile(join(value.root, "input.json"), `${JSON.stringify(value.envelope, null, 2)}\n`);
    await assert.rejects(() => run(value, "publish"), /symbolic link/u);
    assert.equal(await exists(join(value.root, ".axiom")), false);
});
test("executor rejects non-authority envelopes before locking", async () => {
    const value = await fixture(); value.envelope.authority.mutationAuthority = "none";
    await writeFile(join(value.root, "input.json"), `${JSON.stringify(value.envelope, null, 2)}\n`);
    await assert.rejects(() => run(value, "publish"), /envelope is invalid/u);
    assert.equal(await exists(join(value.root, ".axiom")), false);
});
test("recovery handles mid-file and mid-rename interruption states", async () => {
    for (const boundary of ["mid-stage-file:0", "mid-target-rename:0"]) {
        const value = await fixture(); await assert.rejects(() => run(value, "publish", boundary), /SYNTHETIC_INTERRUPT/u);
        await run(value, "recover");
        assert.equal(await readFile(join(value.root, "active/replace.bin"), "utf8"), "prior");
    }
});
test("recovery retains lock on canonical journal or receipt tampering", async () => {
    const journal = await fixture(); await assert.rejects(() => run(journal, "publish", "journal-durable"));
    await writeFile(join(journal.root, ".axiom/locks/capability-publication.lock/transaction.json"), "{}\n");
    await assert.rejects(() => run(journal, "recover"), /publication journal (authority is invalid|is not canonical)/u);
    const receipt = await fixture(); await assert.rejects(() => run(receipt, "publish", "receipt-renamed"));
    await writeFile(join(receipt.root, "records/publication.json"), "{}\n");
    await assert.rejects(() => run(receipt, "recover"), /receipt authority is invalid/u);
});
test("synthetic staged-write failure leaves an authenticated recoverable lock", async () => {
    const value = await fixture();
    await assert.rejects(() => execute(process.execPath, [tool, "--workspace", value.root, "--input", "input.json",
        "--operation", "publish", "--fail-at", "stage-write:0"]), /SYNTHETIC_DISK_FAILURE/u);
    assert.equal(JSON.parse((await run(value, "recover")).stdout).status, "pre-journal-cleaned");
});
test("per-index backup, install, and cleanup transitions recover exactly", async () => {
    for (const [boundary, expected] of [["after-backup:0", "prior"], ["after-install:0", "prior"], ["cleanup:0", "next"]]) {
        const value = await fixture(); await assert.rejects(() => run(value, "publish", boundary), /SYNTHETIC_INTERRUPT/u);
        await run(value, "recover"); assert.equal(await readFile(join(value.root, "active/replace.bin"), "utf8"), expected);
    }
});
test("joint owner and journal tampering cannot replace authority-bound reconstruction", async () => {
    const value = await fixture(); await assert.rejects(() => run(value, "publish", "journal-durable"));
    const journalPath = join(value.root, ".axiom/locks/capability-publication.lock/transaction.json"),
    ownerPath = join(value.root, ".axiom/locks/capability-publication.lock/owner.json"), journal = JSON.parse(await readFile(journalPath));
    journal.receipt = "records/foreign.json"; const journalBytes = Buffer.from(`${JSON.stringify(journal, null, 2)}\n`);
    await writeFile(journalPath, journalBytes); const owner = JSON.parse(await readFile(ownerPath)); owner.journalSha256 = digest(journalBytes);
    await writeFile(ownerPath, `${JSON.stringify(owner, null, 2)}\n`);
    await assert.rejects(() => run(value, "recover"), /publication (journal authority is invalid|lock is foreign)/u);
});
test("pure-Node experiment refuses any adapter claiming real authority", async () => {
    const value = await fixture(); value.envelope.authority.platformAdapter = "native-handle-relative-publication";
    await writeFile(join(value.root, "input.json"), `${JSON.stringify(value.envelope, null, 2)}\n`);
    await assert.rejects(() => run(value, "publish"), /envelope is invalid/u);
});
test("strict directory-sync policy fails closed when the platform cannot provide it", { skip: process.platform !== "win32" }, async () => {
    const value = await fixture(); value.envelope.authority.durabilityPolicy = "strict-file-and-directory-fsync";
    const { expectedJournalSha256, ...body } = value.envelope.authority, prior = Buffer.from("prior"), journal = {
        format: "AXCAPRELEASESETJOURNALEXPERIMENT1", operationId: value.envelope.operationId,
        authoritySha256: digest(Buffer.from(`${JSON.stringify(body, null, 2)}\n`)), receipt: value.envelope.plan.receiptTarget,
        transitionRecords: "diagnostic-only-not-recovery-authority",
        files: [{ ...value.envelope.plan.files[0], source: value.envelope.outputs[0].source,
            currentSha256: digest(prior), initialState: "replaced" },
        { ...value.envelope.plan.files[1], source: value.envelope.outputs[1].source, currentSha256: null, initialState: "created" }]
    };
    value.envelope.authority.expectedJournalSha256 = digest(Buffer.from(`${JSON.stringify(journal, null, 2)}\n`));
    await writeFile(join(value.root, "input.json"), `${JSON.stringify(value.envelope, null, 2)}\n`);
    await assert.rejects(() => run(value, "publish"), /EPERM/u);
});
test("nested created-target ancestors publish and created-file rollback is exact", async () => {
    const published = await fixture(true); await run(published, "publish");
    assert.equal(await readFile(join(published.root, "nested/a/b/create.bin"), "utf8"), "created");
    const rollback = await fixture(true); await assert.rejects(() => run(rollback, "publish", "after-install:1"));
    await run(rollback, "recover"); assert.equal(await exists(join(rollback.root, "nested/a/b/create.bin")), false);
});
test("stale committed lock rolls forward and wrong repeated receipt retains investigation state", async () => {
    const stale = await fixture(); await assert.rejects(() => run(stale, "publish", "backups-removed"));
    assert.equal(JSON.parse((await run(stale, "recover")).stdout).status, "rolled-forward");
    const wrong = await fixture(); await run(wrong, "publish"); await writeFile(join(wrong.root, "records/publication.json"), "{}\n");
    await assert.rejects(() => run(wrong, "publish"), /receipt collision/u);
    assert.equal(await exists(join(wrong.root, ".axiom/locks/capability-publication.lock")), true);
});
test("transition records are explicitly diagnostic and never recovery authority", async () => {
    const value = await fixture(); await assert.rejects(() => run(value, "publish", "after-install:0"));
    const journal = JSON.parse(await readFile(join(value.root, ".axiom/locks/capability-publication.lock/transaction.json")));
    assert.equal(journal.transitionRecords, "diagnostic-only-not-recovery-authority");
    await writeFile(join(value.root, ".axiom/locks/capability-publication.lock/transitions/0-install.json"), "tampered");
    assert.equal(JSON.parse((await run(value, "recover")).stdout).status, "rolled-back");
});
test("rollback preserves initially-next rows in a mixed interrupted installation", async () => {
    const value = await fixture(); await writeFile(join(value.root, "active/replace.bin"), "next");
    await rebindJournal(value, ["initially-next", "created"]);
    await assert.rejects(() => run(value, "publish", "after-install:1"), /SYNTHETIC_INTERRUPT/u);
    assert.equal(JSON.parse((await run(value, "recover")).stdout).status, "rolled-back");
    assert.equal(await readFile(join(value.root, "active/replace.bin"), "utf8"), "next");
    assert.equal(await exists(join(value.root, "active/create.bin")), false);
});
test("publication rejects invalid and already-expired start authorization without locking", async () => {
    for (const expiresAt of ["not-a-date", "2020-01-01T00:00:00Z"]) {
        const value = await fixture(); value.envelope.authority.expiresAt = expiresAt;
        await rebindJournal(value, ["replaced", "created"]);
        await assert.rejects(() => run(value, "publish"), /envelope is invalid/u);
        assert.equal(await exists(join(value.root, ".axiom")), false);
    }
});
test("recovery remains available after consumed start authorization expires", async () => {
    const value = await fixture(), expiry = Date.now() + 900;
    value.envelope.authority.expiresAt = new Date(expiry).toISOString(); await rebindJournal(value, ["replaced", "created"]);
    await assert.rejects(() => run(value, "publish", "journal-durable"), /SYNTHETIC_INTERRUPT/u);
    await new Promise(resolvePromise => setTimeout(resolvePromise, Math.max(0, expiry - Date.now() + 25)));
    assert.equal(JSON.parse((await run(value, "recover")).stdout).status, "rolled-back");
});
