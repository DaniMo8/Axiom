import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import test from "node:test";
import { bindAggregateEvidenceReleaseOwnerV2 as bind,
  inspectAggregateEvidenceBindingOwnerV2 as inspectBinding,
  inspectAggregateEvidenceReleaseOwnerV2 as inspectRelease,
  issueAggregateEvidenceReleaseOwnerV2 as issue } from "./aggregate-evidence-release-owner-v2.ts";

const releaseId = "019c5d94-8661-7c34-8b45-5508b52c67ec";
const projectId = "019c5d94-8662-7c34-8b45-5508b52c67ec";
const hash = (value: string) => createHash("sha256").update(value).digest("hex");
const canonical = (value: unknown): string => value === null || typeof value !== "object"
  ? JSON.stringify(value) : Array.isArray(value) ? `[${value.map(canonical).join(",")}]`
    : `{${Object.keys(value as object).sort().map((key) => `${JSON.stringify(key)}:${canonical(
      (value as Record<string, unknown>)[key])}`).join(",")}}`;
const ref = (path: string, text = path) => {
  const bytes = new TextEncoder().encode(text);
  return { path, sha256: createHash("sha256").update(bytes).digest("hex"), bytes };
};
function row(contractId = "AX-AST-135", paths = ["dist/a", "dist/b"]) {
  const pFinal = ref("publication/final.json"), pTemplate = ref("publication/template.json");
  const outputInventory = paths.map((outputPath) => ref(outputPath));
  const project = (value: ReturnType<typeof ref>) => ({ path: value.path,
    sha256: value.sha256 });
  const evidenceBytes = new TextEncoder().encode(canonical({ pFinal: project(pFinal),
    pTemplate: project(pTemplate), outputInventory: outputInventory.map(project) }));
  const evidenceSha256 = createHash("sha256").update(evidenceBytes).digest("hex");
  return { contractId, releaseId, pFinal, pTemplate, outputInventory,
    evidenceSha256, evidenceBytes };
}
const input = (rows: unknown[] = [row()]) => ({ format: "AXCAPAGGLOAD1", releaseId,
  releases: rows });

test("issues nominal release and binding owners with defensive inspection", () => {
  const release = issue(input()); const binding = bind(release, projectId, 4);
  assert.equal(binding.nextRevision, 5);
  assert.equal(inspectBinding(binding).releaseId, releaseId);
  const projection = inspectRelease(release);
  assert.ok(Object.isFrozen(projection)); assert.ok(Object.isFrozen(projection.releases));
  assert.throws(() => (projection.releases as unknown[]).push({}), TypeError);
});
test("rejects digest-shaped forged releases and bindings", () => {
  const release = issue(input());
  assert.throws(() => bind({ ...release }, projectId, 0), /foreign/);
  assert.throws(() => inspectRelease({ ...release }), /foreign/);
  const binding = bind(release, projectId, 0);
  assert.throws(() => inspectBinding({ ...binding }), /foreign/);
});
test("copies canonical input before caller mutation", () => {
  const source = input(), release = issue(source);
  source.releases[0] = row("AX-AST-136", ["changed"]);
  assert.equal(inspectRelease(release).releases[0]!.contractId, "AX-AST-135");
  assert.equal(inspectRelease(release).releases[0]!.outputInventory.length, 2);
});
test("recomputes every claimed file and evidence digest from owned bytes", () => {
  const badFile = row(); badFile.pFinal.sha256 = "b".repeat(64);
  assert.throws(() => issue(input([badFile])), /bytes disagree/);
  const badEvidence = row(); badEvidence.evidenceBytes[0] ^= 1;
  assert.throws(() => issue(input([badEvidence])), /canonical evidence/);
  const source = row(), release = issue(input([source]));
  source.pFinal.bytes[0] ^= 1; source.evidenceBytes[0] ^= 1;
  assert.equal(inspectRelease(release).releases[0]!.pFinal.sha256,
    hash("publication/final.json"));
});
test("rejects hostile accessors without invoking getters", () => {
  let calls = 0; const hostile = {} as Record<string, unknown>;
  Object.defineProperty(hostile, "format", { get() { calls += 1; return "AXCAPAGGLOAD1"; } });
  Object.defineProperty(hostile, "releaseId", { value: releaseId });
  Object.defineProperty(hostile, "releases", { value: [row()] });
  assert.throws(() => issue(hostile), /accessor/); assert.equal(calls, 0);
  const array = [row()]; Object.defineProperty(array, "0", {
    get() { calls += 1; return row(); }, configurable: true });
  assert.throws(() => issue(input(array as never[])), /accessor/); assert.equal(calls, 0);
});
test("uses code-unit order and requires unique sorted output paths", () => {
  assert.throws(() => issue(input([row("AX-AST-135", ["dist/b", "dist/a"])])),
    /code-unit sorted/);
  assert.throws(() => issue(input([row("AX-AST-135", ["dist/a", "dist/a"])])),
    /code-unit sorted/);
  const first = row("AX-AST-136", ["dist/z"]), second = row("AX-AST-135", ["dist/a"]);
  assert.throws(() => issue(input([first, second])), /unsorted release/);
});
test("rejects unsafe paths, extra fields, symbols and invalid revisions", () => {
  assert.throws(() => issue(input([row("AX-AST-135", ["../escape"])])), /path/);
  assert.throws(() => issue({ ...input(), extra: true }), /fields/);
  assert.throws(() => issue({ ...input(), [Symbol("hidden")]: true }), /shape/);
  const release = issue(input());
  assert.throws(() => bind(release, projectId, Number.MAX_SAFE_INTEGER), /invalid/);
});
