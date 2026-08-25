import assert from "node:assert/strict";
import test from "node:test";
import { candidateProjectResourceHeader, type CandidateResourceKind } from "../experiments/shared-resource-header-candidate.ts";

const frozen = <T extends object>(value: T): Readonly<T> => Object.freeze(value);
const ids = Object.freeze({ game: "01890f72-7b2c-7cc8-98c4-dc0c0c07398f", scene: "01890f72-7b2c-6cc8-98c4-dc0c0c07398f",
    asset: "0123456789abcdef0123456789abcdef", data: "item.hero" });
const input = (kind: CandidateResourceKind = "asset") => frozen({ id: frozen({ kind, value: ids[kind] }), name: "Hero",
    validation: "valid" as const, usageCount: 3, locateTarget: frozen({ kind, value: ids[kind] }),
    primary: frozen({ label: "Open", commandId: "resource.open", disabledReason: null }) });

test("shared header projects full stable identity and deterministic keyboard action order in all domains", () => {
    for (const kind of ["game", "scene", "asset", "data"] as const) {
        const header = candidateProjectResourceHeader(input(kind));
        assert.equal(header.canonicalId, `${kind}:${ids[kind]}`);
        assert.equal(header.copyText, header.canonicalId);
        assert.deepEqual(header.actions.map(value => value.kind), ["copy-id", "find-usages", "locate", "primary"]);
        assert.equal(new Set(header.actions.map(value => value.accessibleName)).size, 4);
        assert.ok(Object.isFrozen(header) && Object.isFrozen(header.id) && Object.isFrozen(header.actions));
    }
});

test("unavailable actions stay visible with plain-language reasons and no callable command", () => {
    const value = frozen({ ...input(), usageCount: null, locateTarget: null,
        primary: frozen({ label: "Edit", commandId: null, disabledReason: "Editing requires a writable Project." }) });
    const header = candidateProjectResourceHeader(value), unavailable = header.actions.slice(1);
    assert.deepEqual(unavailable.map(item => item.enabled), [false, false, false]);
    for (const item of unavailable) {
        assert.equal(item.commandId, null);
        assert.ok((item.disabledReason?.length ?? 0) > 0);
    }
});

test("candidate rejects mutable, ambiguous, malformed, and incomplete authority", () => {
    assert.throws(() => candidateProjectResourceHeader({ ...input() }), /input/u);
    assert.throws(() => candidateProjectResourceHeader(frozen({ ...input(), id: frozen({ kind: "asset", value: "../hero" }) })), /resource ID/u);
    assert.throws(() => candidateProjectResourceHeader(frozen({ ...input(), usageCount: -1 })), /usage count/u);
    const incomplete = frozen({ ...input(), primary: frozen({ label: "Open", commandId: null, disabledReason: null }) });
    const duplicate = frozen({ ...input(), primary: frozen({ label: "Copy ID", commandId: "shell.copy", disabledReason: null }) });
    assert.throws(() => candidateProjectResourceHeader(incomplete), /enabled/u);
    assert.throws(() => candidateProjectResourceHeader(duplicate), /duplicated/u);
    const lowercaseDuplicate = frozen({ ...input(), primary: frozen({ label: "copy id", commandId: "shell.copy", disabledReason: null }) });
    assert.throws(() => candidateProjectResourceHeader(lowercaseDuplicate), /duplicated/u);
    const getter = Object.freeze(Object.defineProperties({}, {
        kind: { enumerable: true, get: () => "asset" }, value: { enumerable: true, value: ids.asset }
    }));
    assert.throws(() => candidateProjectResourceHeader(frozen({ ...input(), id: getter as never })), /accessor/u);
    const foreign = Object.freeze(Object.assign(Object.create({ inherited: true }), input().id));
    assert.throws(() => candidateProjectResourceHeader(frozen({ ...input(), id: foreign })), /foreign/u);
    let gets = 0;
    const proxy = new Proxy(input(), { get(target, property, receiver) { gets += 1; return Reflect.get(target, property, receiver); } });
    const proxied = candidateProjectResourceHeader(proxy);
    assert.equal(proxied.canonicalId, `asset:${ids.asset}`);
    assert.equal(gets, 0);
    const source = input(), output = candidateProjectResourceHeader(source);
    assert.notEqual(output.id, source.id);
});

test("candidate rejects spoofing text and canonicalizes safe Unicode without reading accessors", () => {
    for (const name of ["Hero\u202eDI", "Hero\u2066ID", "Hero\u2028ID", "Hero\ud800"]) {
        assert.throws(() => candidateProjectResourceHeader(frozen({ ...input(), name })), /resource name/u);
    }
    assert.throws(() => candidateProjectResourceHeader(frozen({ ...input(), primary:
        frozen({ label: "Open\u202e", commandId: "resource.open", disabledReason: null }) })), /primary label/u);
    assert.throws(() => candidateProjectResourceHeader(frozen({ ...input(), primary:
        frozen({ label: "Open", commandId: null, disabledReason: "Blocked\u2069" }) })), /disabled reason/u);
    const decomposed = candidateProjectResourceHeader(frozen({ ...input(), name: "Cafe\u0301" }));
    assert.equal(decomposed.name, "Caf\u00e9");
    let reads = 0;
    const hostilePrimary = Object.freeze(Object.defineProperties({}, {
        label: { enumerable: true, get: () => { reads += 1; return "Open"; } },
        commandId: { enumerable: true, value: "resource.open" }, disabledReason: { enumerable: true, value: null }
    }));
    assert.throws(() => candidateProjectResourceHeader(frozen({ ...input(), primary: hostilePrimary as never })), /accessor/u);
    assert.equal(reads, 0);
});

test("multi-run 100,000-header benchmark meets the amortized p95 budget", () => {
    const source = input(), samples: number[] = [];
    for (let trial = 0; trial < 17; trial += 1) {
        const start = performance.now();
        for (let index = 0; index < 100_000; index += 1) candidateProjectResourceHeader(source);
        const perProjectionMs = (performance.now() - start) / 100_000;
        if (trial >= 2) samples.push(perProjectionMs);
    }
    samples.sort((a, b) => a - b);
    assert.equal(samples.length, 15);
    const p95Ms = samples[Math.ceil(samples.length * 0.95) - 1]!;
    assert.ok(p95Ms <= 0.10);
});
