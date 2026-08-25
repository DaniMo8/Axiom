import assert from "node:assert/strict"; import { createHash } from "node:crypto"; import test from "node:test";
import { createAggregateEvidenceOwnerFactoryV4 } from "./aggregate-evidence-owner-factory-v4.ts";
const rid = "019c5d94-8661-7c34-8b45-5508b52c67ec", enc = new TextEncoder();
const hash = (bytes: Uint8Array) => createHash("sha256").update(bytes).digest("hex");
const file = (path: string, content = path) => { const bytes = enc.encode(content);
  return Object.freeze({ path, sha256: hash(bytes), bytes }); };
const meta = (value: ReturnType<typeof file>) => ({ path: value.path, sha256: value.sha256 });
function row(contractId = "AX-AST-135", path = "dist/a", content = path) { const pFinal = file("p/final"),
  pTemplate = file("p/template"), outputInventory = Object.freeze([file(path, content)]);
  const evidenceBytes = enc.encode(`${JSON.stringify({ pFinal: meta(pFinal), pTemplate: meta(pTemplate),
    outputInventory: outputInventory.map(meta) }, null, 2)}\n`);
  return Object.freeze({ contractId, releaseId: rid, pFinal, pTemplate, outputInventory,
    evidenceSha256: hash(evidenceBytes), evidenceBytes }); }
test("separates byte verification from authentic-owner-only composition", () => { const factory = createAggregateEvidenceOwnerFactoryV4();
  const chain = factory.issuePublicationReleaseChain(row()), aggregate = factory.composeAggregateRelease(Object.freeze([chain]));
  assert.equal(aggregate.outputRowCount, 1); assert.equal(aggregate.retainedSourceBytes, 0);
  assert.equal(factory.inspectPublicationReleaseChain(chain).consumed, true);
  assert.ok(Object.isFrozen(factory.inspectAggregateRelease(aggregate).rows)); });
test("rejects forged wrong-factory and replayed chain owners", () => { const first = createAggregateEvidenceOwnerFactoryV4(),
  second = createAggregateEvidenceOwnerFactoryV4(), chain = first.issuePublicationReleaseChain(row());
  assert.throws(() => second.composeAggregateRelease(Object.freeze([chain])), /foreign/);
  assert.throws(() => first.composeAggregateRelease(Object.freeze([{ ...chain }])), /foreign/);
  first.composeAggregateRelease(Object.freeze([chain]));
  assert.throws(() => first.composeAggregateRelease(Object.freeze([chain])), /replayed/); });
test("rejects mixed releases and cross-chain path conflicts", () => { const factory = createAggregateEvidenceOwnerFactoryV4(),
  a = factory.issuePublicationReleaseChain(row("AX-AST-135", "dist/shared", "a")),
  b = factory.issuePublicationReleaseChain(row("AX-AST-136", "dist/shared", "b"));
  assert.throws(() => factory.composeAggregateRelease(Object.freeze([a, b])), /conflict/);
  const foreign = Object.freeze({ ...row("AX-AST-136"), releaseId: "019c5d94-8663-7c34-8b45-5508b52c67ec" });
  const c = factory.issuePublicationReleaseChain(foreign);
  assert.throws(() => factory.composeAggregateRelease(Object.freeze([a, c])), /mixed/); });
test("aggregate composition accepts no raw rows or digest callbacks", () => { const factory = createAggregateEvidenceOwnerFactoryV4();
  assert.throws(() => factory.composeAggregateRelease(Object.freeze([row()])), /foreign/);
  assert.equal(Object.keys(factory).includes("register"), false); });
