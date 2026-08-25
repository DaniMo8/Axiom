import assert from "node:assert/strict"; import { createHash } from "node:crypto"; import test from "node:test";
import { bindAggregateReleaseOwnerV3 as bind, inspectAggregateBindingOwnerV3 as inspectBinding,
  inspectAggregateReleaseOwnerV3 as inspect, issueAggregateReleaseOwnerV3 as issue } from "./aggregate-evidence-release-owner-v3.ts";
const rid = "019c5d94-8661-7c34-8b45-5508b52c67ec", pid = "019c5d94-8662-7c34-8b45-5508b52c67ec";
const digest = (bytes: Uint8Array) => createHash("sha256").update(bytes).digest("hex");
const file = (path: string, content = path) => { const bytes = new TextEncoder().encode(content);
  return Object.freeze({ path, sha256: digest(bytes), bytes }); };
const meta = ({ path, sha256 }: ReturnType<typeof file>) => ({ path, sha256 });
function row(contractId = "AX-AST-135", paths = ["dist/a"], changed = false) { const pFinal = file("publication/final.json"),
  pTemplate = file("publication/template.json"), outputInventory = Object.freeze(paths.map(path => file(path, changed ? "different" : path)));
  const evidenceBytes = new TextEncoder().encode(`${JSON.stringify({ pFinal: meta(pFinal), pTemplate: meta(pTemplate),
    outputInventory: outputInventory.map(meta) }, null, 2)}\n`);
  return Object.freeze({ contractId, releaseId: rid, pFinal, pTemplate, outputInventory,
    evidenceSha256: digest(evidenceBytes), evidenceBytes }); }
const input = (releases: unknown[]) => Object.freeze({ format: "AXCAPAGGLOAD1", releaseId: rid,
  releases: Object.freeze(releases) });
test("pins pretty newline canonical golden and retains zero source bytes", () => { const source = row(), owner = issue(input([source]));
  const expected = digest(new TextEncoder().encode(`${JSON.stringify({ releaseId: rid, releases: [{ contractId: source.contractId,
    releaseId: rid, pFinal: meta(source.pFinal), pTemplate: meta(source.pTemplate),
    outputInventory: source.outputInventory.map(meta), evidenceSha256: source.evidenceSha256 }] }, null, 2)}\n`));
  assert.equal(owner.aggregatePublicationSha256, expected); assert.equal(owner.retainedSourceBytes, 0);
  assert.equal(inspect(owner).retainedSourceBytes, 0); assert.ok(Object.isFrozen(inspect(owner).rows)); });
test("accepts exactly 4096 aggregate rows and rejects 4097", () => { const paths = Array.from({ length: 4096 }, (_, i) => `dist/${String(i).padStart(4, "0")}`);
  assert.equal(issue(input([row("AX-AST-135", paths)])).outputRowCount, 4096);
  assert.throws(() => issue(input([row("AX-AST-135", [...paths, "dist/z"])])), /count|4096/); });
test("allows identical shared cross-release output but rejects conflicting hash", () => { const a = row("AX-AST-135", ["dist/shared"]),
  b = row("AX-AST-136", ["dist/shared"]); assert.deepEqual([issue(input([a, b])).outputRowCount,
    issue(input([a, b])).uniqueOutputCount], [2, 1]);
  assert.throws(() => issue(input([a, row("AX-AST-136", ["dist/shared"], true)])), /conflict/); });
test("rejects portable path hazards", () => { for (const path of ["C:/x", "https://x", "x/CON", "x/end.", "x/end ",
  "x/../y", "x/\u202eevil", "x/e\u0301"]) assert.throws(() => issue(input([row("AX-AST-135", [path])])), /path/); });
test("rejects mutation mismatch, SharedArrayBuffer, subclasses and detached bytes", () => { const changed = row(); changed.pFinal.bytes[0] ^= 1;
  assert.throws(() => issue(input([changed])), /disagree/); const sharedBase = row();
  const shared = Object.freeze({ ...sharedBase, pFinal: Object.freeze({ ...sharedBase.pFinal,
    bytes: new Uint8Array(new SharedArrayBuffer(2)) as never }) });
  assert.throws(() => issue(input([shared])), /bytes/); class Evil extends Uint8Array {} const subBase = row();
  const subclass = Object.freeze({ ...subBase, pFinal: Object.freeze({ ...subBase.pFinal, bytes: new Evil([1]) as never }) });
  assert.throws(() => issue(input([subclass])), /bytes/); const detached = row();
  structuredClone(detached.pFinal.bytes, { transfer: [detached.pFinal.bytes.buffer] });
  assert.throws(() => issue(input([detached])), /bytes|detached/); });
test("getter-zero hostile input and nominal owners", () => { let calls = 0; const hostile = {} as Record<string, unknown>;
  Object.defineProperty(hostile, "format", { get() { calls++; return "AXCAPAGGLOAD1"; } }); Object.defineProperty(hostile, "releaseId", { value: rid });
  Object.defineProperty(hostile, "releases", { value: Object.freeze([row()]) });
  Object.freeze(hostile); assert.throws(() => issue(hostile), /accessor/); assert.equal(calls, 0);
  const owner = issue(input([row()])), binding = bind(owner, pid, 3);
  assert.equal(inspectBinding(binding).nextRevision, 4);
  assert.throws(() => bind({ ...owner }, pid, 3), /foreign/); });
test("rejects mutable records and arrays", () => {
  assert.throws(() => issue({ format: "AXCAPAGGLOAD1", releaseId: rid,
    releases: [row()] }), /shape|array/);
});
