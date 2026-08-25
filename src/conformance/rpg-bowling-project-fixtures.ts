import type { DemoProjectManifest, DemoReadinessRequirements } from "../gameplay/project-readiness.ts";
const rpgPlayerId = "03000000000000000000000000000001";
const rpgQuestGiverId = "03000000000000000000000000000002";
const rpgPortalId = "03000000000000000000000000000003";
const rpgHudId = "03000000000000000000000000000004";
export const rpgAcceptanceManifest = Object.freeze({
    id: "f0000000000000000000000000000003",
    title: "Axiom RPG Acceptance",
    entities: Object.freeze([
        Object.freeze({ id: rpgPlayerId, componentTypes: Object.freeze(["animation.state-graph", "data.equipment", "data.stats",
                "input.semantic-controller", "physics.character-controller", "world.transform"]) }),
        Object.freeze({ id: rpgQuestGiverId, componentTypes: Object.freeze(["event.dialogue", "event.quest", "world.transform"]) }),
        Object.freeze({ id: rpgPortalId, componentTypes: Object.freeze(["event.checkpoint", "event.portal", "world.transform"]) }),
        Object.freeze({ id: rpgHudId, componentTypes: Object.freeze(["ui.data-binding", "ui.hud", "world.transform"]) }),
    ]),
    providers: Object.freeze([
        Object.freeze({ id: "13000000000000000000000000000001", capability: "animation.state-graph", authority: "animation.player", entityId: rpgPlayerId }),
        Object.freeze({ id: "13000000000000000000000000000002", capability: "data.campaign-flags", authority: "scene-flow.state", entityId: null }),
        Object.freeze({ id: "13000000000000000000000000000003", capability: "data.checkpoint", authority: "project.workspace", entityId: rpgPortalId }),
        Object.freeze({ id: "13000000000000000000000000000004", capability: "data.equipment", authority: "game-data.store", entityId: rpgPlayerId }),
        Object.freeze({ id: "13000000000000000000000000000005", capability: "data.stats", authority: "game-data.store", entityId: rpgPlayerId }),
        Object.freeze({ id: "13000000000000000000000000000006", capability: "event.cinematic", authority: "gameplay.trigger-runtime", entityId: null }),
        Object.freeze({ id: "13000000000000000000000000000007", capability: "event.dialogue",
            authority: "gameplay.trigger-runtime", entityId: rpgQuestGiverId }),
        Object.freeze({ id: "13000000000000000000000000000008", capability: "event.encounter", authority: "gameplay.trigger-runtime", entityId: null }),
        Object.freeze({ id: "13000000000000000000000000000009", capability: "event.quest", authority: "gameplay.trigger-runtime", entityId: rpgQuestGiverId }),
        Object.freeze({ id: "1300000000000000000000000000000a", capability: "flow.ending", authority: "scene-flow.state", entityId: null }),
        Object.freeze({ id: "1300000000000000000000000000000b", capability: "flow.scene-transition", authority: "scene-flow.routes", entityId: rpgPortalId }),
        Object.freeze({ id: "1300000000000000000000000000000c", capability: "input.player", authority: "input.semantic-resolver", entityId: rpgPlayerId }),
        Object.freeze({ id: "1300000000000000000000000000000d", capability: "physics.character",
            authority: "physics.character-controller", entityId: rpgPlayerId }),
        Object.freeze({ id: "1300000000000000000000000000000e", capability: "ui.hud", authority: "ui.data-binding", entityId: rpgHudId }),
    ]),
    inputActions: Object.freeze([
        Object.freeze({ id: "player.interact", bindings: Object.freeze(["gamepad.face-west", "keyboard.key-e"]) }),
        Object.freeze({ id: "player.look", bindings: Object.freeze(["gamepad.right-stick", "pointer.delta"]) }),
        Object.freeze({ id: "player.move", bindings: Object.freeze(["gamepad.left-stick", "keyboard.wasd"]) }),
    ]),
    flowNodes: Object.freeze([
        Object.freeze({ id: "53000000000000000000000000000001", kind: "entry", next: Object.freeze(["53000000000000000000000000000002"]) }),
        Object.freeze({ id: "53000000000000000000000000000002", kind: "action",
            next: Object.freeze(["53000000000000000000000000000003", "53000000000000000000000000000004"]) }),
        Object.freeze({ id: "53000000000000000000000000000003", kind: "success", next: Object.freeze([]) }),
        Object.freeze({ id: "53000000000000000000000000000004", kind: "failure", next: Object.freeze([]) }),
    ]),
}) satisfies DemoProjectManifest;
export const rpgAcceptanceRequirements = Object.freeze({
    requiredCapabilities: Object.freeze(["animation.state-graph", "data.campaign-flags", "data.checkpoint", "data.equipment", "data.stats",
        "event.cinematic", "event.dialogue", "event.encounter", "event.quest", "flow.ending", "flow.scene-transition", "input.player",
        "physics.character", "ui.hud"]),
    requiredComponentTypes: Object.freeze(["animation.state-graph", "data.equipment", "data.stats", "event.checkpoint", "event.dialogue",
        "event.portal", "event.quest", "input.semantic-controller", "physics.character-controller", "ui.data-binding", "ui.hud", "world.transform"]),
    requiredInputActions: Object.freeze(["player.interact", "player.look", "player.move"]),
    requireSuccessPath: true,
    requireFailurePath: true,
}) satisfies DemoReadinessRequirements;
const bowlingBallId = "04000000000000000000000000000001";
const bowlingRackId = "04000000000000000000000000000002";
const bowlingLaneId = "04000000000000000000000000000003";
const bowlingHudId = "04000000000000000000000000000004";
export const bowlingAcceptanceManifest = Object.freeze({
    id: "f0000000000000000000000000000004",
    title: "Axiom Ten Pin Bowling Acceptance",
    entities: Object.freeze([
        Object.freeze({ id: bowlingBallId, componentTypes: Object.freeze(["input.ball-controller", "physics.rigid-body", "world.transform"]) }),
        Object.freeze({ id: bowlingRackId, componentTypes: Object.freeze(["physics.compound-collider", "prefab.instance", "world.transform"]) }),
        Object.freeze({ id: bowlingLaneId, componentTypes: Object.freeze(["event.contact-trigger", "physics.static-collider", "world.transform"]) }),
        Object.freeze({ id: bowlingHudId, componentTypes: Object.freeze(["ui.data-binding", "ui.hud", "world.transform"]) }),
    ]),
    providers: Object.freeze([
        Object.freeze({ id: "14000000000000000000000000000001", capability: "data.derived-scoring", authority: "game-data.store", entityId: null }),
        Object.freeze({ id: "14000000000000000000000000000002", capability: "event.round-flow", authority: "gameplay.trigger-runtime", entityId: null }),
        Object.freeze({ id: "14000000000000000000000000000003", capability: "input.ball", authority: "input.semantic-resolver", entityId: bowlingBallId }),
        Object.freeze({ id: "14000000000000000000000000000004", capability: "physics.angular-body", authority: "physics.world", entityId: bowlingBallId }),
        Object.freeze({ id: "14000000000000000000000000000005", capability: "physics.compound-collider", authority: "physics.world", entityId: bowlingRackId }),
        Object.freeze({ id: "14000000000000000000000000000006", capability: "physics.contact-events", authority: "physics.world", entityId: bowlingLaneId }),
        Object.freeze({ id: "14000000000000000000000000000007", capability: "physics.replay", authority: "physics.replay", entityId: null }),
        Object.freeze({ id: "14000000000000000000000000000008", capability: "physics.settle-events", authority: "physics.world", entityId: bowlingRackId }),
        Object.freeze({ id: "14000000000000000000000000000009", capability: "prefab.rack", authority: "entity.prefab-template", entityId: bowlingRackId }),
        Object.freeze({ id: "1400000000000000000000000000000a", capability: "ui.scorecard", authority: "ui.data-binding", entityId: bowlingHudId }),
    ]),
    inputActions: Object.freeze([
        Object.freeze({ id: "ball.aim", bindings: Object.freeze(["gamepad.left-stick", "pointer.delta"]) }),
        Object.freeze({ id: "ball.release", bindings: Object.freeze(["gamepad.face-south", "pointer.primary"]) }),
        Object.freeze({ id: "ball.spin", bindings: Object.freeze(["gamepad.right-stick", "pointer.secondary-drag"]) }),
    ]),
    flowNodes: Object.freeze([
        Object.freeze({ id: "54000000000000000000000000000001", kind: "entry", next: Object.freeze(["54000000000000000000000000000002"]) }),
        Object.freeze({ id: "54000000000000000000000000000002", kind: "action",
            next: Object.freeze(["54000000000000000000000000000003", "54000000000000000000000000000004"]) }),
        Object.freeze({ id: "54000000000000000000000000000003", kind: "success", next: Object.freeze([]) }),
        Object.freeze({ id: "54000000000000000000000000000004", kind: "failure", next: Object.freeze([]) }),
    ]),
}) satisfies DemoProjectManifest;
export const bowlingAcceptanceRequirements = Object.freeze({
    requiredCapabilities: Object.freeze(["data.derived-scoring", "event.round-flow", "input.ball", "physics.angular-body",
        "physics.compound-collider", "physics.contact-events", "physics.replay", "physics.settle-events", "prefab.rack", "ui.scorecard"]),
    requiredComponentTypes: Object.freeze(["event.contact-trigger", "input.ball-controller", "physics.compound-collider", "physics.rigid-body",
        "physics.static-collider", "prefab.instance", "ui.data-binding", "ui.hud", "world.transform"]),
    requiredInputActions: Object.freeze(["ball.aim", "ball.release", "ball.spin"]),
    requireSuccessPath: true,
    requireFailurePath: true,
}) satisfies DemoReadinessRequirements;
