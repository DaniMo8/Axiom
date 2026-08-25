import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import test from "node:test";
import { bindAggregateReleaseOwnerV3, inspectAggregateReleaseOwnerV3,
  issueAggregateReleaseOwnerV3 }
  from "../0003/aggregate-evidence-release-owner-v3.ts";
import { activateAggregateReleaseOwnerV12, bindAggregateReleaseOwnerV12,
  inspectAggregateReleaseOwnerV12, inspectVerifiedReleaseBatchOwnerV12,
  issueVerifiedReleaseBatchOwnerV12 }
  from "./aggregate-evidence-release-owner-v12-profile.ts";

const releaseId = "019c5d94-8661-7c34-8b45-5508b52c67ec";
const projectId = "019c5d94-8662-7c34-8b45-5508b52c67ec";
const encoder = new TextEncoder();
const hash = (bytes: Uint8Array) =>
  createHash("sha256").update(bytes).digest("hex");
const file = (path: string, content = path) => {
  const bytes = encoder.encode(content);
  return Object.freeze({ path, sha256: hash(bytes), bytes });
};
const metadata = (value: ReturnType<typeof file>) =>
  ({ path: value.path, sha256: value.sha256 });
function row(contractId = "AX-AST-135", paths = ["dist/a"],
  content: ((path: string) => string) | null = null) {
  const pFinal = file(`${contractId}/final`);
  const pTemplate = file(`${contractId}/template`);
  const outputInventory = Object.freeze(paths.map(path =>
    file(path, content ? content(path) : path)));
  const evidenceBytes = encoder.encode(`${JSON.stringify({
    pFinal: metadata(pFinal), pTemplate: metadata(pTemplate),
    outputInventory: outputInventory.map(metadata)
  }, null, 2)}\n`);
  return Object.freeze({ contractId, releaseId, pFinal, pTemplate,
    outputInventory, evidenceSha256: hash(evidenceBytes), evidenceBytes });
}
const input = (rows: readonly unknown[]) => Object.freeze({
  format: "AXCAPAGGLOAD1", releaseId, releases: Object.freeze([...rows])
});
type Outcome = Readonly<{ ok: true; projection: unknown }> |
  Readonly<{ ok: false; name: string;
    category: string }>;
const category = (message: string) => {
  for (const token of ["shape", "array", "count", "identity", "unsorted",
    "path", "bytes", "digest", "conflict", "canonical", "4096",
    "disagree", "foreign", "binding", "accessor", "adorned"])
    if (message.includes(token)) return token;
  return message;
};
function capture(engine: "v3" | "v12", value: unknown): Outcome {
  try {
    if (engine === "v3") {
      const owner = issueAggregateReleaseOwnerV3(value);
      return Object.freeze({ ok: true,
        projection: inspectAggregateReleaseOwnerV3(owner) });
    }
    const batch = issueVerifiedReleaseBatchOwnerV12(value);
    assert.equal("aggregatePublicationSha256" in batch, false);
    assert.equal(inspectVerifiedReleaseBatchOwnerV12(batch).consumed, false);
    const owner = activateAggregateReleaseOwnerV12(batch);
    assert.equal(inspectVerifiedReleaseBatchOwnerV12(batch).consumed, true);
    return Object.freeze({ ok: true,
      projection: inspectAggregateReleaseOwnerV12(owner) });
  } catch (error) {
    assert.ok(error instanceof Error);
    return Object.freeze({ ok: false, name: error.constructor.name,
      category: category(error.message) });
  }
}
function parity(label: string, build: () => unknown) {
  const v3 = capture("v3", build());
  const v12 = capture("v12", build());
  const expectedAccepted = label.startsWith("accepted-") ||
    label === "non-zero-offset-view";
  assert.equal(v3.ok, expectedAccepted, `${label} v3 intended outcome`);
  assert.equal(v12.ok, expectedAccepted, `${label} v12 intended outcome`);
  assert.deepEqual(v12, v3, label);
}

test("accepted identity, Unicode, sharing, count, and ordering corpus", () => {
  const builders: readonly (() => unknown)[] = [
    () => input([row()]),
    () => input([row("AX-AST-135", ["dist/a", "dist/b"])]),
    () => input([row("AX-AST-135", ["dist/shared"]),
      row("AX-AST-136", ["dist/shared"])]),
    () => input([row("AX-AST-135", ["nested/é/Ａ"])]),
    () => input(Array.from({ length: 256 }, (_, index) =>
      row(`AX-AAA-${String(index).padStart(3, "0")}`,
        [`dist/${String(index).padStart(3, "0")}`]))),
    () => input([row("AX-AST-135", Array.from({ length: 4096 }, (_, index) =>
      `dist/${String(index).padStart(4, "0")}`))])
  ];
  builders.forEach((build, index) => parity(`accepted-${index}`, build));
});

test("literal external pretty-LF golden pins both accepted digests", () => {
  const expected = "b6fab2b244786943accf4e0c0c4f77e47006df3559460a54bd67ad88fa13d1ee";
  const v3 = capture("v3", input([row()]));
  const v12 = capture("v12", input([row()]));
  assert.equal(v3.ok, true);
  assert.equal(v12.ok, true);
  if (v3.ok && v12.ok) {
    assert.equal((v3.projection as { aggregatePublicationSha256: string })
      .aggregatePublicationSha256, expected);
    assert.equal((v12.projection as { aggregatePublicationSha256: string })
      .aggregatePublicationSha256, expected);
  }
});

test("root and release-array structural rejection corpus", () => {
  const builders: readonly (() => unknown)[] = [
    () => null, () => [],
    () => ({ format: "AXCAPAGGLOAD1", releaseId, releases: [row()] }),
    () => Object.freeze({ format: "wrong", releaseId,
      releases: Object.freeze([row()]) }),
    () => Object.freeze({ format: "AXCAPAGGLOAD1", releaseId: "bad",
      releases: Object.freeze([row()]) }),
    () => Object.freeze({ format: "AXCAPAGGLOAD1", releaseId,
      releases: Object.freeze([]) }),
    () => { const sparse: unknown[] = []; sparse.length = 1;
      Object.freeze(sparse); return Object.freeze({ format: "AXCAPAGGLOAD1",
        releaseId, releases: sparse }); },
    () => { const adorned = [row()]; Object.defineProperty(adorned, "extra",
      { value: true }); Object.freeze(adorned); return Object.freeze({
        format: "AXCAPAGGLOAD1", releaseId, releases: adorned }); },
    () => { const values = [row()]; Object.defineProperty(values,
      Symbol("hidden"), { value: true }); Object.freeze(values);
      return Object.freeze({ format: "AXCAPAGGLOAD1", releaseId,
        releases: values }); },
    () => input(Array.from({ length: 257 }, (_, index) =>
      row(`AX-AAA-${String(index).padStart(3, "0")}`)))
  ];
  builders.forEach((build, index) => parity(`root-${index}`, build));
});

test("release identity, ordering, and field rejection corpus", () => {
  const builders: readonly (() => unknown)[] = [
    () => input([row("bad")]),
    () => { const base = row(); return input([
      Object.freeze({ ...base, releaseId: projectId })]); },
    () => input([row("AX-AST-136"), row("AX-AST-135")]),
    () => input([row(), row()]),
    () => { const base = row(); return input([
      Object.freeze({ ...base, extra: true })]); },
    () => { const base = row(); return input([{ ...base }]); },
    () => { const base = row(); return input([Object.freeze({
      contractId: base.contractId, releaseId, pFinal: base.pFinal,
      pTemplate: base.pTemplate, outputInventory: base.outputInventory,
      evidenceSha256: base.evidenceSha256 })]); }
  ];
  builders.forEach((build, index) => parity(`release-${index}`, build));
});

test("portable path rejection corpus", () => {
  const paths = ["", "/root", "C:/x", "https://x", "x\\y", "x//y",
    "x/./y", "x/../y", "x/CON", "x/com1.txt", "x/end.", "x/end ",
    "x/\u0000", "x/\u0085", "x/\u202eevil", "x/\ufeff", "x/e\u0301",
    `x/${String.fromCharCode(0xd800)}`, "x/\ufdd0", "x/\ufffe"];
  paths.forEach((path, index) => parity(`path-${index}`,
    () => input([row("AX-AST-135", [path])])));
});

test("output order, collision, and count rejection corpus", () => {
  const builders: readonly (() => unknown)[] = [
    () => input([row("AX-AST-135", [])]),
    () => input([row("AX-AST-135", ["dist/b", "dist/a"])]),
    () => input([row("AX-AST-135", ["dist/a", "dist/a"])]),
    () => input([row("AX-AST-135", ["dist/shared"]),
      row("AX-AST-136", ["dist/shared"], () => "different")]),
    () => input([row("AX-AST-135", Array.from({ length: 4097 }, (_, index) =>
      `dist/${String(index).padStart(4, "0")}`))])
  ];
  builders.forEach((build, index) => parity(`output-${index}`, build));
});

test("artifact and evidence byte rejection corpus", () => {
  const mismatch = () => { const value = row(); value.pFinal.bytes[0] ^= 1;
    return input([value]); };
  const badHash = () => { const value = row(); return input([
    Object.freeze({ ...value, pFinal: Object.freeze({ ...value.pFinal,
      sha256: "b".repeat(64) }) })]); };
  const evidenceMismatch = () => { const value = row(); value.evidenceBytes[0] ^= 1;
    return input([value]); };
  const subclass = () => { class Foreign extends Uint8Array {}
    const value = row(); return input([Object.freeze({ ...value,
      pFinal: Object.freeze({ ...value.pFinal,
        bytes: new Foreign(value.pFinal.bytes) }) })]); };
  const shared = () => { const value = row(); const bytes =
    new Uint8Array(new SharedArrayBuffer(value.pFinal.bytes.length));
    return input([Object.freeze({ ...value, pFinal: Object.freeze({
      ...value.pFinal, bytes }) })]); };
  const detached = () => { const value = row(); structuredClone(
    value.pFinal.bytes, { transfer: [value.pFinal.bytes.buffer] });
    return input([value]); };
  [mismatch, badHash, evidenceMismatch, subclass, shared, detached]
    .forEach((build, index) => parity(`bytes-${index}`, build));
});

test("reference shape and non-output path rejection corpus", () => {
  const builders: readonly (() => unknown)[] = [
    () => { const value = row(); return input([Object.freeze({ ...value,
      pFinal: null })]); },
    () => { const value = row(); return input([Object.freeze({ ...value,
      pTemplate: { ...value.pTemplate } })]); },
    () => { const value = row(); return input([Object.freeze({ ...value,
      pFinal: Object.freeze({ ...value.pFinal, extra: true }) })]); },
    () => { const value = row(); return input([Object.freeze({ ...value,
      pFinal: Object.freeze({ ...value.pFinal, path: "C:/final" }) })]); },
    () => { const value = row(); return input([Object.freeze({ ...value,
      pTemplate: Object.freeze({ ...value.pTemplate, path: "x/CON" }) })]); }
  ];
  builders.forEach((build, index) => parity(`reference-${index}`, build));
});

test("canonical evidence byte-compatibility rejection corpus", () => {
  const transform = (change: (text: string) => string) => () => {
    const value = row();
    const changed = encoder.encode(change(new TextDecoder().decode(
      value.evidenceBytes)));
    return input([Object.freeze({ ...value, evidenceBytes: changed,
      evidenceSha256: hash(changed) })]);
  };
  const builders = [
    transform(text => JSON.stringify(JSON.parse(text))),
    transform(text => text.trimEnd()),
    transform(text => `${text}\n`),
    transform(text => text.replaceAll("\n", "\r\n")),
    transform(text => ` ${text}`),
    transform(text => `\ufeff${text}`),
    transform(text => text.replace(/^  /mu, " ")),
    transform(text => text.replace(/^  /mu, "    "))
  ];
  builders.forEach((build, index) => parity(`canonical-${index}`, build));
});

test("accepted storage views and property insertion order remain identical", () => {
  const offsetFixture = () => {
    const value = row();
    const backing = new Uint8Array(value.pFinal.bytes.length + 4);
    backing.set(value.pFinal.bytes, 2);
    const view = new Uint8Array(backing.buffer, 2, value.pFinal.bytes.length);
    const pFinal = Object.freeze({ path: value.pFinal.path,
      sha256: hash(view), bytes: view });
    return input([Object.freeze({ evidenceBytes: value.evidenceBytes,
      evidenceSha256: value.evidenceSha256,
      outputInventory: value.outputInventory, pTemplate: value.pTemplate,
      pFinal, releaseId: value.releaseId, contractId: value.contractId })]);
  };
  parity("non-zero-offset-view", offsetFixture);
});

test("getter-zero parity at root and dense-array boundaries", () => {
  for (const engine of ["v3", "v12"] as const) {
    let rootCalls = 0;
    const root = {} as Record<string, unknown>;
    Object.defineProperty(root, "format", {
      get() { rootCalls += 1; return "AXCAPAGGLOAD1"; }
    });
    Object.defineProperty(root, "releaseId", { value: releaseId });
    Object.defineProperty(root, "releases", {
      value: Object.freeze([row()])
    });
    Object.freeze(root);
    assert.equal(capture(engine, root).ok, false);
    assert.equal(rootCalls, 0);
    let arrayCalls = 0;
    const values = [row()];
    Object.defineProperty(values, "0", {
      get() { arrayCalls += 1; return row(); }
    });
    Object.freeze(values);
    assert.equal(capture(engine, Object.freeze({ format: "AXCAPAGGLOAD1",
      releaseId, releases: values })).ok, false);
    assert.equal(arrayCalls, 0);
  }
});

test("Project binding acceptance and rejection parity", () => {
  const v3 = issueAggregateReleaseOwnerV3(input([row()]));
  const v12 = activateAggregateReleaseOwnerV12(
    issueVerifiedReleaseBatchOwnerV12(input([row()])));
  assert.deepEqual(bindAggregateReleaseOwnerV12(v12, projectId, 4),
    bindAggregateReleaseOwnerV3(v3, projectId, 4));
  for (const [project, revision] of [["bad", 0], [projectId, -1],
    [projectId, 1.5], [projectId, Number.NaN],
    [projectId, Number.POSITIVE_INFINITY],
    [projectId, Number.MAX_SAFE_INTEGER]] as const) {
    const errors = [() => bindAggregateReleaseOwnerV3(v3, project, revision),
      () => bindAggregateReleaseOwnerV12(v12, project, revision)].map(call => {
      try { call(); return null; } catch (error) {
        assert.ok(error instanceof Error);
        return [error.constructor.name, category(error.message)];
      }
    });
    assert.deepEqual(errors[1], errors[0]);
  }
  assert.equal(bindAggregateReleaseOwnerV3(v3, projectId,
    Number.MAX_SAFE_INTEGER - 1).nextRevision, Number.MAX_SAFE_INTEGER);
  assert.equal(bindAggregateReleaseOwnerV12(v12, projectId,
    Number.MAX_SAFE_INTEGER - 1).nextRevision, Number.MAX_SAFE_INTEGER);
});












