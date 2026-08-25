import assert from "node:assert/strict";
import test from "node:test";
import { fpsAcceptanceManifest } from "../src/conformance/fps-project-fixture.ts";
import { createFlowPresentationPlayOwner, destroyFlowPresentationPlayOwner } from "../src/gameplay/flow-presentation-play-owner.ts";
import { createCoreRuntimeComponentFactories } from "../src/gameplay/core-runtime-component-factories.ts";
import { materializeTemplateComponents } from "../src/project/template-component-materializer.ts";
test("AX-PLY-011/012 own deterministic trigger, objective, outcome, route and HUD flow", () => {
    const factories = createCoreRuntimeComponentFactories(), entities = Object.freeze(fpsAcceptanceManifest.entities.flatMap(entity => {
        const kinds = Object.freeze(entity.componentTypes.filter(kind => ["event.area-trigger", "event.objective-gate", "ui.data-binding", "ui.hud"]
            .includes(kind)));
        return kinds.length === 0 ? [] : [Object.freeze({ entityId: entity.id,
                components: materializeTemplateComponents(entity.id, kinds, factories).components })];
    })), owner = createFlowPresentationPlayOwner(entities, fpsAcceptanceManifest.flowNodes, Object.freeze({
        setDoorOpen: Object.freeze((_entityId: string, _open: boolean) => Object.freeze({ priorOpen: false }))
    })), receipt = owner.activate("01000000000000000000000000000003", true);
    assert.deepEqual(receipt, Object.freeze({ sequence: 1, triggerEntityId: "01000000000000000000000000000003", objectiveComplete: true,
        outcome: "success", routeNodeId: "51000000000000000000000000000003", hudText: "Objective complete", doorPriorOpen: false }));
    assert.deepEqual(owner.capabilities, ["event.door", "event.objective", "flow.ending", "ui.hud"]);
    destroyFlowPresentationPlayOwner(owner);
    assert.equal(owner.closed, true);
});
