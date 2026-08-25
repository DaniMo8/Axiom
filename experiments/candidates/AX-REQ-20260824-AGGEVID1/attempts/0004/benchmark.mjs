import { spawnSync } from "node:child_process"; import { fileURLToPath } from "node:url";
const worker = fileURLToPath(new URL("./benchmark-worker.mjs", import.meta.url)), rows = [];
for (let i = 0; i < 30; i++) { const run = spawnSync(process.execPath, ["--experimental-strip-types", worker],
  { encoding: "utf8", windowsHide: true }); if (run.status) throw new Error(run.stderr); rows.push(JSON.parse(run.stdout)); }
const p95 = field => rows.map(row => row[field]).sort((a,b)=>a-b)[28];
if (new Set(rows.map(row=>row.digest)).size !== 1) throw new Error("nondeterministic");
console.log(JSON.stringify({ samples:30,releases:256,rows:4096,budgetInterpretation:"full-contracted-load",
  budgetMsP95:25,verifyP95Ms:p95("verifyMs"),composeP95Ms:p95("composeMs"),endToEndP95Ms:p95("endToEndMs"),
  composeDiagnostic:p95("composeMs")<=25?"within-budget-diagnostic":"over-budget-diagnostic",
  decision:p95("endToEndMs")<=25?"provisional-pass":"honest-full-load-fail",calibrated:false},null,2));
