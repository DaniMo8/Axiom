import assert from "node:assert/strict";
import test from "node:test";
import { assertProjectReferenceClosure, createProjectReferenceClosure } from "../src/project/project-reference-closure.ts";
const hash = async (bytes:
Uint8Array) => crypto.subtle.digest("SHA-256", bytes.slice().buffer as ArrayBuffer), revs = Object.freeze({ game: 1, scene: 2, asset: 3, data: 4 });
const id = (kind: "game-document" | "scene" | "entity" | "asset" | "data-schema" | "data-record", value: string) => Object.freeze({ kind, value });
const game = id("game-document", "01890f70-7b2c-7cc8-98c4-dc0c0c07398f"),
scene = id("scene", "01890f71-7b2c-7cc8-98c4-dc0c0c07398f"), entity = id("entity", "01890f72-7b2c-7cc8-98c4-dc0c0c07398f"),
asset = id("asset", "a".repeat(32)), schema = id("data-schema", "items"), record = id("data-record", "items.sword");
const resources = Object.freeze([game, scene, entity, asset, schema, record].map((value, revision) => Object.freeze({ id: value, revision })));
const edge = (source: typeof game, target: typeof game, fieldPath: string) => Object.freeze({ source, target, fieldPath });
test("AX-PRJ-140/141 produce deterministic legal four-domain closure", async () => {
    const edges = Object.freeze([edge(game, scene, "/startScene"), edge(game, asset, "/icon"), edge(game, record, "/rules/item"),
        edge(scene, entity, "/entities/0"), edge(entity, asset, "/components/model"), edge(entity, schema, "/components/stats"),
        edge(asset, asset, "/dependencies/0"), edge(record, schema, "/schema")]);
    const first = await createProjectReferenceClosure(revs, resources, edges,
    hash), second = await createProjectReferenceClosure(revs, Object.freeze([...resources].reverse()), Object.freeze([...edges].reverse()), hash);
    assert.equal(first.digest, second.digest);
    assert.deepEqual(first.findings, []);
    assertProjectReferenceClosure(first, revs);
    assert.ok(Object.isFrozen(first.resources));
    assert.ok(Object.isFrozen(first.edges));
});
test("AX-PRJ-140 reports missing and forbidden reverse references", async () => {
    const missing = id("asset", "b".repeat(32)), closure
    = await createProjectReferenceClosure(revs, resources, Object.freeze([edge(asset, scene, "/bad"), edge(scene, missing, "/missing")]), hash);
    assert.deepEqual(closure.findings.map(value => value.reason), ["illegal-direction", "missing-target"]);
    assert.throws(() => assertProjectReferenceClosure(closure, revs), /unresolved/u);
});
test("AX-PRJ-140/141 reject duplicate identities, missing sources, duplicate edges, and stale fences", async () => {
    await assert.rejects(createProjectReferenceClosure(revs, Object.freeze([...resources, resources[0]!]), Object.freeze([]), hash), /duplicated/u);
    await assert
        .rejects(createProjectReferenceClosure(revs, resources, Object.freeze([edge(id("asset", "c".repeat(32)), asset, "/x")]), hash), /missing source/u);
    const repeated = edge(game, scene, "/startScene");
    await assert.rejects(createProjectReferenceClosure(revs, resources, Object.freeze([repeated, repeated]), hash), /duplicated/u);
    const closure = await createProjectReferenceClosure(revs, resources, Object.freeze([]), hash);
    assert.throws(() => assertProjectReferenceClosure(closure, Object.freeze({ ...revs, scene: 3 })), /stale/u);
});
