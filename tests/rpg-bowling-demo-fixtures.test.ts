import assert from "node:assert/strict";
import test from "node:test";
import { assessDemoProjectReadiness } from "../src/gameplay/project-readiness.ts";
import { bowlingAcceptanceManifest as bowlingDemoManifest, bowlingAcceptanceRequirements as bowlingDemoRequirements,
rpgAcceptanceManifest as rpgDemoManifest, rpgAcceptanceRequirements as rpgDemoRequirements } from "../src/conformance/rpg-bowling-project-fixtures.ts";
import { acceptanceProjectTemplates } from "../src/project/acceptance-project-templates.ts";
test("RPG acceptance content supplies every declared generic requirement and both outcomes", () => {
    const report = assessDemoProjectReadiness(rpgDemoManifest, rpgDemoRequirements);
    assert.deepEqual(report, { ready: true, findings: [], reachableFlowNodeCount: 4 });
    assert.equal(rpgDemoManifest.entities.length, 4);
    assert.equal(rpgDemoManifest.inputActions.length, 3);
});
test("ten-pin acceptance content supplies every declared generic requirement and both outcomes", () => {
    const report = assessDemoProjectReadiness(bowlingDemoManifest, bowlingDemoRequirements);
    assert.deepEqual(report, { ready: true, findings: [], reachableFlowNodeCount: 4 });
    assert.equal(bowlingDemoManifest.entities.length, 4);
    assert.equal(bowlingDemoManifest.inputActions.length, 3);
});
test("acceptance fixtures are deeply immutable ordinary content", () => {
    assert.ok(Object.isFrozen(rpgDemoManifest) && Object.isFrozen(rpgDemoManifest.providers));
    assert.ok(Object.isFrozen(bowlingDemoManifest) && Object.isFrozen(bowlingDemoManifest.flowNodes[0]!.next));
    assert.equal(Object.getPrototypeOf(rpgDemoManifest), Object.prototype);
    assert.equal(Object.getPrototypeOf(bowlingDemoManifest), Object.prototype);
});
test("the shared catalogue exposes all four canonical Play entries", () => {
    assert.deepEqual(acceptanceProjectTemplates.map(template => template.play.startFlowNodeId), [
        "51000000000000000000000000000001", "52000000000000000000000000000001",
        "53000000000000000000000000000001", "54000000000000000000000000000001",
    ]);
});
