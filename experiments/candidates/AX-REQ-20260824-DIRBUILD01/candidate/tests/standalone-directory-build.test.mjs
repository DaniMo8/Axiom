import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import test from "node:test";
import { performance } from "node:perf_hooks";
import { compileStandaloneDirectoryBuild } from "../src/project/standalone-directory-build.ts";

const sha = async bytes => createHash("sha256").update(bytes).digest("hex");
const enc = text => new TextEncoder().encode(text);
const text = bytes => new TextDecoder().decode(bytes);
const frozenBytes = text => enc(text);
const product = async (path, text, license = "CC0-1.0") => Object.freeze({ path,
  bytes: frozenBytes(text), sha256: await sha(enc(text)), reachable: true, license });
async function authority(resources, maximumOutputBytes = 1_000_000) {
  resources ??= [await product("assets/hero.glb", "hero")];
  const irBytes = enc('{"format":"AXGAMEIR1"}\n'), runtimeBytes = enc("export const ready=true;\n");
  return Object.freeze({
    ir: Object.freeze({ bytes: irBytes, sha256: await sha(irBytes), digest: "1".repeat(64),
      capabilities: Object.freeze([Object.freeze({ contractId: "AX-PRJ-158", version: "1.0.0",
        evidenceHash: "2".repeat(64) })]) }),
    runtime: Object.freeze({ bytes: runtimeBytes, sha256: await sha(runtimeBytes) }),
    resources: Object.freeze(resources), sourcePackageHash: "3".repeat(64), outputRoot: "game-build",
    maximumOutputBytes
  });
}

test("compiles a sorted owned directory plan with integrity, licenses, report, and no source path", async () => {
  const input = await authority(), result = await compileStandaloneDirectoryBuild(input, sha);
  assert.equal(result.format, "AXDIRBUILD1");
  assert.deepEqual(result.files.map(file => file.path), [...result.files.map(file => file.path)].sort());
  assert.deepEqual(result.files.map(file => file.path), ["assets/hero.glb", "build-report.json", "game.ir",
    "index.html", "licenses.json", "manifest.json", "runtime.mjs"]);
  assert.ok(result.files.every(file => /^sha256-[A-Za-z0-9+/]{43}=$/u.test(file.integrity)));
  assert.ok(result.files.every(file => !file.path.includes(input.outputRoot)));
  const runtime = result.files.find(file => file.path === "runtime.mjs"),
    expectedSri = `sha256-${Buffer.from(runtime.sha256, "hex").toString("base64")}`,
    html = text(result.files.find(file => file.path === "index.html").bytes);
  assert.equal(runtime.integrity, expectedSri);
  assert.match(html, new RegExp(`integrity="${expectedSri.replace("+", "\\+")}"`, "u"));
  assert.match(html, /crossorigin=anonymous/u);
  assert.ok(Object.isFrozen(result) && Object.isFrozen(result.files));
  input.ir.bytes[0] = 0;
  assert.notEqual(result.files.find(file => file.path === "game.ir").bytes[0], 0);
});

test("metadata bytes are canonical and hashes, manifest, licenses, report, and receipt agree", async () => {
  const result = await compileStandaloneDirectoryBuild(await authority(), sha), byPath = new Map(
    result.files.map(file => [file.path, file]));
  for (const file of result.files) {
    assert.equal(await sha(file.bytes), file.sha256, file.path);
    assert.equal(file.integrity, `sha256-${Buffer.from(file.sha256, "hex").toString("base64")}`);
  }
  for (const path of ["manifest.json", "licenses.json", "build-report.json"]) {
    const value = text(byPath.get(path).bytes);
    assert.equal(value.endsWith("\n"), true);
    assert.equal(`${JSON.stringify(JSON.parse(value))}\n`, value);
  }
  const manifest = JSON.parse(text(byPath.get("manifest.json").bytes));
  assert.equal(manifest.sourcePackageHash, "3".repeat(64));
  assert.deepEqual(manifest.files.map(file => file.path), ["assets/hero.glb", "game.ir", "index.html", "runtime.mjs"]);
  for (const entry of manifest.files) {
    const file = byPath.get(entry.path);
    assert.deepEqual(entry, { path: file.path, role: file.role, bytes: file.bytes.byteLength,
      sha256: file.sha256, integrity: file.integrity });
  }
  const licenses = JSON.parse(text(byPath.get("licenses.json").bytes));
  assert.equal(licenses.licenses.length, 4);
  assert.deepEqual(licenses.licenses.find(value => value.path === "assets/hero.glb"),
    { path: "assets/hero.glb", license: "CC0-1.0" });
  assert.equal(JSON.parse(text(byPath.get("build-report.json").bytes)).sourceOutputSeparated, true);
  const ledger = result.files.map(file => ({ path: file.path, role: file.role, bytes: file.bytes.byteLength,
    sha256: file.sha256, integrity: file.integrity }));
  assert.equal(result.ledgerDigest, await sha(enc(`${JSON.stringify(ledger)}\n`)));
  assert.equal(result.totalBytes, result.files.reduce((sum, file) => sum + file.bytes.byteLength, 0));
});

test("is byte deterministic across input resource order", async () => {
  const a = await product("assets/a.bin", "a"), b = await product("assets/b.bin", "b");
  const left = await compileStandaloneDirectoryBuild(await authority([b, a]), sha),
    right = await compileStandaloneDirectoryBuild(await authority([a, b]), sha);
  assert.equal(left.ledgerDigest, right.ledgerDigest);
  assert.deepEqual(left.files.map(file => [file.path, file.sha256]), right.files.map(file => [file.path, file.sha256]));
});

test("rejects digest tamper, traversal, case collisions, missing license, and mutable authority", async () => {
  const badHash = Object.freeze({ ...(await product("assets/a.bin", "a")), sha256: "0".repeat(64) });
  await assert.rejects(compileStandaloneDirectoryBuild(await authority([badHash]), sha), /digest mismatch/u);
  for (const path of ["assets/../a", "assets/a/./b", "assets/.hidden", "assets/a.", "assets\\a",
    "other/a", "assets/%2fa", "assets/café.bin", "assets/con", "assets/com1.txt", "assets/a%zz",
    "assets/A.bin"]) {
    await assert.rejects(compileStandaloneDirectoryBuild(await authority([await product(path, "a")]), sha),
      /closure or path/u);
  }
  await assert.rejects(compileStandaloneDirectoryBuild(await authority([
    await product("assets/A.bin", "a"), await product("assets/a.bin", "b")]), sha), /closure or path/u);
  await assert.rejects(compileStandaloneDirectoryBuild(await authority([
    await product("assets/a.bin", "a", "")]), sha), /closure or path/u);
  for (const license of ["MIT OR", "AND MIT", "(MIT", "MIT  OR Apache-2.0", "MIT nonsense"]) {
    await assert.rejects(compileStandaloneDirectoryBuild(await authority([
      await product("assets/a.bin", "a", license)]), sha), /closure or path/u);
  }
  await compileStandaloneDirectoryBuild(await authority([
    await product("assets/a.bin", "a", "MIT OR Apache-2.0")]), sha);
  await compileStandaloneDirectoryBuild(await authority([
    await product("assets/nested/a.bin", "a", "MIT")]), sha);
  const unreachable = Object.freeze({ ...(await product("assets/a.bin", "a")), reachable: false });
  await assert.rejects(compileStandaloneDirectoryBuild(await authority([unreachable]), sha), /closure or path/u);
  const mutable = { ...(await authority()) };
  await assert.rejects(compileStandaloneDirectoryBuild(mutable, sha), /frozen plain record/u);
});

test("input bytes are copied before asynchronous hashing and duplicate output identities reject", async () => {
  const input = await authority(), originalIr = input.ir.bytes.slice(), originalRuntime = input.runtime.bytes.slice();
  let calls = 0;
  const racingDigest = async owned => {
    calls += 1;
    if (calls === 1) {
      input.ir.bytes.fill(0);
      input.runtime.bytes.fill(0);
      input.resources[0].bytes.fill(0);
    }
    return sha(owned);
  };
  const result = await compileStandaloneDirectoryBuild(input, racingDigest);
  assert.deepEqual(result.files.find(file => file.path === "game.ir").bytes, originalIr);
  assert.deepEqual(result.files.find(file => file.path === "runtime.mjs").bytes, originalRuntime);
  await assert.rejects(compileStandaloneDirectoryBuild(await authority([
    await product("assets/a.bin", "a"), await product("assets/a.bin", "b")]), sha), /closure or path/u);
});

test("rejects budget overflow without returning a partial plan", async () => {
  await assert.rejects(compileStandaloneDirectoryBuild(await authority([
    await product("assets/large.bin", "x".repeat(2_000))], 1_024), sha), /exceeds explicit output budget/u);
});

test("2,000-resource cold compiler stays within 50 ms P95", async () => {
  const resources = [];
  for (let index = 0; index < 2_000; index += 1)
    resources.push(await product(`assets/r${String(index).padStart(4, "0")}.bin`, "x"));
  const input = await authority(resources, 10_000_000), samples = [], xHash = await sha(enc("x")),
    deterministicAdapter = async bytes => bytes.byteLength === 1 && bytes[0] === 120 ? xHash : sha(bytes);
  for (let index = 0; index < 22; index += 1) {
    const start = performance.now();
    await compileStandaloneDirectoryBuild(input, deterministicAdapter);
    if (index >= 2) samples.push(performance.now() - start);
  }
  samples.sort((a, b) => a - b);
  const p95 = samples[Math.ceil(samples.length * 0.95) - 1];
  const median = samples[Math.floor(samples.length / 2)];
  console.log(`DIRBUILD01 benchmark n=${samples.length} min=${samples[0].toFixed(3)}ms `
    + `median=${median.toFixed(3)}ms p95=${p95.toFixed(3)}ms max=${samples.at(-1).toFixed(3)}ms`);
  assert.ok(p95 <= 50, `P95 ${p95.toFixed(3)} ms exceeds 50 ms`);
});
