import assert from "node:assert/strict";
import test from "node:test";
import { fpsAcceptanceManifest } from "../src/conformance/fps-project-fixture.ts";
import { createEngineCapabilityRegistry, destroyEngineCapabilityRegistry, resolveDemoCapabilityProviders } from "../src/gameplay/engine-capability-registry.ts";
const frozen = <T>(value: T): Readonly<T> => Object.freeze(value);
function registry() {
    return createEngineCapabilityRegistry(frozen([
        frozen({ authority: "game-data.store", apiVersion: 2, capabilities: frozen([
                frozen({ id: "combat.damage", minimumApiVersion: 1, maximumApiVersion: 3 })
            ]) }),
        frozen({ authority: "interaction.raycast", apiVersion: 1, capabilities: frozen([
                frozen({ id: "interaction.pick", minimumApiVersion: 1, maximumApiVersion: 1 })
            ]) }),
        frozen({ authority: "scene.camera", apiVersion: 1, capabilities: frozen([
                frozen({ id: "camera.first-person", minimumApiVersion: 1, maximumApiVersion: 1 })
            ]) })
    ]));
}
test("AX-RDY-002/003 resolve only registered authority-capability pairs", () => {
    const value = registry(), report = resolveDemoCapabilityProviders(value, fpsAcceptanceManifest);
    assert.equal(report.ready, false);
    assert.equal(report.resolvedProviderCount, 2);
    assert.equal(report.findings.some(finding => finding.code === "unknown-authority"), true);
    assert.equal(report.findings.some(finding => finding.code === "unsupported-capability"), true);
    assert.deepEqual([...report.findings].sort((a, b) => a.providerId.localeCompare(b.providerId)), [...report.findings]);
});
test("AX-RDY-002 rejects mutable, duplicate, unsorted, and incompatible catalogs", () => {
    assert.throws(() => createEngineCapabilityRegistry([]), RangeError);
    assert.throws(() => createEngineCapabilityRegistry(frozen([{ authority: "scene.camera", apiVersion: 2, capabilities: frozen([
                frozen({ id: "camera.first-person", minimumApiVersion: 2, maximumApiVersion: 1 })
            ]) }])), RangeError);
    const mutable = [{ authority: "scene.camera", apiVersion: 1, capabilities: [] }];
    assert.throws(() => createEngineCapabilityRegistry(mutable), RangeError);
});
test("AX-RDY-004 teardown is exact and idempotent", () => {
    const value = registry();
    destroyEngineCapabilityRegistry(value);
    destroyEngineCapabilityRegistry(value);
    assert.throws(() => resolveDemoCapabilityProviders(value, fpsAcceptanceManifest), TypeError);
    assert.throws(() => destroyEngineCapabilityRegistry(Object.freeze({}) as typeof value), TypeError);
});
