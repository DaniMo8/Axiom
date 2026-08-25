import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdir, mkdtemp, readFile, rename, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { fileURLToPath } from "node:url";
const digest = value => createHash("sha256").update(value).digest("hex");
const execute = promisify(execFile), recoveryTool = fileURLToPath(new URL("../tools/recover-capability-migration-publication.mjs", import.meta.url));
async function recover(root, batchId) {
    const { stdout } = await execute(process.execPath, [recoveryTool, batchId, root]);
    return JSON.parse(stdout);
}
async function interruptedFixture() {
    const root = await mkdtemp(join(tmpdir(), "axiom-migration-recovery-")), batchId = "AX-ONE_AX-TWO", lock
    = join(root, ".axiom", "locks", "capability-publication.lock"), priorA = Buffer.from("prior-a\n"), priorB = Buffer.from("prior-b\n"), nextA = Buffer
        .from("next-a\n"), nextB = Buffer.from("next-b\n"), targetA = join(root, "validated", "a.json"), targetB = join(root, "validated", "b.json");
    await mkdir(join(root, "validated"), { recursive: true });
    await mkdir(lock, { recursive: true });
    await writeFile(targetA, priorA);
    await writeFile(targetB, priorB);
    await writeFile(join(lock, "owner.json"), JSON.stringify({ format: "AXCAPMIGPUBLISHLOCK1", batchId,
        reviewSha256: "a".repeat(64) }));
    await writeFile(join(lock, "transaction.json"), JSON.stringify({ format: "AXCAPMIGPUBLISHJOURNAL1", batchId,
        reviewSha256: "a".repeat(64), files: [
            { target: "validated/a.json", priorSha256: digest(priorA), nextSha256: digest(nextA) },
            { target: "validated/b.json", priorSha256: digest(priorB), nextSha256: digest(nextB) }
        ] }));
    return { root, batchId, lock, priorA, priorB, nextA, nextB, targetA, targetB };
}
test("migration recovery restores a swapped file without deleting an untouched original", async () => {
    const value = await interruptedFixture();
    try {
        await rename(value.targetA, `${value.targetA}.axiom-migration.bak`);
        await writeFile(value.targetA, value.nextA);
        const receipt = await recover(value.root, value.batchId);
        assert.equal(receipt.outcome, "rolled-back");
        assert.deepEqual(await readFile(value.targetA), value.priorA);
        assert.deepEqual(await readFile(value.targetB), value.priorB);
        await assert.rejects(readFile(join(value.lock, "owner.json")), /ENOENT/u);
    }
    finally {
        await rm(value.root, { recursive: true, force: true });
    }
});
test("migration recovery refuses unexplained bytes and retains the investigation lock", async () => {
    const value = await interruptedFixture();
    try {
        await writeFile(value.targetA, "unexplained\n");
        await assert.rejects(recover(value.root, value.batchId), /cannot be recovered|unexplained/u);
        assert.equal(JSON.parse(await readFile(join(value.lock, "owner.json"), "utf8")).batchId, value.batchId);
        assert.deepEqual(await readFile(value.targetB), value.priorB);
    }
    finally {
        await rm(value.root, { recursive: true, force: true });
    }
});
test("migration recovery finalizes a fully receipted transaction without rollback", async () => {
    const value = await interruptedFixture();
    try {
        await writeFile(value.targetA, value.nextA);
        await writeFile(value.targetB, value.nextB);
        const receiptDirectory = join(value.root, "capability-migrations", value.batchId);
        await mkdir(receiptDirectory, { recursive: true });
        await writeFile(join(receiptDirectory, "publication.json"), JSON.stringify({ format: "AXCAPMIGPUBLISH1",
            batchId: value.batchId, reviewSha256: "a".repeat(64), files: [
                { target: "validated/a.json", sha256: digest(value.nextA) },
                { target: "validated/b.json", sha256: digest(value.nextB) }
            ] }));
        const receipt = await recover(value.root, value.batchId);
        assert.equal(receipt.outcome, "committed");
        assert.deepEqual(await readFile(value.targetA), value.nextA);
        assert.deepEqual(await readFile(value.targetB), value.nextB);
    }
    finally {
        await rm(value.root, { recursive: true, force: true });
    }
});
test("migration recovery rejects traversal and duplicate journal targets before touching files", async () => {
    for (const target of ["../outside.json", "C:/outside.json"]) {
        const value = await interruptedFixture();
        try {
            const journalPath = join(value.lock, "transaction.json"), journal = JSON.parse(await readFile(journalPath, "utf8"));
            journal.files[0].target = target;
            await writeFile(journalPath, JSON.stringify(journal));
            await assert.rejects(recover(value.root, value.batchId), /target/u);
            assert.deepEqual(await readFile(value.targetA), value.priorA);
            assert.deepEqual(await readFile(value.targetB), value.priorB);
        }
        finally {
            await rm(value.root, { recursive: true, force: true });
        }
    }
    const value = await interruptedFixture();
    try {
        const journalPath = join(value.lock, "transaction.json"), journal = JSON.parse(await readFile(journalPath, "utf8"));
        journal.files[1].target = journal.files[0].target;
        await writeFile(journalPath, JSON.stringify(journal));
        await assert.rejects(recover(value.root, value.batchId), /invalid targets/u);
        assert.deepEqual(await readFile(value.targetA), value.priorA);
        assert.deepEqual(await readFile(value.targetB), value.priorB);
    }
    finally {
        await rm(value.root, { recursive: true, force: true });
    }
});
