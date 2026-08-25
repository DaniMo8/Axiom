import type { DemoProjectManifest, DemoReadinessRequirements } from "../gameplay/project-readiness.ts";
const playerId = "01000000000000000000000000000001";
const enemyId = "01000000000000000000000000000002";
const doorId = "01000000000000000000000000000003";
const hudId = "01000000000000000000000000000004";
export const fpsAcceptanceManifest = Object.freeze({
    id: "f0000000000000000000000000000001",
    title: "Axiom FPS Acceptance",
    entities: Object.freeze([
        Object.freeze({ id: playerId, componentTypes: Object.freeze(["camera.first-person", "combat.damageable", "combat.weapon",
                "input.semantic-controller", "physics.character-controller", "world.transform"]) }),
        Object.freeze({ id: enemyId, componentTypes: Object.freeze(["ai.navigation-agent", "ai.patrol", "combat.damageable",
                "navigation.surface", "world.transform"]) }),
        Object.freeze({ id: doorId, componentTypes: Object.freeze(["event.area-trigger", "event.objective-gate", "interactive.open",
                "world.transform"]) }),
        Object.freeze({ id: hudId, componentTypes: Object.freeze(["ui.data-binding", "ui.hud", "world.transform"]) }),
    ]),
    providers: Object.freeze([
        Object.freeze({ id: "11000000000000000000000000000001", capability: "camera.first-person", authority: "scene.camera", entityId: playerId }),
        Object.freeze({ id: "11000000000000000000000000000002", capability: "combat.damage", authority: "game-data.store", entityId: playerId }),
        Object.freeze({ id: "11000000000000000000000000000003", capability: "combat.weapon", authority: "interaction.raycast", entityId: playerId }),
        Object.freeze({ id: "11000000000000000000000000000004", capability: "event.door", authority: "gameplay.trigger-runtime", entityId: doorId }),
        Object.freeze({ id: "11000000000000000000000000000005", capability: "event.objective", authority: "gameplay.trigger-runtime", entityId: doorId }),
        Object.freeze({ id: "11000000000000000000000000000006", capability: "flow.ending", authority: "scene-flow.state", entityId: null }),
        Object.freeze({ id: "11000000000000000000000000000007", capability: "flow.scene-transition", authority: "scene-flow.routes", entityId: null }),
        Object.freeze({ id: "11000000000000000000000000000008", capability: "input.player", authority: "input.semantic-resolver", entityId: playerId }),
        Object.freeze({ id: "11000000000000000000000000000009", capability: "navigation.patrol", authority: "ai.navigation-mesh", entityId: enemyId }),
        Object.freeze({ id: "1100000000000000000000000000000a", capability: "physics.character",
            authority: "physics.character-controller", entityId: playerId }),
        Object.freeze({ id: "1100000000000000000000000000000b", capability: "ui.hud", authority: "ui.data-binding", entityId: hudId }),
    ]),
    inputActions: Object.freeze([
        Object.freeze({ id: "player.fire", bindings: Object.freeze(["gamepad.right-trigger", "pointer.primary"]) }),
        Object.freeze({ id: "player.interact", bindings: Object.freeze(["gamepad.face-west", "keyboard.key-e"]) }),
        Object.freeze({ id: "player.look", bindings: Object.freeze(["gamepad.right-stick", "pointer.delta"]) }),
        Object.freeze({ id: "player.move", bindings: Object.freeze(["gamepad.left-stick", "keyboard.wasd"]) }),
    ]),
    flowNodes: Object.freeze([
        Object.freeze({ id: "51000000000000000000000000000001", kind: "entry", next: Object.freeze(["51000000000000000000000000000002"]) }),
        Object.freeze({ id: "51000000000000000000000000000002", kind: "action",
            next: Object.freeze(["51000000000000000000000000000003", "51000000000000000000000000000004"]) }),
        Object.freeze({ id: "51000000000000000000000000000003", kind: "success", next: Object.freeze([]) }),
        Object.freeze({ id: "51000000000000000000000000000004", kind: "failure", next: Object.freeze([]) }),
    ]),
}) satisfies DemoProjectManifest;
export const fpsAcceptanceRequirements = Object.freeze({
    requiredCapabilities: Object.freeze(["camera.first-person", "combat.damage", "combat.weapon", "event.door", "event.objective",
        "flow.ending", "flow.scene-transition", "input.player", "navigation.patrol", "physics.character", "ui.hud"]),
    requiredComponentTypes: Object.freeze(["ai.navigation-agent", "ai.patrol", "camera.first-person", "combat.damageable", "combat.weapon",
        "event.area-trigger", "event.objective-gate", "input.semantic-controller", "interactive.open", "navigation.surface", "physics.character-controller",
        "ui.data-binding", "ui.hud", "world.transform"]),
    requiredInputActions: Object.freeze(["player.fire", "player.interact", "player.look", "player.move"]),
    requireSuccessPath: true,
    requireFailurePath: true,
}) satisfies DemoReadinessRequirements;
