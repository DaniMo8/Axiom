import assert from "node:assert/strict";
import test from "node:test";
import { commitAssetValidationEvidence, copyAssetValidationEvidence, createAssetValidationEvidenceAuthority,
decodeAssetValidationEvidence, destroyAssetValidationEvidenceAuthority, encodeAssetValidationEvidence, replaceAssetValidationEvidence,
resolveCurrentAssetValidationEvidence, type AssetValidationEvidenceRecord } from "../src/assets/asset-validation-evidence.ts";
import { createProjectIdGenerator } from "../src/project/project-identity.ts";
import { closeProjectWorkspace,
commitWorkspaceAssetValidationEvidence, copyWorkspaceAssetValidationEvidence, createProjectWorkspace } from "../src/project/project-workspace.ts";
const record = (digit: string, outcome: "valid" | "warning" | "invalid" = "valid"): AssetValidationEvidenceRecord => Object.freeze({
    assetId: digit.repeat(32), sourceHash: digit.repeat(64), artifactKey: (digit === "a" ? "b" : "a").repeat(64),
    validatorId: "AX-AST-020", validatorVersion: "1.0.0", outcome,
    diagnostics: Object.freeze(outcome === "valid" ? [] : [Object.freeze({ code: "GLB_WARNING", message: "Review this asset." })])
});
test("AX-AST-119–126 commit, resolve, canonicalize, replace, and destroy exact evidence", () => {
    const owner = createAssetValidationEvidenceAuthority(), receipt = commitAssetValidationEvidence(owner, 0, Object.freeze([record("a", "warning")]));
    assert.deepEqual(receipt.changedAssetIds, ["a".repeat(32)]);
    assert.equal(resolveCurrentAssetValidationEvidence(owner, "a".repeat(32), "a".repeat(64), "b".repeat(64))?.outcome, "warning");
    assert.equal(resolveCurrentAssetValidationEvidence(owner, "a".repeat(32), "c".repeat(64), "b".repeat(64)), null);
    const bytes = encodeAssetValidationEvidence(copyAssetValidationEvidence(owner)),
    decoded = decodeAssetValidationEvidence(bytes), replacement = createAssetValidationEvidenceAuthority();
    replaceAssetValidationEvidence(replacement, decoded);
    assert.deepEqual(copyAssetValidationEvidence(replacement), decoded);
    destroyAssetValidationEvidenceAuthority(owner);
    destroyAssetValidationEvidenceAuthority(owner);
    assert.throws(() => copyAssetValidationEvidence(owner), /closed/u);
    destroyAssetValidationEvidenceAuthority(replacement);
});
test("AX-AST-120/124 reject stale, duplicate, accessor, and noncanonical evidence without publication", () => {
    const owner = createAssetValidationEvidenceAuthority();
    commitAssetValidationEvidence(owner, 0, Object.freeze([record("a")]));
    assert.throws(() => commitAssetValidationEvidence(owner, 0, Object.freeze([record("b")])), /stale/u);
    assert.equal(owner.recordCount, 1);
    const hostile = Object.freeze(Object.defineProperty({}, "assetId", { get: () => "b".repeat(32) })) as AssetValidationEvidenceRecord;
    assert.throws(() => commitAssetValidationEvidence(owner, 1, Object.freeze([hostile])), /accessors|invalid/u);
    const canonical = encodeAssetValidationEvidence(copyAssetValidationEvidence(owner)), padded = new Uint8Array(canonical.length + 1);
    padded.set(canonical);
    padded[padded.length - 1] = 32;
    assert.throws(() => decodeAssetValidationEvidence(padded));
    assert.equal(owner.recordCount, 1);
    destroyAssetValidationEvidenceAuthority(owner);
});
test("AX-AST-120/121 own maximum batches, sort snapshots, and reject duplicates atomically", () => {
    const owner = createAssetValidationEvidenceAuthority(), records = Object.freeze(Array.from({ length: 4096 }, (_, index) => {
        const digit = index.toString(16).padStart(32, "0");
        return Object.freeze({ assetId: digit, sourceHash: "a".repeat(64), artifactKey: "b".repeat(64),
            validatorId: "AX-AST-020", validatorVersion: "1.0.0", outcome: "valid" as const, diagnostics: Object.freeze([]) });
    }).reverse());
    const receipt = commitAssetValidationEvidence(owner, 0, records), snapshot = copyAssetValidationEvidence(owner);
    assert.equal(receipt.changedAssetIds.length, 4096);
    assert.equal(snapshot.records.length, 4096);
    assert.equal(snapshot.records[0]?.assetId, "0".repeat(32));
    assert.ok(Object.isFrozen(snapshot.records));
    assert.throws(() => commitAssetValidationEvidence(owner, 1, Object.freeze([records[0]!, records[0]!])), /duplicated|invalid/u);
    assert.equal(owner.revision, 1);
    assert.equal(owner.recordCount, 4096);
    destroyAssetValidationEvidenceAuthority(owner);
});
test("AX-AST-123–125 preserve canonical bytes and replacement failure atomicity", () => {
    const owner = createAssetValidationEvidenceAuthority(), first = record("a", "warning"), second = record("b", "invalid");
    commitAssetValidationEvidence(owner, 0, Object.freeze([second, first]));
    const snapshot = copyAssetValidationEvidence(owner),
    bytesA = encodeAssetValidationEvidence(snapshot), bytesB = encodeAssetValidationEvidence(Object.freeze({ revision: snapshot.revision,
        records: Object.freeze([...snapshot.records].reverse()) }));
    assert.deepEqual(bytesB, bytesA);
    assert.deepEqual(encodeAssetValidationEvidence(decodeAssetValidationEvidence(bytesA)), bytesA);
    const hostile = Object.freeze({ revision: 9, records: Object.freeze([Object.freeze({ ...first,
                diagnostics: Object.freeze([Object.freeze({ code: "BAD", message: "\u0000" })]) })]) });
    assert.throws(() => replaceAssetValidationEvidence(owner, hostile), /invalid/u);
    assert.deepEqual(copyAssetValidationEvidence(owner), snapshot);
    assert.throws(() => decodeAssetValidationEvidence(new Uint8Array([0xc3, 0x28])), /JSON/u);
    const noncanonical = new TextEncoder().encode('{"format":"AXASSETVALIDATION1","revision":0,"records":[],"extra":true}');
    assert.throws(() => decodeAssetValidationEvidence(noncanonical), /canonical/u);
    destroyAssetValidationEvidenceAuthority(owner);
});
test("AX-AST-120/125 reject revision exhaustion without changing authority", () => {
    const owner = createAssetValidationEvidenceAuthority(), exhausted = Object.freeze({ revision: Number.MAX_SAFE_INTEGER,
        records: Object.freeze([record("a")]) });
    replaceAssetValidationEvidence(owner, exhausted);
    assert.throws(() => commitAssetValidationEvidence(owner, Number.MAX_SAFE_INTEGER, Object.freeze([record("b")])), /invalid/u);
    assert.deepEqual(copyAssetValidationEvidence(owner), exhausted);
    destroyAssetValidationEvidenceAuthority(owner);
    assert.deepEqual({ revision: owner.revision, recordCount: owner.recordCount, closed: owner.closed }, { revision: 0, recordCount: 0, closed: true });
});
test("AX-AST-120 enforces aggregate authority capacity and permits overwrite at the ceiling", () => {
    const owner = createAssetValidationEvidenceAuthority();
    for (let batch = 0; batch < 4; batch += 1) {
        const records = Object.freeze(Array.from({ length: 4096 }, (_, offset) => {
            const id = (batch * 4096 + offset).toString(16).padStart(32, "0");
            return Object.freeze({ assetId: id,
                sourceHash: "a".repeat(64), artifactKey: "b".repeat(64), validatorId: "AX-AST-020", validatorVersion: "1.0.0",
                outcome: "valid" as const, diagnostics: Object.freeze([]) });
        }));
        commitAssetValidationEvidence(owner, batch, records);
    }
    assert.equal(owner.recordCount, 16384);
    const existing = Object.freeze({ assetId: "0".repeat(32), sourceHash: "a".repeat(64),
        artifactKey: "b".repeat(64), validatorId: "AX-AST-020", validatorVersion: "1.0.0", outcome: "warning" as const,
        diagnostics: Object.freeze([Object.freeze({ code: "UPDATED", message: "Updated evidence." })]) });
    commitAssetValidationEvidence(owner, 4, Object.freeze([existing]));
    assert.equal(owner.recordCount, 16384);
    const extra = Object.freeze({ ...record("f"), assetId: "f".repeat(32), validatorId: "AX-AST-021" });
    assert.throws(() => commitAssetValidationEvidence(owner, 5, Object.freeze([extra])), /capacity/u);
    assert.equal(owner.revision, 5);
    assert.equal(owner.recordCount, 16384);
    destroyAssetValidationEvidenceAuthority(owner);
});
test("AX-AST-121/123 reject accessors, sparse arrays, lone surrogates, and oversized canonical output", () => {
    const owner = createAssetValidationEvidenceAuthority(), snapshotAccessor = Object.freeze(Object.defineProperties({}, {
        revision: { enumerable: true, get: () => 0 }, records: { enumerable: true, value: Object.freeze([]) }
    })) as unknown as Parameters<typeof encodeAssetValidationEvidence>[0];
    assert.throws(() => encodeAssetValidationEvidence(snapshotAccessor), /accessors/u);
    const sparse = new Array(1);
    Object.freeze(sparse);
    assert.throws(() => encodeAssetValidationEvidence(Object.freeze({
        revision: 0, records: sparse
    }) as unknown as Parameters<typeof encodeAssetValidationEvidence>[0]), /holes/u);
    const badMessage = Object.freeze({ ...record("a", "warning"), diagnostics: Object.freeze([
            Object.freeze({ code: "BAD_UNICODE", message: "bad\ud800value" })
        ]) });
    assert.throws(() => commitAssetValidationEvidence(owner, 0, Object.freeze([badMessage])), /invalid/u);
    const message = "x".repeat(512), records = Object.freeze(Array.from({ length: 16384 }, (_, index) => Object.freeze({
        assetId: index.toString(16).padStart(32, "0"), sourceHash: "a".repeat(64), artifactKey: "b".repeat(64),
        validatorId: "AX-AST-020", validatorVersion: "1.0.0", outcome: "warning" as const, diagnostics: Object.freeze([
            Object.freeze({ code: "FIRST", message }), Object.freeze({ code: "SECOND", message })
        ])
    })));
    assert.throws(() => replaceAssetValidationEvidence(owner, Object.freeze({ revision: 1, records })), /too large/u);
    assert.equal(owner.recordCount, 0);
    destroyAssetValidationEvidenceAuthority(owner);
});
test("AX-AST-122 resolves the greatest semantic validator version through the indexed current view", () => {
    const owner = createAssetValidationEvidenceAuthority(), base = record("a"), values = Object.freeze([
        Object.freeze({ ...base, validatorId: "AX-AST-021", validatorVersion: "2.0.0", outcome: "warning" as const }),
        Object.freeze({ ...base, validatorId: "AX-AST-022", validatorVersion: "10.0.0", outcome: "invalid" as const }),
        Object.freeze({ ...base, validatorId: "AX-AST-020", validatorVersion: "10.0.0", outcome: "valid" as const })
    ]);
    commitAssetValidationEvidence(owner, 0, values);
    const current = resolveCurrentAssetValidationEvidence(owner, base.assetId, base.sourceHash, base.artifactKey);
    assert.equal(current?.validatorVersion, "10.0.0");
    assert.equal(current?.validatorId, "AX-AST-020");
    assert.equal(current?.outcome, "valid");
    destroyAssetValidationEvidenceAuthority(owner);
});
test("AX-AST-122 services 10000 current-evidence reads at maximum authority cardinality", () => {
    const owner = createAssetValidationEvidenceAuthority();
    for (let batch = 0; batch < 4; batch += 1)
        commitAssetValidationEvidence(owner, batch, Object.freeze(Array.from({
            length: 4096
        }, (_, offset) => Object.freeze({ assetId: (batch * 4096 + offset).toString(16).padStart(32, "0"), sourceHash: "a".repeat(64),
            artifactKey: "b".repeat(64), validatorId: "AX-AST-020", validatorVersion: "1.0.0", outcome: "valid" as const,
            diagnostics: Object.freeze([]) }))));
    const started = performance.now();
    for (let index = 0; index < 10000; index += 1)
        assert.ok(resolveCurrentAssetValidationEvidence(owner, (index % 16384).toString(16).padStart(32, "0"), "a".repeat(64), "b".repeat(64)));
    assert.ok(performance.now() - started < 2000);
    destroyAssetValidationEvidenceAuthority(owner);
});
test("AX-AST-120 rejects hostile commit arrays and retains distinct artifact history", () => {
    const owner = createAssetValidationEvidenceAuthority(), first = record("a"), second = Object.freeze({ ...first,
        artifactKey: "c".repeat(64), outcome: "warning" as const });
    const accessor = [first];
    Object.defineProperty(accessor, "0", { enumerable: true, get: () => first });
    Object.freeze(accessor);
    assert.throws(() => commitAssetValidationEvidence(owner, 0, accessor), /accessors/u);
    assert.equal(owner.recordCount, 0);
    const sparse = new Array(1);
    Object.freeze(sparse);
    assert.throws(() => commitAssetValidationEvidence(owner, 0, sparse), /holes/u);
    assert.equal(owner.recordCount, 0);
    const hostileMap = [first];
    Object.defineProperty(hostileMap, "map", { value: () => [second] });
    Object.freeze(hostileMap);
    assert.throws(() => commitAssetValidationEvidence(owner, 0, hostileMap), /extra properties/u);
    assert.equal(owner.recordCount, 0);
    const hostileIterator = [first];
    Object.defineProperty(hostileIterator, Symbol.iterator, { value: function* () { yield second; } });
    Object.freeze(hostileIterator);
    assert.throws(() => commitAssetValidationEvidence(owner, 0, hostileIterator), /extra properties/u);
    class HostileArray<T> extends Array<T> {
    }
    const subclass = new HostileArray<AssetValidationEvidenceRecord>();
    subclass.push(first);
    Object.freeze(subclass);
    assert.throws(() => commitAssetValidationEvidence(owner, 0, subclass), /invalid/u);
    assert.equal(owner.recordCount, 0);
    commitAssetValidationEvidence(owner, 0, Object.freeze([first, second]));
    assert.equal(owner.recordCount, 2);
    assert.equal(resolveCurrentAssetValidationEvidence(owner, first.assetId, first.sourceHash, first.artifactKey)?.outcome, "valid");
    assert.equal(resolveCurrentAssetValidationEvidence(owner, second.assetId, second.sourceHash, second.artifactKey)?.outcome, "warning");
    destroyAssetValidationEvidenceAuthority(owner);
});
test("AX-AST-122 rejects hostile query coercion before user code executes", () => {
    const owner = createAssetValidationEvidenceAuthority();
    let calls = 0;
    const hostile = Object.freeze({ toString: () => { calls += 1; return "a".repeat(32); } });
    assert.throws(() => resolveCurrentAssetValidationEvidence(owner, hostile as unknown as string, "a".repeat(64), "b".repeat(64)), /invalid/u);
    assert.equal(calls, 0);
    destroyAssetValidationEvidenceAuthority(owner);
});
test("AX-AST-120 rejects noncanonical or unsafe validator versions without publication", () => {
    const owner = createAssetValidationEvidenceAuthority();
    for (const validatorVersion of ["01.0.0", "1.00.0", `${"9".repeat(309)}.0.0`, "1000000000.0.0"]) {
        const value = Object.freeze({ ...record("a"), validatorVersion });
        assert.throws(() => commitAssetValidationEvidence(owner, 0, Object.freeze([value])), /invalid/u);
        assert.equal(owner.recordCount, 0);
    }
    destroyAssetValidationEvidenceAuthority(owner);
});
test("AX-AST-123/124 accept the exact 16 MiB ceiling, reject one byte above, and retain no byte alias", () => {
    const count = 16384, make = (added: number, index: number): AssetValidationEvidenceRecord => Object.freeze({
        assetId: index.toString(16).padStart(32, "0"), sourceHash: "a".repeat(64), artifactKey: "b".repeat(64),
        validatorId: "AX-AST-020", validatorVersion: "1.0.0", outcome: "warning", diagnostics: Object.freeze([
            Object.freeze({ code: "FIRST", message: "x".repeat(1 + Math.min(511, added)) }),
            Object.freeze({ code: "SECOND", message: "x".repeat(1 + Math.max(0, added - 511)) })
        ])
    }), baseRecords = Array.from({ length: count }, (_, index) => make(0, index)), base = JSON.stringify({
        format: "AXASSETVALIDATION1", revision: 1, records: baseRecords
    }), target = 16777216;
    let remaining = target - new TextEncoder().encode(base).byteLength;
    assert.ok(remaining >= 0 && remaining <= count * 1022);
    const records = Object.freeze(baseRecords.map((_, index) => {
        const added = Math.min(1022, remaining);
        remaining -= added;
        return make(added, index);
    }));
    assert.equal(remaining, 0);
    const bytes = encodeAssetValidationEvidence(Object.freeze({ revision: 1, records }));
    assert.equal(bytes.byteLength, target);
    const decoded = decodeAssetValidationEvidence(bytes);
    bytes.fill(32);
    assert.equal(decoded.records.length, count);
    assert.throws(() => decodeAssetValidationEvidence(new Uint8Array(target + 1)), /invalid/u);
});
test("AX-PRJ-117/118 journal and restore canonical editor validation evidence", async () => {
    const digest = async (bytes: Uint8Array) =>
    crypto.subtle.digest("SHA-256", bytes.slice().buffer as ArrayBuffer), workspace = await createProjectWorkspace(null, null, "ab".repeat(16),
    1000, 5000, digest, createProjectIdGenerator(), bytes => bytes.fill(7), "Validation Evidence"), owner = createAssetValidationEvidenceAuthority();
    commitAssetValidationEvidence(owner, 0, Object.freeze([record("a")]));
    const snapshot = copyAssetValidationEvidence(owner);
    await commitWorkspaceAssetValidationEvidence(workspace, snapshot, "01890f91-7b2c-7cc8-98c4-dc0c0c07398f", "01890f92-7b2c-7cc8-98c4-dc0c0c07398f");
    assert.deepEqual(copyWorkspaceAssetValidationEvidence(workspace)?.snapshot, snapshot);
    destroyAssetValidationEvidenceAuthority(owner);
    closeProjectWorkspace(workspace);
});
