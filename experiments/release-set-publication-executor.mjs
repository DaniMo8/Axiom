import { createHash, randomUUID } from "node:crypto";
import { access, lstat, mkdir, open, readFile, readdir, realpath, rename, rm, writeFile } from "node:fs/promises";
import { dirname, isAbsolute, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const HASH = /^[a-f0-9]{64}$/u, digest = value => createHash("sha256").update(value).digest("hex"),
canonical = value => Buffer.from(`${JSON.stringify(value, null, 2)}\n`), arguments_ = process.argv.slice(2),
valueOf = flag => arguments_[arguments_.indexOf(flag) + 1], root = resolve(valueOf("--workspace") ?? ""),
inputPath = valueOf("--input"), operation = valueOf("--operation") ?? "publish", interruptAt = valueOf("--interrupt-at");
const failAt = valueOf("--fail-at");
function relativePath(value, label) {
    if (typeof value !== "string" || isAbsolute(value) || value.includes("\\") || value.split("/").includes(".."))
        throw new RangeError(`${label} is not contained`);
    const target = resolve(root, value), relation = relative(root, target);
    if (relation === "" || relation === ".." || relation.startsWith(`..${sep}`)) throw new RangeError(`${label} escapes workspace`);
    return target;
}
function exact(value, keys, label) {
    if (value === null || typeof value !== "object" || Array.isArray(value)
        || Object.keys(value).sort().join("|") !== [...keys].sort().join("|")) throw new RangeError(`${label} is not canonical`);
}
async function rejectLinks(path) {
    const base = await realpath(root), relation = relative(base, path), parts = relation.split(sep); let cursor = base;
    for (const part of parts) {
        cursor = join(cursor, part);
        const state = await lstat(cursor).catch(error => error.code === "ENOENT" ? null : Promise.reject(error));
        if (state?.isSymbolicLink()) throw new RangeError("publication path traverses a symbolic link");
    }
}
async function exists(path) { return access(path).then(() => true, error => error.code === "ENOENT" ? false : Promise.reject(error)); }
async function syncFile(path) { const handle = await open(path, "r+"); try { await handle.sync(); } finally { await handle.close(); } }
async function syncDirectory(path) {
    const handle = await open(path, "r");
    try { await handle.sync().catch(error => {
        if (error.code !== "EPERM" || authority.durabilityPolicy !== "windows-file-fsync-directory-best-effort") throw error;
    }); } finally { await handle.close(); }
}
async function durableRename(source, destination) {
    await rename(source, destination); await syncDirectory(dirname(source));
    if (dirname(source) !== dirname(destination)) await syncDirectory(dirname(destination));
}
async function durableMkdir(path) {
    const missing = []; let cursor = path;
    while (!await exists(cursor)) { missing.push(cursor); cursor = dirname(cursor); }
    await mkdir(path, { recursive: true });
    for (const created of missing.reverse()) { await syncDirectory(created); await syncDirectory(dirname(created)); }
}
async function durableRemove(path, options = {}) {
    const parent = dirname(path); await rm(path, options); if (await exists(parent)) await syncDirectory(parent);
}
async function durableJson(path, value) {
    const temporary = `${path}.${randomUUID()}.tmp`; await writeFile(temporary, canonical(value), { flag: "wx" });
    await syncFile(temporary); await durableRename(temporary, path);
}
function boundary(name) { if (interruptAt === name) throw new Error(`AXIOM_SYNTHETIC_INTERRUPT:${name}`); }
const envelopePath = relativePath(inputPath, "experiment input"); await rejectLinks(envelopePath);
const envelopeBytes = await readFile(envelopePath), envelope = JSON.parse(envelopeBytes),
plan = envelope.plan, authority = envelope.authority, toolPath = fileURLToPath(import.meta.url), toolSha256 = digest(await readFile(toolPath)),
workspaceId = digest(Buffer.from(await realpath(root))), planSha256 = digest(canonical(plan)), expiry = Date.parse(authority?.expiresAt);
if (envelope.format !== "AXCAPRELEASESETEXECEXPERIMENT1" || plan?.format !== "AXCAPRELEASESETJOURNALPLAN1"
    || authority?.format !== "AXCAPRELEASESETEXECAUTH1" || authority.mutationAuthority !== "synthetic-publication"
    || authority.planSha256 !== planSha256 || authority.pFinalSha256 !== envelope.pFinalSha256
    || authority.toolSha256 !== toolSha256 || authority.workspaceId !== workspaceId || typeof authority.nonce !== "string"
    || !["strict-file-and-directory-fsync", "windows-file-fsync-directory-best-effort"].includes(authority.durabilityPolicy)
    || authority.platformAdapter !== "synthetic-node-no-handle-relative" || !HASH.test(authority.expectedJournalSha256)
    || authority.nonce.length < 16 || operation === "publish" && (!Number.isFinite(expiry) || expiry <= Date.now())
    || typeof envelope.operationId !== "string" || !Array.isArray(envelope.outputs))
    throw new RangeError("publication experiment envelope is invalid");
const { expectedJournalSha256: omittedJournalBinding, ...authorityBody } = authority,
authorityBodySha256 = digest(canonical(authorityBody));
const lock = relativePath(plan.lock.target, "publication lock"), ownerPath = join(lock, "owner.json"),
journalPath = join(lock, "transaction.json"), receipt = relativePath(plan.receiptTarget, "publication receipt");
async function preflight() {
    await rejectLinks(lock); await rejectLinks(receipt);
    const outputs = new Map(envelope.outputs.map(item => [item.target, item]));
    if (outputs.size !== plan.files.length) throw new RangeError("publication output set is incomplete");
    const rows = [];
    for (const file of plan.files) {
        const output = outputs.get(file.target), target = relativePath(file.target, "publication target");
        if (output === undefined || output.sha256 !== file.sha256 || !HASH.test(file.sha256)) throw new RangeError("publication output binding differs");
        const source = relativePath(output.source, "publication source"); await rejectLinks(target); await rejectLinks(source);
        const bytes = await readFile(source); if (digest(bytes) !== file.sha256) throw new RangeError("publication source is stale");
        const present = await exists(target), current = present ? digest(await readFile(target)) : null;
        if (file.priorSha256 === null ? present && current !== file.sha256 : !present || current !== file.priorSha256 && current !== file.sha256)
            throw new RangeError("publication target collision");
        const initialState = current === file.sha256 ? "initially-next" : current === null ? "created" : "replaced";
        rows.push({ ...file, source: output.source, currentSha256: current, initialState });
    }
    return rows;
}
async function publish() {
    await rejectLinks(lock); await mkdir(dirname(lock), { recursive: true }); await mkdir(lock); boundary("lock-acquired");
    let rows; try { rows = await preflight(); } catch (error) {
        await rm(lock, { recursive: true });
        const locks = dirname(lock), axiom = dirname(locks);
        if ((await readdir(locks)).length === 0) await rm(locks, { recursive: true });
        if ((await readdir(axiom)).length === 0) await rm(axiom, { recursive: true });
        throw error;
    }
    if (rows.every(row => row.initialState === "initially-next") && await exists(receipt)) {
        const receiptBytes = await readFile(receipt), priorReceipt = JSON.parse(receiptBytes);
        const expectedReceipt = { format: "AXCAPRELEASESETPUBLISHEXPERIMENT1", operationId: envelope.operationId,
            planSha256, pFinalSha256: envelope.pFinalSha256, authoritySha256: authorityBodySha256,
            journalSha256: authority.expectedJournalSha256 };
        if (!receiptBytes.equals(canonical(expectedReceipt)) || JSON.stringify(priorReceipt) !== JSON.stringify(expectedReceipt))
            throw new RangeError("publication receipt collision");
        await durableRemove(lock, { recursive: true }); return "already-published";
    }
    const journal = { format: "AXCAPRELEASESETJOURNALEXPERIMENT1", operationId: envelope.operationId,
        authoritySha256: authorityBodySha256, receipt: plan.receiptTarget,
        transitionRecords: "diagnostic-only-not-recovery-authority", files: rows }, journalSha256 = digest(canonical(journal));
    if (journalSha256 !== authority.expectedJournalSha256) {
        await durableRemove(lock, { recursive: true }); throw new RangeError("execution authority does not bind reconstructed journal");
    }
    await durableJson(ownerPath, { format: "AXCAPRELEASESETLOCKEXPERIMENT1", operationId: envelope.operationId,
        planSha256, pFinalSha256: envelope.pFinalSha256, toolSha256, workspaceId, nonce: authority.nonce, journalSha256 });
    boundary("owner-durable");
    const stage = join(lock, "staged"), backups = join(lock, "backups"), transitions = join(lock, "transitions");
    await mkdir(stage); await mkdir(backups); await mkdir(transitions);
    for (let index = 0; index < rows.length; index += 1) {
        const bytes = await readFile(relativePath(rows[index].source, "publication source")), staged = join(stage, `${index}.bin`);
        if (failAt === `stage-write:${index}`) throw new Error(`AXIOM_SYNTHETIC_DISK_FAILURE:stage-write:${index}`);
        await writeFile(staged, bytes, { flag: "wx" }); await syncFile(staged);
        if (digest(await readFile(staged)) !== rows[index].sha256) throw new RangeError("staged publication bytes changed");
        if (interruptAt === `mid-stage-file:${index}`) throw new Error(`AXIOM_SYNTHETIC_INTERRUPT:mid-stage-file:${index}`);
    }
    await syncDirectory(stage); boundary("outputs-staged");
    await durableJson(journalPath, journal); boundary("journal-durable");
    for (let index = 0; index < rows.length; index += 1) {
        const row = rows[index], target = relativePath(row.target, "publication target"); await durableMkdir(dirname(target));
        if (row.currentSha256 === row.sha256) continue;
        if (await exists(target)) await durableRename(target, join(backups, `${index}.bin`));
        await durableJson(join(transitions, `${index}-backup.json`), { format: "AXCAPFILETRANSITION1", index,
            state: row.initialState === "replaced" ? "backup-durable" : "create-confirmed" });
        if (interruptAt === `after-backup:${index}`) throw new Error(`AXIOM_SYNTHETIC_INTERRUPT:after-backup:${index}`);
        if (interruptAt === `mid-target-rename:${index}`) throw new Error(`AXIOM_SYNTHETIC_INTERRUPT:mid-target-rename:${index}`);
        await durableRename(join(stage, `${index}.bin`), target);
        await durableJson(join(transitions, `${index}-install.json`), { format: "AXCAPFILETRANSITION1", index,
            state: "next-installed", sha256: row.sha256 });
        if (interruptAt === `after-install:${index}`) throw new Error(`AXIOM_SYNTHETIC_INTERRUPT:after-install:${index}`);
    }
    boundary("targets-replaced");
    for (const row of rows) if (digest(await readFile(relativePath(row.target, "publication target"))) !== row.sha256)
        throw new RangeError("published output verification failed");
    boundary("outputs-reverified");
    const receiptBody = { format: "AXCAPRELEASESETPUBLISHEXPERIMENT1", operationId: envelope.operationId,
        planSha256, pFinalSha256: envelope.pFinalSha256, authoritySha256: authorityBodySha256, journalSha256 };
    if (await exists(receipt)) {
        if (!(await readFile(receipt)).equals(canonical(receiptBody))) throw new RangeError("publication receipt collision");
    } else { await durableMkdir(dirname(receipt)); await durableJson(receipt, receiptBody); }
    boundary("receipt-renamed");
    for (let index = 0; index < rows.length; index += 1) {
        await durableJson(join(transitions, `${index}-cleanup.json`), { format: "AXCAPFILETRANSITION1", index,
            state: "backup-cleaned" });
        if (interruptAt === `cleanup:${index}`) throw new Error(`AXIOM_SYNTHETIC_INTERRUPT:cleanup:${index}`);
    }
    await durableRemove(backups, { recursive: true }); boundary("backups-removed");
    await durableRemove(lock, { recursive: true }); boundary("lock-removed"); return "published";
}
async function recover() {
    await rejectLinks(lock); await rejectLinks(receipt);
    if (!await exists(lock)) return "already-clean";
    const entries = await readdir(lock);
    if (!entries.includes("owner.json")) {
        if (entries.length !== 0) throw new RangeError("ownerless publication lock is foreign");
        await durableRemove(lock, { recursive: true }); return "orphan-lock-removed";
    }
    await rejectLinks(ownerPath); const ownerBytes = await readFile(ownerPath), owner = JSON.parse(ownerBytes);
    exact(owner, ["format", "operationId", "planSha256", "pFinalSha256", "toolSha256", "workspaceId", "nonce", "journalSha256"],
        "publication owner");
    const expectedOwner = { format: "AXCAPRELEASESETLOCKEXPERIMENT1", operationId: envelope.operationId, planSha256,
        pFinalSha256: envelope.pFinalSha256, toolSha256, workspaceId, nonce: authority.nonce,
        journalSha256: authority.expectedJournalSha256 };
    if (!ownerBytes.equals(canonical(expectedOwner)) || JSON.stringify(owner) !== JSON.stringify(expectedOwner))
        throw new RangeError("publication lock is foreign");
    if (!entries.includes("transaction.json")) { await durableRemove(lock, { recursive: true }); return "pre-journal-cleaned"; }
    await rejectLinks(journalPath); const journalBytes = await readFile(journalPath), journal = JSON.parse(journalBytes);
    exact(journal, ["format", "operationId", "authoritySha256", "receipt", "transitionRecords", "files"], "publication journal");
    if (!journalBytes.equals(canonical(journal)) || digest(journalBytes) !== owner.journalSha256
        || owner.journalSha256 !== authority.expectedJournalSha256 || journal.operationId !== envelope.operationId
        || journal.authoritySha256 !== authorityBodySha256) throw new RangeError("publication journal authority is invalid");
    const exactNext = await Promise.all(journal.files.map(async row =>
        await exists(relativePath(row.target, "recovery target"))
            && digest(await readFile(relativePath(row.target, "recovery target"))) === row.sha256));
    if (exactNext.every(Boolean) && await exists(receipt)) {
        await rejectLinks(receipt); const receiptBytes = await readFile(receipt), receiptValue = JSON.parse(receiptBytes);
        const expectedReceipt = { format: "AXCAPRELEASESETPUBLISHEXPERIMENT1", operationId: envelope.operationId,
            planSha256, pFinalSha256: envelope.pFinalSha256, authoritySha256: authorityBodySha256,
            journalSha256: owner.journalSha256 };
        if (!receiptBytes.equals(canonical(expectedReceipt)) || JSON.stringify(receiptValue) !== JSON.stringify(expectedReceipt))
            throw new RangeError("publication receipt authority is invalid");
        await durableRemove(lock, { recursive: true }); return "rolled-forward";
    }
    for (let index = journal.files.length - 1; index >= 0; index -= 1) {
        const row = journal.files[index], target = relativePath(row.target, "recovery target"), backup = join(lock, "backups", `${index}.bin`),
        present = await exists(target); await rejectLinks(target); await rejectLinks(backup);
        const current = present ? digest(await readFile(target)) : null;
        if (current !== null && current !== row.sha256 && current !== row.priorSha256) throw new RangeError("foreign recovery target retains lock");
        if (current === row.sha256 && row.initialState !== "initially-next") await durableRemove(target);
        if (await exists(backup)) await durableRename(backup, target);
    }
    await durableRemove(lock, { recursive: true }); return "rolled-back";
}
const status = operation === "publish" ? await publish() : operation === "recover" ? await recover()
    : (() => { throw new RangeError("experiment operation is invalid"); })();
console.log(JSON.stringify({ format: "AXCAPRELEASESETEXECRESULT1", status }));
