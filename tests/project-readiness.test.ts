import assert from "node:assert/strict";
import test from "node:test";
import { fpsAcceptanceManifest as fpsDemoManifest, fpsAcceptanceRequirements as fpsDemoRequirements } from "../src/conformance/fps-project-fixture.ts";
import { rtsAcceptanceManifest as rtsDemoManifest, rtsAcceptanceRequirements as rtsDemoRequirements } from "../src/conformance/rts-project-fixture.ts";
import { assessDemoProjectReadiness, type DemoProjectManifest, type DemoReadinessRequirements } from "../src/gameplay/project-readiness.ts";
function ownedFrozen<T>(value: T): T {
    if (typeof value !== "object" || value === null)
        return value;
    for (const key of Reflect.ownKeys(value))
        ownedFrozen((value as Record<PropertyKey, unknown>)[key]);
    return Object.freeze(value);
}
function clone<T>(value: T): T {
    return structuredClone(value);
}
test("AX-RDY-001 proves ordinary FPS and RTS authored fixtures structurally ready", () => {
    const fps = assessDemoProjectReadiness(fpsDemoManifest, fpsDemoRequirements);
    const rts = assessDemoProjectReadiness(rtsDemoManifest, rtsDemoRequirements);
    assert.deepEqual(fps, { ready: true, findings: [], reachableFlowNodeCount: 4 });
    assert.deepEqual(rts, { ready: true, findings: [], reachableFlowNodeCount: 4 });
    assert.ok(Object.isFrozen(fps) && Object.isFrozen(fps.findings));
});
test("AX-RDY-001 reports every missing requirement class in canonical order", () => {
    const requirements = ownedFrozen({
        requiredCapabilities: ["absent.capability"], requiredComponentTypes: ["absent.component"],
        requiredInputActions: ["absent.input"], requireSuccessPath: true, requireFailurePath: true,
    }) as DemoReadinessRequirements;
    const candidate = clone(fpsDemoManifest) as {
        flowNodes: Array<{
            next: string[];
        }>;
    } & DemoProjectManifest;
    candidate.flowNodes[0]!.next = [];
    const report = assessDemoProjectReadiness(ownedFrozen(candidate), requirements);
    assert.equal(report.ready, false);
    assert.deepEqual(report.findings.map(value => value.code), ["missing-capability", "missing-component", "missing-failure-path",
        "missing-input", "missing-success-path"]);
    assert.equal(report.reachableFlowNodeCount, 1);
    assert.ok(report.findings.every(Object.isFrozen));
    assert.ok(report.findings.every(value => Object.isFrozen(value.source)));
    assert.deepEqual(report
        .findings.find(value => value.code === "missing-component")!.source, { domain: "world", objectId: "absent.component", property: "componentTypes",
        focusActionId: "workspace.world", fixActionId: "workspace.world" });
    assert.deepEqual(report
        .findings.find(value => value.code === "missing-input")!.source, { domain: "game", objectId: "absent.input", property: "inputActions",
        focusActionId: "workspace.game", fixActionId: "workspace.game" });
});
test("AX-RDY-001 is deterministic and does not mutate caller authority", () => {
    const before = JSON.stringify(rtsDemoManifest);
    const first = assessDemoProjectReadiness(rtsDemoManifest, rtsDemoRequirements);
    const second = assessDemoProjectReadiness(rtsDemoManifest, rtsDemoRequirements);
    assert.deepEqual(first, second);
    assert.notEqual(first, second);
    assert.equal(JSON.stringify(rtsDemoManifest), before);
});
test("AX-RDY-001 rejects dangling, duplicate, non-canonical and unfrozen input", () => {
    const dangling = clone(fpsDemoManifest) as {
        flowNodes: Array<{
            next: string[];
        }>;
    } & DemoProjectManifest;
    dangling.flowNodes[0]!.next = ["ffffffffffffffffffffffffffffffff"];
    assert.throws(() => assessDemoProjectReadiness(ownedFrozen(dangling), fpsDemoRequirements), TypeError);
    const duplicate = clone(fpsDemoManifest) as {
        entities: Array<{
            componentTypes: string[];
        }>;
    } & DemoProjectManifest;
    duplicate.entities[0]!.componentTypes = ["camera.first-person", "camera.first-person"];
    assert.throws(() => assessDemoProjectReadiness(ownedFrozen(duplicate), fpsDemoRequirements), TypeError);
    const nonCanonical = clone(fpsDemoRequirements) as {
        requiredInputActions: string[];
    } & DemoReadinessRequirements;
    nonCanonical.requiredInputActions.reverse();
    assert.throws(() => assessDemoProjectReadiness(fpsDemoManifest, ownedFrozen(nonCanonical)), TypeError);
    assert.throws(() => assessDemoProjectReadiness(structuredClone(fpsDemoManifest), fpsDemoRequirements), TypeError);
});
test("AX-RDY-001 enforces title, entry and collection bounds", () => {
    const emptyProviders = clone(fpsDemoManifest) as {
        providers: unknown[];
    } & DemoProjectManifest;
    emptyProviders.providers = [];
    assert.throws(() => assessDemoProjectReadiness(ownedFrozen(emptyProviders), fpsDemoRequirements), RangeError);
    const decomposed = clone(fpsDemoManifest) as {
        title: string;
    } & DemoProjectManifest;
    decomposed.title = "e\u0301";
    assert.throws(() => assessDemoProjectReadiness(ownedFrozen(decomposed), fpsDemoRequirements), TypeError);
    const twoEntries = clone(fpsDemoManifest) as {
        flowNodes: Array<{
            kind: string;
        }>;
    } & DemoProjectManifest;
    twoEntries.flowNodes[1]!.kind = "entry";
    assert.throws(() => assessDemoProjectReadiness(ownedFrozen(twoEntries), fpsDemoRequirements), TypeError);
});
test("AX-RDY-001 reports a reachable authored flow cycle with navigable source", () => {
    const cyclic = clone(fpsDemoManifest) as {
        flowNodes: Array<{
            id: string;
            next: string[];
        }>;
    } & DemoProjectManifest;
    cyclic.flowNodes[2]!.next = [cyclic.flowNodes[0]!.id];
    const report = assessDemoProjectReadiness(ownedFrozen(cyclic), fpsDemoRequirements), finding = report.findings
        .find(value => value.code === "trigger-cycle")!;
    assert.equal(report.ready, false);
    assert.equal(finding.source.domain, "game");
    assert.equal(finding.source.property, "flowNodes");
    assert.equal(finding.source.objectId, cyclic.flowNodes[0]!.id);
});
