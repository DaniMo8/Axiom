import assert from "node:assert/strict";
import test from "node:test";
import { composeGameOverviewProjection, type GameOverviewSnapshot } from "../runtime/game-overview-projection.ts";

const freeze = <T>(value: T): T => {
    if (typeof value === "object" && value !== null && !Object.isFrozen(value)) {
        for (const child of Object.values(value))
            freeze(child);
        Object.freeze(value);
    }
    return value;
};
const base = (): GameOverviewSnapshot => freeze({ schema: "axiom.game-overview-input/1" as const,
    projectId: "project:demo", projectRevision: 12, gameId: "game:main", gameName: "Demo Game",
    startScene: { id: "scene:start", name: "Start" }, readiness: { blockers: [], warnings: [
        { id: "warning:captions", message: "Captions need review", actionId: "game.audio.captions" },
    ] }, play: { mode: "edit" as const, busy: false }, checklist: [
        { id: "assets", label: "Import an asset", complete: true, actionId: "workspace.assets" },
        { id: "build", label: "Build the game", complete: false, actionId: "game.build.start" },
    ], qualityTarget: "balanced" as const, recentScenes: [
        { id: "scene:start", name: "Start", lastOpenedRevision: 12 },
        { id: "scene:town", name: "Town", lastOpenedRevision: 10 },
    ], lastBuild: { id: "build:web", status: "succeeded" as const, projectRevision: 10, target: "web",
        completedAt: "2026-08-24T18:00:00.000Z", outputHash: "a".repeat(64) } });

test("projects one shared creator and agent overview without source aliases", () => {
    const input = base(), result = composeGameOverviewProjection(input);
    assert.equal(result.readiness.state, "ready");
    assert.equal(result.readiness.summary, "Ready with 1 warning");
    assert.deepEqual(result.play.action, { id: "game.play.start", label: "Play", enabled: true, unavailableReason: null });
    assert.equal(result.build.freshness, "stale");
    assert.equal(result.checklist.completed, 1);
    assert.equal(result.checklist.next?.id, "build");
    assert.notEqual(result.recentScenes, input.recentScenes);
    assert.notEqual(result.checklist.steps, input.checklist);
    assert.ok(Object.isFrozen(result) && Object.isFrozen(result.build) && Object.isFrozen(result.recentScenes));
});

test("missing start Scene gates Play and Build with the same plain-language reason", () => {
    const input = structuredClone(base()) as unknown as GameOverviewSnapshot;
    (input as unknown as { startScene: null }).startScene = null;
    const result = composeGameOverviewProjection(freeze(input));
    assert.equal(result.readiness.firstProblemActionId, "game.start-scene.choose");
    assert.equal(result.play.action.enabled, false);
    assert.equal(result.build.action.enabled, false);
    assert.equal(result.play.action.unavailableReason, "Choose a start scene first");
    assert.equal(result.build.action.unavailableReason, "Choose a start scene first");
});

test("Play isolation is presented honestly and never becomes build or mutation authority", () => {
    const input = structuredClone(base()) as unknown as GameOverviewSnapshot;
    (input as unknown as { play: { mode: "playing"; busy: false } }).play = { mode: "playing", busy: false };
    const result = composeGameOverviewProjection(freeze(input));
    assert.deepEqual(result.play.action, { id: "game.play.pause", label: "Pause", enabled: true, unavailableReason: null });
    assert.equal(result.build.action.enabled, false);
    assert.equal(result.build.action.unavailableReason, "Stop Play before building");
    assert.equal("run" in result.play.action || "retry" in result.play.action || "commit" in result.play.action, false);
});

test("rejects hostile ownership, non-canonical collections, and incoherent build evidence", () => {
    assert.throws(() => composeGameOverviewProjection(structuredClone(base())), /frozen/u);
    const unsorted = structuredClone(base()) as unknown as GameOverviewSnapshot;
    (unsorted as unknown as { checklist: unknown[] }).checklist.reverse();
    assert.throws(() => composeGameOverviewProjection(freeze(unsorted)), /non-canonical/u);
    const futureBuild = structuredClone(base()) as unknown as GameOverviewSnapshot;
    (futureBuild as unknown as { lastBuild: { projectRevision: number } }).lastBuild.projectRevision = 13;
    assert.throws(() => composeGameOverviewProjection(freeze(futureBuild)), /incoherent/u);
});

test("is deterministic and leaves input bytes unchanged", () => {
    const input = base(), before = JSON.stringify(input), first = composeGameOverviewProjection(input), second = composeGameOverviewProjection(input);
    assert.deepEqual(first, second);
    assert.equal(JSON.stringify(first), JSON.stringify(second));
    assert.equal(JSON.stringify(input), before);
});
