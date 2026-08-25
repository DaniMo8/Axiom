import assert from "node:assert/strict";
import test from "node:test";
import { compileReferenceFinder,
destroyReferenceFinder, queryIncomingReferences, queryOutgoingReferences, queryUnresolvedReferences } from "../src/game-data/reference-finder.ts";
const catalogs = Object.freeze([Object.freeze({ domain: "world" as const, ids: Object.freeze(["entity.hero"]) }),
    Object.freeze({ domain: "data" as const, ids: Object.freeze(["stat.health"]) })]);
const edges = Object.freeze([Object.freeze({ sourceDomain: "world" as const, sourceId: "entity.hero", field: "health.ref",
        targetDomain: "data" as const, targetId: "stat.health" }), Object.freeze({ sourceDomain: "event" as const,
        sourceId: "event.open", field: "target.ref", targetDomain: "world" as const, targetId: "entity.missing" })]);
test("AX-REF-001–005 index explicit typed references and unresolved targets", () => {
    const finder = compileReferenceFinder(edges, catalogs);
    assert.equal(queryOutgoingReferences(finder, "world", "entity.hero").length, 1);
    assert.equal(queryIncomingReferences(finder, "data", "stat.health")[0]!.sourceId, "entity.hero");
    assert.equal(queryUnresolvedReferences(finder)[0]!.targetId, "entity.missing");
    destroyReferenceFinder(finder);
    assert.equal(finder.closed, true);
});
