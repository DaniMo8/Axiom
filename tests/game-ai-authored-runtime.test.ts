import assert from "node:assert/strict";
import test from "node:test";
import { advanceGameAiCoordinator,
createGameAiCoordinator, destroyGameAiCoordinator, replaceGameAiCoordinatorAuthoredProgram } from "../src/app/game-ai-coordinator.ts";
const id = (value: number) => value.toString(16).padStart(32, "0");
test("AX-APP-355 replaces the live scheduler with exact authored state identity", () => {
    const owner = createGameAiCoordinator(), receipt = replaceGameAiCoordinatorAuthoredProgram(owner, id(1), id(2), id(3), "combat", "target.visible");
    assert.equal(receipt.state, id(2));
    assert.equal(receipt.activeTask, "combat");
    assert.equal(receipt.blackboard["target.visible"], id(2));
    assert.equal(advanceGameAiCoordinator(owner, "none", 1).state, id(2));
    destroyGameAiCoordinator(owner);
});
test("AX-APP-355 preserves live authority when candidate IDs fail", () => {
    const owner = createGameAiCoordinator();
    assert.throws(() => replaceGameAiCoordinatorAuthoredProgram(owner, "bad", id(2), id(3)));
    assert.equal(advanceGameAiCoordinator(owner, "none", 1).state, "Patrol");
    destroyGameAiCoordinator(owner);
});
test("AX-APP-355 rejects unknown task catalogue entries without replacing the live program", () => {
    const owner = createGameAiCoordinator();
    assert.throws(() => replaceGameAiCoordinatorAuthoredProgram(owner, id(1), id(2), id(3), "fly", "agent.mode"), /task/u);
    assert.equal(advanceGameAiCoordinator(owner, "none", 1).state, "Patrol");
    destroyGameAiCoordinator(owner);
});
