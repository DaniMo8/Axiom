import { createHash } from "node:crypto";
import { access, readFile, rename, rm } from "node:fs/promises";
import { isAbsolute, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
const sha256 = value => createHash("sha256").update(value).digest("hex");
const exists = async (path) => access(path).then(() => true, error => error?.code === "ENOENT" ? false : Promise.reject(error));
const readJson = async (path) => JSON.parse(await readFile(path, "utf8"));
function contained(root, value) {
    if (typeof value !== "string" || value.length < 1 || value.length > 512 || isAbsolute(value)
        || value.split(/[\\/]/u).includes(".."))
        throw new RangeError("capability migration publication journal target is invalid");
    const path = resolve(root, value), relation = relative(root, path);
    if (relation === "" || relation.startsWith(`..${sep}`) || relation === ".." || isAbsolute(relation))
        throw new RangeError("capability migration publication journal target escapes the workspace");
    return path;
}
async function recoverCapabilityMigrationPublication(root, expectedBatchId) {
    const lockPath = join(root,
    ".axiom", "locks", "capability-publication.lock"), ownerPath = join(lockPath, "owner.json"), journalPath = join(lockPath, "transaction.json");
    if (!await exists(lockPath))
        throw new RangeError("no interrupted capability publication exists");
    const owner = await readJson(ownerPath), journal = await readJson(journalPath);
    if (owner.format !== "AXCAPMIGPUBLISHLOCK1" || journal.format !== "AXCAPMIGPUBLISHJOURNAL1"
        || owner.batchId !== journal.batchId || owner.reviewSha256 !== journal.reviewSha256)
        throw new RangeError("capability migration publication lock is malformed or mismatched");
    if (expectedBatchId !== undefined && expectedBatchId !== owner.batchId)
        throw new RangeError("capability migration publication batch does not match the active lock");
    if (!Array.isArray(journal.files) || journal.files.length < 1
        || new Set(journal.files.map(file => file.target)).size !== journal.files.length)
        throw new RangeError("capability migration publication journal has invalid targets");
    for (const file of journal.files) {
        contained(root, file.target);
        if (!/^[a-f0-9]{64}$/u.test(file.nextSha256)
            || file.priorSha256 !== null && !/^[a-f0-9]{64}$/u.test(file.priorSha256))
            throw new RangeError("capability migration publication journal has invalid hashes");
    }
    const receiptPath = join(root, "capability-migrations", owner.batchId, "publication.json");
    if (await exists(receiptPath)) {
        const receiptBytes = await readFile(receiptPath), receipt = JSON.parse(receiptBytes.toString("utf8"));
        if (receipt.format !== "AXCAPMIGPUBLISH1" || receipt.batchId !== owner.batchId
            || receipt.reviewSha256 !== owner.reviewSha256)
            throw new RangeError("capability migration publication receipt conflicts with the active lock");
        const receiptFiles = new Map(receipt.files?.map(file => [file.target, file.sha256]));
        for (const file of journal.files) {
            const target = contained(root, file.target);
            if (receiptFiles.get(file.target) !== file.nextSha256 || !await exists(target)
                || sha256(await readFile(target)) !== file.nextSha256)
                throw new RangeError(`committed capability migration file is stale: ${file.target}`);
            await rm(`${target}.axiom-migration.tmp`, { force: true });
            await rm(`${target}.axiom-migration.bak`, { force: true });
        }
        await rm(lockPath, { recursive: true });
        return { format: "AXCAPMIGRECOVER1", batchId: owner.batchId, outcome: "committed",
            publicationReceiptSha256: sha256(receiptBytes), fileCount: journal.files.length };
    }
    for (const file of [...journal.files].reverse()) {
        const target = contained(root, file.target), backup = `${target}.axiom-migration.bak`, temporary = `${target}.axiom-migration.tmp`, targetExists = await exists(target), backupExists = await exists(backup), temporaryExists = await exists(temporary);
        if (temporaryExists && sha256(await readFile(temporary)) !== file.nextSha256)
            throw new RangeError(`temporary capability migration file is unexplained: ${file.target}`);
        if (file.priorSha256 === null) {
            if (backupExists)
                throw new RangeError(`unexpected capability migration backup exists: ${file.target}`);
            if (targetExists && sha256(await readFile(target)) !== file.nextSha256)
                throw new RangeError(`uncommitted capability migration file is unexplained: ${file.target}`);
            if (targetExists)
                await rm(target);
        }
        else if (backupExists) {
            if (sha256(await readFile(backup)) !== file.priorSha256)
                throw new RangeError(`capability migration backup is stale: ${file.target}`);
            if (targetExists && sha256(await readFile(target)) !== file.nextSha256)
                throw new RangeError(`interrupted capability migration target is unexplained: ${file.target}`);
            if (targetExists)
                await rm(target);
            await rename(backup, target);
        }
        else if (!targetExists || sha256(await readFile(target)) !== file.priorSha256)
            throw new RangeError(`prior capability migration file cannot be recovered: ${file.target}`);
        await rm(temporary, { force: true });
    }
    await rm(lockPath, { recursive: true });
    return { format: "AXCAPMIGRECOVER1", batchId: owner.batchId, outcome: "rolled-back", fileCount: journal.files.length };
}
const invoked = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (invoked) {
    const root = process.argv[3] === undefined ? resolve(fileURLToPath(new URL("..",
    import.meta.url))) : resolve(process.argv[3]), receipt = await recoverCapabilityMigrationPublication(root, process.argv[2]);
    console.log(JSON.stringify(receipt, null, 2));
}
