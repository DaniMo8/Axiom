import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const workerUrl = new URL("./benchmark-worker.mjs", import.meta.url);
const worker = fileURLToPath(workerUrl), rows = [];
for (let sample = 0; sample < 30; sample += 1) {
  const run = spawnSync(process.execPath, ["--experimental-strip-types", worker], {
    encoding: "utf8",
    windowsHide: true,
  });
  if (run.status !== 0) throw new Error(run.stderr || `worker ${run.status}`);
  rows.push(JSON.parse(run.stdout));
}
const sorted = (field) => rows.map((row) => row[field]).sort((a, b) => a - b);
const p95 = (field) => sorted(field)[28];
if (new Set(rows.map((row) => row.inventoryId)).size !== 1)
  throw new Error("inventory identity is nondeterministic");
if (rows.some((row) => row.ledger.leases !== 0 || row.ledger.owners !== 0
  || row.ledger.readers !== 0)) throw new Error("ledger did not settle");
const sha = (url) => createHash("sha256").update(readFileSync(url)).digest("hex");
console.log(JSON.stringify({
  format: "AXIOM_PUBINV_BENCHMARK_V1",
  diagnosticOnly: true,
  integratedAggEvidGateComplete: false,
  samples: 30,
  freshProcessPerSample: true,
  releases: 256,
  outputRows: 4096,
  coldCreateP95Ms: p95("coldCreateMs"),
  consumeReleaseP95Ms: p95("consumeReleaseMs"),
  fullP95Ms: p95("fullMs"),
  deterministicInventoryId: rows[0].inventoryId,
  memoryEndpointP95: {
    rssDelta: p95("rssDelta"),
    heapDelta: p95("heapDelta"),
    externalDelta: p95("externalDelta"),
    arrayBuffersDelta: p95("arrayBuffersDelta"),
  },
  ledgerZero: true,
  hashes: {
    source: sha(new URL("../src/tooling/complete-publication-inventory-owner.ts", import.meta.url)),
    fixture: sha(new URL("./benchmark-fixture.ts", import.meta.url)),
    worker: sha(workerUrl),
    harness: sha(new URL("./benchmark.mjs", import.meta.url)),
  },
}, null, 2));
