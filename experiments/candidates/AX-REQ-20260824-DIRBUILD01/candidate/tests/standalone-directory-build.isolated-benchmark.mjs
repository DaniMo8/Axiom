import { createHash } from "node:crypto";
import { spawnSync } from "node:child_process";
import { performance } from "node:perf_hooks";
import { fileURLToPath } from "node:url";
import { compileStandaloneDirectoryBuild } from "../src/project/standalone-directory-build.ts";

const sha = async bytes => createHash("sha256").update(bytes).digest("hex");
const enc = text => new TextEncoder().encode(text);
const percentile = (values, fraction) => [...values].sort((a, b) => a - b)[Math.ceil(values.length * fraction) - 1];

async function makeAuthority() {
  const one = enc("x"), oneHash = await sha(one), resources = [];
  for (let index = 0; index < 2_000; index += 1) resources.push(Object.freeze({
    path: `assets/r${String(index).padStart(4, "0")}.bin`, bytes: one.slice(), sha256: oneHash,
    reachable: true, license: "CC0-1.0"
  }));
  const irBytes = enc('{"format":"AXGAMEIR1"}\n'), runtimeBytes = enc("export const ready=true;\n");
  return { one, oneHash, input: Object.freeze({
    ir: Object.freeze({ bytes: irBytes, sha256: await sha(irBytes), digest: "1".repeat(64),
      capabilities: Object.freeze([Object.freeze({ contractId: "AX-PRJ-158", version: "1.0.0",
        evidenceHash: "2".repeat(64) })]) }),
    runtime: Object.freeze({ bytes: runtimeBytes, sha256: await sha(runtimeBytes) }),
    resources: Object.freeze(resources), sourcePackageHash: "3".repeat(64), outputRoot: "game-build",
    maximumOutputBytes: 10_000_000
  }) };
}

if (process.argv.includes("--child")) {
  const { input, one, oneHash } = await makeAuthority();
  const deterministic = async bytes => bytes.byteLength === 1 && bytes[0] === 120 ? oneHash : sha(bytes);
  await compileStandaloneDirectoryBuild(input, deterministic);
  await compileStandaloneDirectoryBuild(input, sha);
  let started = performance.now();
  await compileStandaloneDirectoryBuild(input, deterministic);
  const deterministicMs = performance.now() - started;
  started = performance.now();
  await compileStandaloneDirectoryBuild(input, sha);
  const realShaMs = performance.now() - started;
  started = performance.now();
  for (let index = 0; index < 2_006; index += 1) await sha(one);
  const isolatedShaCallsMs = performance.now() - started;
  process.stdout.write(JSON.stringify({ deterministicMs, realShaMs, isolatedShaCallsMs }));
} else {
  const file = fileURLToPath(import.meta.url), samples = [];
  for (let index = 0; index < 30; index += 1) {
    const child = spawnSync(process.execPath, [file, "--child"], { encoding: "utf8", timeout: 30_000 });
    if (child.status !== 0) throw new Error(child.stderr || `benchmark child ${index} failed`);
    samples.push(JSON.parse(child.stdout));
  }
  const summarize = key => ({ minimum: Math.min(...samples.map(value => value[key])),
    p50: percentile(samples.map(value => value[key]), 0.5),
    p95: percentile(samples.map(value => value[key]), 0.95),
    maximum: Math.max(...samples.map(value => value[key])) });
  process.stdout.write(`${JSON.stringify({ format: "AXDIRBUILD-BENCH2", processIsolatedSamples: samples.length,
    node: process.version, platform: `${process.platform}-${process.arch}`, measurementsMs: {
      deterministicCompiler: summarize("deterministicMs"), realShaCompiler: summarize("realShaMs"),
      isolated2006ShaCalls: summarize("isolatedShaCallsMs") }, raw: samples }, null, 2)}\n`);
}
