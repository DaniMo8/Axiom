import assert from "node:assert/strict";
import test from "node:test";
import { acceptanceProjectTemplates, fpsProjectTemplate, rtsProjectTemplate } from "../src/project/acceptance-project-templates.ts";
import { createEngineCapabilityRegistry,
destroyEngineCapabilityRegistry, replaceEngineCapabilityRegistry } from "../src/gameplay/engine-capability-registry.ts";
import { composeProjectTemplateCandidate, materializeProjectTemplateWorld } from "../src/project/project-template-composer.ts";
import { createComponentSchemaRegistry, destroyComponentSchemaRegistry } from "../src/world/component-schema-registry.ts";
import { validateWorldSceneDocument } from "../src/world/world-scene-document.ts";
import { createWorldSceneSession, destroyWorldSceneSession } from "../src/world/world-scene-session.ts";
function registry() {
    const authorities = new Map<string, Set<string>>();
    for (const template of acceptanceProjectTemplates)
        for (const provider of template.manifest.providers) {
            const capabilities = authorities.get(provider.authority) ?? new Set<string>();
            capabilities.add(provider.capability);
            authorities.set(provider.authority, capabilities);
        }
    return createEngineCapabilityRegistry(Object.freeze([...authorities].sort(([left], [right]) => left.localeCompare(right))
        .map(([authority, capabilities]) => Object.freeze({ authority, apiVersion: 1,
        capabilities: Object.freeze([...capabilities].sort().map(id => Object.freeze({ id, minimumApiVersion: 1, maximumApiVersion: 1 }))),
    }))));
}
test("AX-TPL-001 composes ready UI-facing FPS and RTS candidates from ordinary content", () => {
    const owner
    = registry(), fps = composeProjectTemplateCandidate(owner, fpsProjectTemplate), rts = composeProjectTemplateCandidate(owner, rtsProjectTemplate);
    assert.equal(fps.ready, true);
    assert.equal(rts.ready, true);
    assert.equal(fps.preview.entityCount, fpsProjectTemplate.manifest.entities.length);
    assert.equal(rts.preview.providerCount, rtsProjectTemplate.manifest.providers.length);
    assert.equal(fps.play.startFlowNodeId, fpsProjectTemplate.play.startFlowNodeId);
    assert.ok(Object.isFrozen(fps) && Object.isFrozen(fps.preview) && Object.isFrozen(fps.play));
    destroyEngineCapabilityRegistry(owner);
});
test("AX-TPL-001 reports missing engine authorities without pretending readiness", () => {
    const owner = createEngineCapabilityRegistry(Object.freeze([Object.freeze({ authority: "scene.camera", apiVersion: 1,
            capabilities: Object.freeze([Object.freeze({ id: "camera.first-person",
                    minimumApiVersion: 1, maximumApiVersion: 1 })]) })])), candidate = composeProjectTemplateCandidate(owner, fpsProjectTemplate);
    assert.equal(candidate.ready, false);
    assert.equal(candidate.readiness.ready, true);
    assert.ok(candidate.capabilities.findings.length > 0);
    destroyEngineCapabilityRegistry(owner);
});
test("AX-RDY-005 atomically publishes only validated live capability replacements", () => {
    const owner = createEngineCapabilityRegistry(Object.freeze([Object.freeze({ authority: "project.workspace", apiVersion: 1,
            capabilities: Object.freeze([Object.freeze({ id: "data.checkpoint", minimumApiVersion: 1, maximumApiVersion: 1 })]) })]));
    replaceEngineCapabilityRegistry(owner, Object.freeze([Object.freeze({ authority: "scene.camera", apiVersion: 1,
            capabilities: Object.freeze([Object.freeze({ id: "camera.first-person", minimumApiVersion: 1, maximumApiVersion: 1 })]) })]));
    const report = composeProjectTemplateCandidate(owner, fpsProjectTemplate).capabilities;
    assert.equal(report.resolvedProviderCount, 1);
    assert.throws(() => replaceEngineCapabilityRegistry(owner, Object.freeze([])), /collection/u);
    assert.equal(composeProjectTemplateCandidate(owner, fpsProjectTemplate).capabilities.resolvedProviderCount, 1);
    replaceEngineCapabilityRegistry(owner, Object.freeze([Object.freeze({ authority: "project.workspace", apiVersion: 1,
            capabilities: Object.freeze([Object.freeze({ id: "data.checkpoint", minimumApiVersion: 1, maximumApiVersion: 1 })]) })]));
    const unsupported = composeProjectTemplateCandidate(owner, fpsProjectTemplate).capabilities;
    assert.equal(unsupported.findings.some(finding => finding.capability === "camera.first-person"), true);
    assert.equal(unsupported.findings.some(finding => finding.capability === "data.checkpoint"), false);
    destroyEngineCapabilityRegistry(owner);
});
test("AX-TPL-001 is deterministic, independently owned and validates play entry", () => {
    const owner = registry(),
    first = composeProjectTemplateCandidate(owner, rtsProjectTemplate), second = composeProjectTemplateCandidate(owner, rtsProjectTemplate);
    assert.deepEqual(first, second);
    assert.notEqual(first, second);
    const bad = Object.freeze({ ...rtsProjectTemplate, play: Object.freeze({ startFlowNodeId: "52000000000000000000000000000002" }) });
    assert.throws(() => composeProjectTemplateCandidate(owner, bad), RangeError);
    assert.throws(() => composeProjectTemplateCandidate(owner, structuredClone(rtsProjectTemplate)), TypeError);
    destroyEngineCapabilityRegistry(owner);
});
test("AX-TPL-002 atomically materializes ordinary template entities into World authority", () => {
    const schemas = createComponentSchemaRegistry(Object.freeze([
        Object.freeze({ kind: "world.identity", version: 1, displayName: "Identity", fields: Object.freeze([
                Object.freeze({ name: "enabled", type: "boolean" as const, required: true, defaultValue: true }),
            ]) }),
        Object.freeze({ kind: "world.transform", version: 1, displayName: "Transform", fields: Object.freeze([
                Object.freeze({ name: "positionX", type: "number" as const, required: true, defaultValue: 0, minimum: -100, maximum: 100 }),
            ]) }),
    ])), authority = validateWorldSceneDocument(schemas, Object.freeze({
        sceneId: "019b86c7-4100-7000-8000-000000000001", revision: 0, entities: Object.freeze([]),
    })), session = createWorldSceneSession(schemas,
    authority, 4), result = materializeProjectTemplateWorld(session, fpsProjectTemplate, Object.freeze({ kind: "world.identity", version:
    1, payload: Object.freeze({ enabled: true }) }), Object.freeze({ kind: "world.transform", version: 1, payload: Object.freeze({ positionX: 0 }) }));
    assert.equal(result.entities.length, fpsProjectTemplate.manifest.entities.length);
    assert.equal(result.revision, 1);
    const metadata = result.entities[0]!.components.find(component => component.kind === "template.metadata")!;
    assert.deepEqual((metadata.payload as Record<string, unknown>)["componentTypes"], fpsProjectTemplate.manifest.entities[0]!.componentTypes);
    destroyWorldSceneSession(session);
    destroyComponentSchemaRegistry(schemas);
});
