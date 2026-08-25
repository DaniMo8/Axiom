import assert from "node:assert/strict";
import test from "node:test";
import { compileDeclaredScopes, copyDeclaredScopes, decodeDeclaredScopes,
destroyDeclaredScopes, encodeDeclaredScopes, migrateDeclaredScopeRecord, queryScopeReset } from "../src/game-data/declared-scope.ts";
const definitions = Object.freeze([Object.freeze({ id: "player.progress", schemaId: "player.schema", scope: "campaign" as const,
        reset: "campaign" as const, version: 2, migrations: Object.freeze([Object.freeze({ fromVersion: 1, toVersion: 2,
                operations: Object.freeze([Object.freeze({ kind: "rename" as const, from: "old.score", to: "score.value" }),
                    Object.freeze({ kind: "set-default" as const, key: "rank.value", value: 1 })]) })]) })]);
test("AX-SCP-001–007 compile, migrate, query and roundtrip", () => {
    const owner = compileDeclaredScopes(definitions);
    assert.deepEqual(queryScopeReset(owner, "campaign"), ["player.progress"]);
    assert.deepEqual(migrateDeclaredScopeRecord(owner, "player.progress", 1, Object.freeze({ "old.score": 10 })), { "rank.value": 1, "score.value": 10 });
    const copy = decodeDeclaredScopes(encodeDeclaredScopes(owner));
    assert.deepEqual(copyDeclaredScopes(copy), definitions);
    destroyDeclaredScopes(copy);
    destroyDeclaredScopes(owner);
    assert.equal(owner.closed, true);
});
test("declared scopes reject reset boundaries beyond lifetime", () => {
    assert.throws(() => compileDeclaredScopes(Object.freeze([
        Object.freeze({ ...definitions[0]!, scope: "scene" as const, reset: "campaign" as const })
    ])));
});
