import assert from "node:assert/strict";
import test from "node:test";
import { fpsAcceptanceManifest } from "../src/conformance/fps-project-fixture.ts";
import { createEngineCapabilityRegistry, destroyEngineCapabilityRegistry, resolveDemoCapabilityProviders } from "../src/gameplay/engine-capability-registry.ts";
const capability = (id: string) => Object.freeze({ id, minimumApiVersion: 1, maximumApiVersion: 1 });
test("FPS ordinary authored project resolves all awaited live owners", () => {
    const registry = createEngineCapabilityRegistry(Object.freeze([
        Object.freeze({ authority: "ai.navigation-mesh", apiVersion: 1, capabilities: Object.freeze([capability("navigation.patrol")]) }),
        Object.freeze({ authority: "game-data.store", apiVersion: 1, capabilities: Object.freeze([capability("combat.damage")]) }),
        Object.freeze({ authority: "gameplay.trigger-runtime", apiVersion: 1,
            capabilities: Object.freeze([capability("event.door"), capability("event.objective")]) }),
        Object.freeze({ authority: "input.semantic-resolver", apiVersion: 1, capabilities: Object.freeze([capability("input.player")]) }),
        Object.freeze({ authority: "interaction.raycast", apiVersion: 1, capabilities: Object.freeze([capability("combat.weapon")]) }),
        Object.freeze({ authority: "physics.character-controller", apiVersion: 1, capabilities: Object.freeze([capability("physics.character")]) }),
        Object.freeze({ authority: "scene-flow.routes", apiVersion: 1, capabilities: Object.freeze([capability("flow.scene-transition")]) }),
        Object.freeze({ authority: "scene-flow.state", apiVersion: 1, capabilities: Object.freeze([capability("flow.ending")]) }),
        Object.freeze({ authority: "scene.camera", apiVersion: 1, capabilities: Object.freeze([capability("camera.first-person")]) }),
        Object.freeze({ authority: "ui.data-binding", apiVersion: 1, capabilities: Object.freeze([capability("ui.hud")]) }),
    ])), report = resolveDemoCapabilityProviders(registry, fpsAcceptanceManifest);
    assert.deepEqual(report, Object.freeze({ ready: true, resolvedProviderCount: 11, findings: Object.freeze([]) }));
    destroyEngineCapabilityRegistry(registry);
});
