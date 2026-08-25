import type { DemoProjectManifest, DemoReadinessRequirements } from "../gameplay/project-readiness.ts";
const commanderId = "02000000000000000000000000000001";
const unitId = "02000000000000000000000000000002";
const factoryId = "02000000000000000000000000000003";
const terrainId = "02000000000000000000000000000004";
const hudId = "02000000000000000000000000000005";
export const rtsAcceptanceManifest = Object.freeze({
    id: "f0000000000000000000000000000002",
    title: "Axiom RTS Acceptance",
    entities: Object.freeze([
        Object.freeze({ id: commanderId, componentTypes: Object.freeze(["camera.strategy", "input.strategy-controller", "strategy.selection",
                "world.transform"]) }),
        Object.freeze({ id: unitId, componentTypes: Object.freeze(["ai.formation-member", "ai.navigation-agent", "prefab.instance",
                "strategy.owner", "world.transform"]) }),
        Object.freeze({ id: factoryId, componentTypes: Object.freeze(["game-data.resource-owner", "strategy.production", "world.transform"]) }),
        Object.freeze({ id: terrainId, componentTypes: Object.freeze(["navigation.surface", "terrain.surface", "world.transform"]) }),
        Object.freeze({ id: hudId, componentTypes: Object.freeze(["ui.data-binding", "ui.fog-map", "ui.hud", "ui.minimap", "world.transform"]) }),
    ]),
    providers: Object.freeze([
        Object.freeze({ id: "12000000000000000000000000000001", capability: "camera.strategy", authority: "scene.camera", entityId: commanderId }),
        Object.freeze({ id: "12000000000000000000000000000002", capability: "flow.win-lose", authority: "gameplay.trigger-runtime", entityId: null }),
        Object.freeze({ id: "12000000000000000000000000000003", capability: "input.strategy", authority: "input.semantic-resolver", entityId: commanderId }),
        Object.freeze({ id: "12000000000000000000000000000004", capability: "navigation.formation", authority: "ai.navigation-mesh", entityId: unitId }),
        Object.freeze({ id: "12000000000000000000000000000005", capability: "navigation.terrain", authority: "ai.navigation-mesh", entityId: terrainId }),
        Object.freeze({ id: "12000000000000000000000000000006", capability: "prefab.units", authority: "entity.prefab-template", entityId: unitId }),
        Object.freeze({ id: "12000000000000000000000000000007", capability: "strategy.commands", authority: "input.semantic-resolver", entityId: commanderId }),
        Object.freeze({ id: "12000000000000000000000000000008", capability: "strategy.ownership", authority: "game-data.store", entityId: unitId }),
        Object.freeze({ id: "12000000000000000000000000000009", capability: "strategy.production",
            authority: "gameplay.resource-production-queue", entityId: factoryId }),
        Object.freeze({ id: "1200000000000000000000000000000a", capability: "strategy.resources",
            authority: "gameplay.resource-production-queue", entityId: factoryId }),
        Object.freeze({ id: "1200000000000000000000000000000b", capability: "strategy.selection",
            authority: "interaction.scene-picking", entityId: commanderId }),
        Object.freeze({ id: "1200000000000000000000000000000c", capability: "ui.fog-of-war",
            authority: "render.fog-minimap-projection", entityId: hudId }),
        Object.freeze({ id: "1200000000000000000000000000000d", capability: "ui.hud", authority: "ui.data-binding", entityId: hudId }),
        Object.freeze({ id: "1200000000000000000000000000000e", capability: "ui.minimap",
            authority: "render.fog-minimap-projection", entityId: hudId }),
    ]),
    inputActions: Object.freeze([
        Object.freeze({ id: "strategy.command", bindings: Object.freeze(["gamepad.face-south", "pointer.secondary"]) }),
        Object.freeze({ id: "strategy.pan", bindings: Object.freeze(["keyboard.wasd", "pointer.edge-pan"]) }),
        Object.freeze({ id: "strategy.select", bindings: Object.freeze(["gamepad.face-west", "pointer.primary"]) }),
        Object.freeze({ id: "strategy.zoom", bindings: Object.freeze(["gamepad.right-stick-y", "pointer.wheel"]) }),
    ]),
    flowNodes: Object.freeze([
        Object.freeze({ id: "52000000000000000000000000000001", kind: "entry", next: Object.freeze(["52000000000000000000000000000002"]) }),
        Object.freeze({ id: "52000000000000000000000000000002", kind: "action",
            next: Object.freeze(["52000000000000000000000000000003", "52000000000000000000000000000004"]) }),
        Object.freeze({ id: "52000000000000000000000000000003", kind: "success", next: Object.freeze([]) }),
        Object.freeze({ id: "52000000000000000000000000000004", kind: "failure", next: Object.freeze([]) }),
    ]),
}) satisfies DemoProjectManifest;
export const rtsAcceptanceRequirements = Object.freeze({
    requiredCapabilities: Object.freeze(["camera.strategy", "flow.win-lose", "input.strategy", "navigation.formation", "navigation.terrain",
        "prefab.units", "strategy.commands", "strategy.ownership", "strategy.production", "strategy.resources", "strategy.selection",
        "ui.fog-of-war", "ui.hud", "ui.minimap"]),
    requiredComponentTypes: Object.freeze(["ai.formation-member", "ai.navigation-agent", "camera.strategy", "game-data.resource-owner",
        "input.strategy-controller", "navigation.surface", "prefab.instance", "strategy.owner", "strategy.production", "strategy.selection",
        "terrain.surface", "ui.data-binding", "ui.fog-map", "ui.hud", "ui.minimap", "world.transform"]),
    requiredInputActions: Object.freeze(["strategy.command", "strategy.pan", "strategy.select", "strategy.zoom"]),
    requireSuccessPath: true,
    requireFailurePath: true,
}) satisfies DemoReadinessRequirements;
