import assert from "node:assert/strict";
import test from "node:test";
import { destroyAgentAuthoringFacade, findAgentResources, initializeAgentAuthoringFacade, inspectAgentProject,
invokeAgentAuthoringCommand, queryAgentAuthoringCommands } from "../src/app/agent-authoring-facade.ts";

test("AX-APP-606–609 orient, search and invoke through one compact shared command facade", async () => {
    let calls = 0;
    const actions = Object.freeze([Object.freeze({ id: "scene.place", label: "Place Asset", category: "Scene",
        keywords: Object.freeze(["asset", "instantiate"]), help: "Place the selected Asset in the active Scene.", run: () => { calls += 1; } })]);
    const facade = initializeAgentAuthoringFacade(actions, () => Object.freeze({ projectId: "project.1", projectName: "Example",
        workspace: "scene" as const, resourceType: "Scene", resourceName: "Start", resourceId: "scene.1", problemCount: 0,
        nextActions: Object.freeze(["scene.place"]) }), () => Object.freeze([Object.freeze({ type: "scene" as const,
            id: "scene.1", name: "Start" })]));
    assert.equal(facade.commandCount, 1);
    assert.deepEqual(inspectAgentProject(facade).nextActions, ["scene.place"]);
    assert.deepEqual(queryAgentAuthoringCommands(facade, "instantiate").map(value => value.id), ["scene.place"]);
    assert.deepEqual(findAgentResources(facade, "start"), [{ type: "scene", id: "scene.1", name: "Start" }]);
    assert.deepEqual(await invokeAgentAuthoringCommand(facade, "scene.place"),
        { id: "scene.place", label: "Place Asset", category: "Scene" });
    assert.equal(calls, 1);
    destroyAgentAuthoringFacade(facade); destroyAgentAuthoringFacade(facade);
    assert.throws(() => inspectAgentProject(facade), /closed/u);
});

test("AX-APP-607 rejects mutable or malformed summary authority", () => {
    const actions = Object.freeze([Object.freeze({ id: "project.save", label: "Save", category: "Project",
        keywords: Object.freeze(["write"]), help: "Save the current project.", run: () => undefined })]);
    const facade = initializeAgentAuthoringFacade(actions, () => ({ projectId: "p", projectName: "P", workspace: "game",
        resourceType: "Game", resourceName: "G", resourceId: null, problemCount: 0, nextActions: [] }) as never,
    () => Object.freeze([]));
    assert.throws(() => inspectAgentProject(facade), /invalid/u); destroyAgentAuthoringFacade(facade);
});
