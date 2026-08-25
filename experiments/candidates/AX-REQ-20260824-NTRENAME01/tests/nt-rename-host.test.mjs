import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { execFile } from "node:child_process";
import { link, mkdtemp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";
import { spawn } from "node:child_process";
import test, { after } from "node:test";

const execute = promisify(execFile), candidate = join(import.meta.dirname, ".."), project = join(candidate, "runtime", "native-host", "NtRenameHost.csproj");
const sha256 = value => createHash("sha256").update(value).digest("hex"), digest = "a".repeat(64);
const stamp = milliseconds => new Date(Date.now() + milliseconds).toISOString().replace("Z", "0000Z");
let built;
async function build() {
    if (built) return built;
    const root = await mkdtemp(join(tmpdir(), "axiom-ntrename-build-")), output = join(root, "out"), obj = join(root, "obj") + "/";
    const environment = { ...process.env, DOTNET_CLI_HOME: root, DOTNET_SKIP_FIRST_TIME_EXPERIENCE: "1", DOTNET_NOLOGO: "1" };
    await execute("dotnet", ["restore", project, "--locked-mode", `-p:BaseIntermediateOutputPath=${obj}`], { env: environment, timeout: 120000 });
    await execute("dotnet", ["build", project, "--no-restore", `-p:BaseIntermediateOutputPath=${obj}`, "-o", output],
        { env: environment, timeout: 120000 });
    built = { root, dll: join(output, "NtRenameHost.dll"), environment }; return built;
}
after(async () => { if (built) await rm(built.root, { recursive: true, force: true }); });
function host(value) {
    const child = spawn("dotnet", [value.dll], { env: value.environment, stdio: ["pipe", "pipe", "pipe"] }), pending = []; let buffer = "";
    child.stdout.setEncoding("utf8"); child.stdout.on("data", chunk => { buffer += chunk; for (;;) { const newline = buffer.indexOf("\n");
        if (newline < 0) break; const line = buffer.slice(0, newline); buffer = buffer.slice(newline + 1); pending.shift()?.(JSON.parse(line)); } });
    return { request(message) { return new Promise(resolve => { pending.push(resolve); child.stdin.write(`${JSON.stringify(message)}\n`); }); },
        close() { child.stdin.end(); return new Promise((resolve, reject) => {
            child.once("exit", code => code === 0 ? resolve() : reject(new Error(`host-exit:${code}`))); }); } };
}
async function session(worker, root, nonce = "client_nonce_1234") {
    const probe = await worker.request({ Format: "AXNTRENAMEROOTPROBE1", RootPath: root });
    return worker.request({ Format: "AXNTRENAMEHANDSHAKE1", RootPath: root, ClientNonce: nonce,
        ClaimedCandidateSha256: digest, ClaimedToolSha256: "b".repeat(64), ExpectedRootFileId: probe.RootFileId,
        ExpectedVolume: probe.VolumeExact, ExpiresAt: stamp(120000) });
}
async function acquire(worker, sessionValue, operation, staged = "stage.tmp", destination = "final.bin", prior = null, expiry = stamp(60000)) {
    return worker.request({ Format: "AXNTRENAMEACQUIRE2", SessionId: sessionValue.SessionId, OperationId: operation,
        StagedLeaf: staged, DestinationLeaf: destination, PriorSha256: prior, ExpiresAt: expiry });
}
async function publish(worker, sessionValue, authority, operation) {
    return worker.request({ Format: "AXNTRENAMEPUBLISH2", SessionId: sessionValue.SessionId, OperationId: operation, AuthorityId: authority.AuthorityId });
}
test("ABI oracle proves exact x64 variable-tail layout", async t => {
    if (process.platform !== "win32") return t.skip("Windows-only native experiment"); const worker = host(await build());
    const oracle = await worker.request({ Format: "AXNTRENAMEABI1" });
    assert.deepEqual([oracle.Architecture, oracle.Size, oracle.ReplaceOffset, oracle.RootOffset, oracle.LengthOffset,
        oracle.FileNameOffset, oracle.CreateInformationClass, oracle.RetainedPriorInformationClass,
        oracle.StagedNtOpenOptionValue], ["X64", 24, 0, 8, 16, 20, 10, 65, 2]); await worker.close();
});
test("status oracle preserves every stable and hostile unknown NTSTATUS classification", async t => {
    if (process.platform !== "win32") return t.skip("Windows-only native experiment"); const worker = host(await build());
    const cases = [["0x00000000", "success-pending-reconciliation"], ["0xc0000004", "information-length-mismatch"],
        ["0xc000000d", "invalid-native-parameter"], ["0xc0000022", "native-access-denied"],
        ["0xc00000d4", "cross-volume-refused"], ["0xc0000033", "invalid-object-name"],
        ["0xc0000035", "destination-collision"], ["0x00000103", "asynchronous-completion-unsupported"],
        ["0xdeadbeef", "unknown-ntstatus-refused"]];
    for (const [StatusHex, expected] of cases) assert.equal((await worker.request({ Format: "AXNTRENAMESTATUS1", StatusHex })).Classification, expected);
    for (const status of ["0xc000000f", "0xc0000034", "0xc000003a"])
        assert.equal((await worker.request({ Format: "AXNTRENAMESTATUS1", StatusHex: status })).OpenClassification, "documented-absence");
    assert.equal((await worker.request({ Format: "AXNTRENAMESTATUS1", StatusHex: "0xc0000022" })).OpenClassification,
        "failure-not-absence");
    assert.equal((await worker.request({ Format: "AXNTRENAMESTATUS1", StatusHex: "22" })).Code, "status-hex"); await worker.close();
});
test("full root identity mismatch refuses and expired sessions reap deterministically", async t => {
    if (process.platform !== "win32") return t.skip("Windows-only native experiment");
    const value = await build(), root = join(value.root, "root-fence"); await mkdir(root); await writeFile(join(root, "stage.tmp"), "x");
    const worker = host(value), probe = await worker.request({ Format: "AXNTRENAMEROOTPROBE1", RootPath: root });
    const base = { Format: "AXNTRENAMEHANDSHAKE1", RootPath: root, ClientNonce: "root_nonce_123456",
        ClaimedCandidateSha256: digest, ClaimedToolSha256: "b".repeat(64), ExpectedVolume: probe.VolumeExact };
    const mismatch = await worker.request({ ...base, ExpectedRootFileId: "0".repeat(32), ExpiresAt: stamp(60000) });
    assert.equal(mismatch.Code, "expected-root-identity");
    const opened = await worker.request({ ...base, ExpectedRootFileId: probe.RootFileId, ExpiresAt: stamp(150) });
    await new Promise(resolve => setTimeout(resolve, 250)); await worker.request({ Format: "AXNTRENAMEABI1" });
    const reaped = await acquire(worker, opened, "reaped-1"); await worker.close(); assert.equal(reaped.Code, "session");
});
test("handshake-bound retained root publishes staged object opened relative to root", async t => {
    if (process.platform !== "win32") return t.skip("Windows-only native experiment"); const value = await build(), root = join(value.root, "valid");
    await mkdir(root); const bytes = Buffer.from("next"); await writeFile(join(root, "stage.tmp"), bytes);
    const worker = host(value), opened = await session(worker, root);
    assert.equal(opened.Format, "AXNTRENAMESESSION1"); assert.equal(opened.Filesystem, "NTFS"); assert.equal(opened.DriveType, "fixed");
    const authority = await acquire(worker, opened, "valid-1"), receipt = await publish(worker, opened, authority, "valid-1"); await worker.close();
    assert.equal(receipt.State, "published"); assert.equal(receipt.NtStatus, "0x00000000"); assert.equal(receipt.IoStatus, "0x00000000");
    assert.equal(receipt.ClientNonce, "client_nonce_1234"); assert.equal(receipt.ClaimedCandidateSha256, digest);
    assert.equal(receipt.MutationAuthority, "none-experimental-oracle"); assert.equal(receipt.ProductionEligible, false);
    assert.equal(sha256(await readFile(join(root, "final.bin"))), sha256(bytes));
});
test("FileRenameInformationEx replaces while retaining prior identity/hash through reconciliation", async t => {
    if (process.platform !== "win32") return t.skip("Windows-only native experiment"); const value = await build(), root = join(value.root, "replace");
    await mkdir(root); await writeFile(join(root, "stage.tmp"), "next"); await writeFile(join(root, "final.bin"), "prior");
    const worker = host(value), opened = await session(worker, root, "replace_nonce_123");
    const authority = await acquire(worker, opened, "replace-1", "stage.tmp", "final.bin", sha256("prior"));
    const receipt = await publish(worker, opened, authority, "replace-1"); await worker.close();
    assert.equal(receipt.State, "published", JSON.stringify(receipt));
    assert.equal(receipt.NtStatus, "0x00000000"); assert.equal(receipt.IoStatus, "0x00000000");
    assert.equal(receipt.PriorSha256, sha256("prior")); assert.equal(receipt.StagedLink, null);
    assert.equal(await readFile(join(root, "final.bin"), "utf8"), "next");
});
test("exact schemas, duplicate operations, replay, and correlated errors fail closed", async t => {
    if (process.platform !== "win32") return t.skip("Windows-only native experiment"); const value = await build(), root = join(value.root, "schema");
    await mkdir(root); await writeFile(join(root, "a.tmp"), "a"); await writeFile(join(root, "b.tmp"), "b"); const worker = host(value);
    const extra = await worker.request({ Format: "AXNTRENAMEABI1", Extra: true }); assert.equal(extra.Code, "schema");
    const opened = await session(worker, root, "schema_nonce_1234"), first = await acquire(worker, opened, "same-op", "a.tmp", "a.bin");
    const duplicate = await acquire(worker, opened, "same-op", "b.tmp", "b.bin"); assert.equal(duplicate.OperationId, "same-op");
    assert.equal(duplicate.Code, "operation-capacity-or-duplicate"); const receipt = await publish(worker, opened, first, "same-op");
    const replay = await publish(worker, opened, first, "same-op");
    const consumed = await acquire(worker, opened, "same-op", "b.tmp", "b.bin"); await worker.close();
    assert.equal(receipt.State, "published"); assert.equal(consumed.Code, "operation-capacity-or-duplicate");
    assert.equal(replay.OperationId, "same-op"); assert.equal(replay.SessionId, opened.SessionId); assert.equal(replay.Code, "authority-or-replay");
});
test("staged race after acquisition consumes authority and preserves namespace evidence", async t => {
    if (process.platform !== "win32") return t.skip("Windows-only native experiment"); const value = await build(), root = join(value.root, "race");
    await mkdir(root); await writeFile(join(root, "stage.tmp"), "before"); const worker = host(value), opened = await session(worker, root, "race_nonce_12345");
    const authority = await acquire(worker, opened, "race-1"); await writeFile(join(root, "stage.tmp"), "attacker");
    const refused = await publish(worker, opened, authority, "race-1"), replay = await publish(worker, opened, authority, "race-1"); await worker.close();
    assert.equal(refused.Code, "stale-authority"); assert.equal(replay.Code, "authority-or-replay");
    assert.equal(await readFile(join(root, "stage.tmp"), "utf8"), "attacker");
});
test("hardlinks, expired authority, and shutdown are refused without fallback", async t => {
    if (process.platform !== "win32") return t.skip("Windows-only native experiment"); const value = await build(), root = join(value.root, "refuse");
    await mkdir(root); await writeFile(join(root, "linked.tmp"), "linked"); await link(join(root, "linked.tmp"), join(root, "alias.tmp"));
    await writeFile(join(root, "stage.tmp"), "expiry"); const worker = host(value), opened = await session(worker, root, "refuse_nonce_123");
    const linked = await acquire(worker, opened, "link-1", "linked.tmp", "linked.bin"); assert.equal(linked.Code, "identity-or-prior-fence");
    const expiring = await acquire(worker, opened, "expiry-1", "stage.tmp", "final.bin", null, stamp(150));
    await new Promise(resolve => setTimeout(resolve, 250));
    const expired = await publish(worker, opened, expiring, "expiry-1");
    assert.equal(expired.Code, "authority-or-replay");
    const shutdown = await worker.request({ Format: "AXNTRENAMESHUTDOWN1", SessionId: opened.SessionId });
    const after = await acquire(worker, opened, "after-1"); await worker.close(); assert.equal(shutdown.Status, "closed"); assert.equal(after.Code, "session");
});
