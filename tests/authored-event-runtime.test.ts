import assert from "node:assert/strict";
import test from "node:test";
import { createAuthoredEventRuntime, destroyAuthoredEventRuntime,
readAuthoredEventRuntimeTrace, serviceAuthoredEventRuntime, serviceAuthoredEventRuntimeWithRetry } from "../src/gameplay/authored-event-runtime.ts";
import { createEventRetryPolicy, destroyEventRetryPolicy, readEventDeadLetters } from "../src/gameplay/event-retry-policy.ts";
import type { EffectLane, EffectLanePreparer } from "../src/gameplay/effect-transaction-coordinator.ts";
const id = (value: string) => value.repeat(32), preparers = (trace: string[]) => Object
    .freeze(Object
    .fromEntries((["data", "spawn", "scene", "ui", "event"] as EffectLane[]).map(lane => [lane, Object.freeze((() => Object.freeze({ commit: () =>
    trace.push(lane), rollback: () => trace.push(`undo:${lane}`) })) as EffectLanePreparer)]))) as Readonly<Record<EffectLane, EffectLanePreparer>>;
test("AX-EVT-017–020 drain, gate, transact and retain bounded causal trace", () => {
    const commits: string[] = [], runtime = createAuthoredEventRuntime(Object.freeze([Object.freeze({ id: id("a"), kind: "data.changed", dueTick: 2,
            conditions: Object.freeze([Object.freeze({ kind: "data" as const, key: "player.health", operator: "gte" as const, value: 1 })]),
            effects: Object.freeze([Object.freeze({ lane: "ui" as const, typeId: "ui.health", payload: null })]) }),
        Object.freeze({ id: id("b"), kind: "input.action", dueTick: 2, conditions: Object.freeze([Object.freeze({ kind: "input" as const,
                    key: "action.use", operator: "active" as const, value: true as const })]), effects: Object.freeze([]) })]), 1);
    const receipts = serviceAuthoredEventRuntime(runtime, 2, 4, Object.freeze({ "player.health": 4 }), new Set(), new Set(), preparers(commits));
    assert.deepEqual(receipts.map(value => [value.eventId, value.passed, value.effectCount]), [[id("a"), true, 1], [id("b"), false, 0]]);
    assert.deepEqual(commits, ["ui"]);
    assert.equal(readAuthoredEventRuntimeTrace(runtime).length, 1);
    destroyAuthoredEventRuntime(runtime);
    assert.equal(runtime.closed, true);
});
test("AX-EVT-031 retries effect failures then dead-letters exhaustion", () => {
    const runtime = createAuthoredEventRuntime(Object.freeze([
        Object.freeze({ id: id("a"), kind: "ui.action", dueTick: 0, conditions: Object.freeze([]), effects: Object.freeze([
                Object.freeze({ lane: "ui" as const, typeId: "ui.set", payload: null })
            ]) })
    ]), 8), policy = createEventRetryPolicy(1, 2, 8), entries = (["data", "spawn", "scene", "ui", "event"] as EffectLane[]).map(lane => [lane,
        Object.freeze(() => Object.freeze({ commit: () => {
                throw new Error("boom");
            }, rollback: () => undefined }))]), failing = Object.freeze(Object.fromEntries(entries)) as Readonly<Record<EffectLane, EffectLanePreparer>>;
    assert.equal(serviceAuthoredEventRuntimeWithRetry(runtime, policy, 0, 1, Object.freeze({}), new Set(), new Set(), failing)[0]!.failedCondition, -2);
    serviceAuthoredEventRuntimeWithRetry(runtime, policy, 2, 1, Object.freeze({}), new Set(), new Set(), failing);
    assert.equal(readEventDeadLetters(policy).length, 1);
    destroyEventRetryPolicy(policy);
    destroyAuthoredEventRuntime(runtime);
});
