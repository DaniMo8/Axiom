import assert from "node:assert/strict";
import test from "node:test";
import { composeBowlingProjectTemplate, composeRpgProjectTemplate } from "../src/project/rpg-bowling-project-templates.ts";
import { compileNarrativeGraph, destroyNarrativeGraph } from "../src/gameplay/narrative-graph.ts";
import { scoreTenPinGame } from "../src/gameplay/ten-pin-scoring-rule.ts";
test("AX-DMO-001 composes a ready RPG with a real generic narrative asset", () => {
    const template = composeRpgProjectTemplate();
    assert.equal(template.readiness.ready, true);
    const graph = compileNarrativeGraph(template.narrativeNodes, Object.freeze([]), Object.freeze([]), Object.freeze([]));
    assert.equal(graph.nodeCount, 4);
    destroyNarrativeGraph(graph);
});
test("AX-DMO-002 composes a ready bowling template with real physics authorities and scoring", () => {
    const template = composeBowlingProjectTemplate();
    assert.equal(template.readiness.ready, true);
    assert.deepEqual(template.physicsAuthorities, [
        "physics.compound-manifold", "physics.accumulated-contact", "physics.rigid-com", "physics.event-stream",
    ]);
    assert.equal(scoreTenPinGame(template.scoringRule, Object.freeze(Array(12).fill(10))).total, 300);
});
