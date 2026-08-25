import assert from "node:assert/strict";
import test from "node:test";
import { createGameDataSchema, destroyGameDataSchema } from "../src/game-data/game-data-schema.ts";
import { allocateGameDataOwner, beginGameDataTransaction, commitGameDataTransaction, createGameDataStore,
destroyGameDataStore, readGameDataNumericByKey, releaseGameDataOwner, setGameDataBaseValueByKey } from "../src/game-data/game-data-store.ts";
import { createCausalTrace, destroyCausalTrace, readCausalTraceSnapshot } from "../src/gameplay/causal-trace.ts";
import { createTriggerProgram, destroyTriggerProgram } from "../src/gameplay/trigger-program.ts";
import { createTriggerRuntime, destroyTriggerRuntime,
drainTriggerIntents, encodeTriggerRuntimeState, executeTriggerCascade, forkTriggerRuntime, readTriggerRuntimeSnapshot, readTriggerObjectiveState,
resetTriggerRuntime, restoreTriggerRuntimeState, setTriggerObjectiveState, type TriggerRuntimeRule } from "../src/gameplay/trigger-runtime.ts";
const id = (value: number): string => value.toString(16).padStart(32, "0"), player = id(999);
function gameData() {
    const schema = createGameDataSchema(Object.freeze([
        Object.freeze({ id: id(1), kind: "u32" as const, scope: "campaign" as const, minimum: 0, maximum: 100,
            defaultValue: 100, rounding: "nearest-even" as const }),
        Object.freeze({ id: id(2), kind: "u32" as const, scope: "campaign" as const, minimum: 0, maximum: 100,
            defaultValue: 0, rounding: "nearest-even" as const }),
    ]), Object.freeze([]), Object.freeze([])), store = createGameDataStore(schema, 1, 0, 0, 32, 32), owner = allocateGameDataOwner(store, player);
    return { schema, store, owner };
}
const numericCondition = (key: number, comparison: string, value: number) => Object.freeze({ kind: "numeric", key, comparison, value });
const triggerCondition = (triggerId: string, delayed = false) => Object.freeze({ kind: "trigger", triggerId, delayed, fired: true });
const numericEffect = (key: number, operation: string, value: number) => Object.freeze({ kind: "numeric", key, operation, value });
const objectiveEffect = (objective: number, state: string) => Object.freeze({ kind: "objective", objective, state });
const intentEffect = (kind: "event" | "scene" | "ending", value: number) => Object.freeze({ kind, id: id(500 + value), value });
const rule = (value: number, conditions: readonly object[], effects: readonly object[], rearm:
"always" | "once" | "cooldown" = "once") => Object.freeze({ id: id(value), conditions: Object.freeze([...conditions]), root: conditions.length - 1,
    effects: Object.freeze([...effects]), rearm, cooldownTicks: rearm === "cooldown" ? 2 : 0 }) as TriggerRuntimeRule;
test("AX-TRG-019/020 read and reversibly publish objective state", () => {
    const program = createTriggerProgram(Object.freeze([Object.freeze({ id: id(10), readKeys: Object.freeze([0]),
            instantDependencies: Object.freeze([]) })]), 1), runtime = createTriggerRuntime(program, Object.freeze([rule(10,
            [numericCondition(0, "eq", 0)], [])]), Object.freeze([Object.freeze({ id: id(100), initialState: "hidden" as const })]), 1, 1, 1, 0, null);
    assert.equal(readTriggerObjectiveState(runtime, id(100)), "hidden");
    setTriggerObjectiveState(runtime, id(100), "active");
    assert.equal(readTriggerObjectiveState(runtime, id(100)), "active");
    setTriggerObjectiveState(runtime, id(100), "hidden");
    assert.equal(readTriggerObjectiveState(runtime, id(100)), "hidden");
    destroyTriggerRuntime(runtime);
    destroyTriggerProgram(program);
});
test("AX-TRG-009–012 execute sparse dependency waves atomically and publish objectives/intents/trace", () => {
    const data = gameData(), program = createTriggerProgram(Object.freeze([
        Object.freeze({ id: id(10), readKeys: Object.freeze([0]), instantDependencies: Object.freeze([]) }),
        Object.freeze({ id: id(20), readKeys: Object.freeze([]),
            instantDependencies: Object.freeze([Object.freeze({ triggerId: id(10), delayed: false })]) }),
    ]), 2), trace = createCausalTrace(16, 256), runtime = createTriggerRuntime(program, Object.freeze([
        rule(20, [triggerCondition(id(10))], [numericEffect(1, "add", 5), intentEffect("scene", 2)]),
        rule(10, [numericCondition(0, "le", 50)], [numericEffect(1, "set", 10), objectiveEffect(0, "active"), intentEffect("event", 1)]),
    ]), Object.freeze([Object.freeze({ id: id(100), initialState: "hidden" as const })]), 8, 32, 32, 8, trace);
    const transaction = beginGameDataTransaction(data.store, 0);
    setGameDataBaseValueByKey(transaction, data.owner, 0, 40);
    commitGameDataTransaction(transaction);
    const receipt = executeTriggerCascade(runtime, data.store, data.owner, Object.freeze([0]), 1), snapshot = readTriggerRuntimeSnapshot(runtime);
    assert.deepEqual(receipt, { tick: 1, waves: 2, evaluations: 2, effects: 5, storeGeneration: data.store.generation,
        objectiveGeneration: 1, intentCount: 2 });
    assert.equal(readGameDataNumericByKey(data.store, data.owner, 1), 15);
    assert.equal(snapshot.objectives[0]!.state, "active");
    assert.deepEqual(snapshot.priorOutcomes, [true, true]);
    assert.deepEqual(snapshot.pendingIntents.map(value => value.kind), ["event", "scene"]);
    assert.deepEqual(readCausalTraceSnapshot(trace).records.map(value => value.triggerRank), [0, 1]);
    assert.deepEqual(drainTriggerIntents(runtime).intents.map(value => value.kind), ["event", "scene"]);
    assert.equal(runtime.pendingIntentCount, 0);
    const second = executeTriggerCascade(runtime, data.store, data.owner, Object.freeze([0]), 2);
    assert.equal(second.effects, 0);
    assert.equal(readGameDataNumericByKey(data.store, data.owner, 1), 15);
    destroyTriggerRuntime(runtime);
    destroyCausalTrace(trace);
    destroyTriggerProgram(program);
    destroyGameDataStore(data.store);
    destroyGameDataSchema(data.schema);
});
test("AX-TRG-010 ceiling failure preserves store, objectives, firing, intents, and trace", () => {
    const data = gameData(), program = createTriggerProgram(Object.freeze([
        Object.freeze({ id: id(10), readKeys: Object.freeze([0]), instantDependencies: Object.freeze([]) }),
    ]), 2), trace = createCausalTrace(8, 64), runtime = createTriggerRuntime(program, Object.freeze([
        rule(10, [numericCondition(0, "le", 100)], [numericEffect(1, "set", 10), objectiveEffect(0, "active")], "always"),
    ]), Object.freeze([Object.freeze({ id: id(100), initialState: "hidden" as const })]),
    4, 4, 1, 2, trace), before = readTriggerRuntimeSnapshot(runtime), storeBefore = readGameDataNumericByKey(data.store, data.owner, 1);
    assert.throws(() => executeTriggerCascade(runtime, data.store, data.owner, Object.freeze([0]), 1), /ceiling/);
    assert.equal(readGameDataNumericByKey(data.store, data.owner, 1), storeBefore);
    assert.deepEqual(readTriggerRuntimeSnapshot(runtime), before);
    assert.equal(readCausalTraceSnapshot(trace).records.length, 0);
    destroyTriggerRuntime(runtime);
    destroyCausalTrace(trace);
    destroyTriggerProgram(program);
    destroyGameDataStore(data.store);
    destroyGameDataSchema(data.schema);
});
test("AX-TRG-009 rejects read/dependency mismatches and malformed condition DAGs", () => {
    const program = createTriggerProgram(Object.freeze([
        Object.freeze({ id: id(10), readKeys: Object.freeze([0]), instantDependencies: Object.freeze([]) }),
    ]), 1);
    assert.throws(() => createTriggerRuntime(program, Object.freeze([
        rule(10, [numericCondition(0, "le", 1), Object.freeze({ kind: "not", input: 2 })], []),
    ]), Object.freeze([]), 1, 1, 1, 0, null), /condition/);
    assert.throws(() => createTriggerRuntime(program, Object.freeze([
        rule(10, [numericCondition(0, "eq", 0), triggerCondition(id(10), true)], []),
    ]), Object.freeze([]), 1, 1, 1, 0, null), /dependency/);
    destroyTriggerProgram(program);
});
test("AX-TRG-013/014 restore initial objective state and close independently", () => {
    const program = createTriggerProgram(Object.freeze([
        Object.freeze({ id: id(10), readKeys: Object.freeze([0]), instantDependencies: Object.freeze([]) }),
    ]), 1), runtime = createTriggerRuntime(program, Object.freeze([
        rule(10, [numericCondition(0, "eq", 0)], [], "always"),
    ]), Object.freeze([Object.freeze({ id: id(100), initialState: "active" as const })]), 1, 1, 1, 0, null);
    resetTriggerRuntime(runtime, "all");
    assert.equal(readTriggerRuntimeSnapshot(runtime).objectives[0]!.state, "active");
    const fork = forkTriggerRuntime(runtime);
    resetTriggerRuntime(fork, "objectives");
    assert.equal(readTriggerRuntimeSnapshot(runtime).generation + 1, readTriggerRuntimeSnapshot(fork).generation);
    destroyTriggerRuntime(fork);
    destroyTriggerRuntime(runtime);
    destroyTriggerRuntime(runtime);
    assert.equal(runtime.closed, true);
    assert.equal(program.closed, false);
    assert.throws(() => readTriggerRuntimeSnapshot(runtime), TypeError);
    destroyTriggerProgram(program);
});
test("AX-TRG-010 delays declared trigger dependencies until the following authoritative tick", () => {
    const data = gameData(), program = createTriggerProgram(Object.freeze([
        Object.freeze({ id: id(10), readKeys: Object.freeze([0]), instantDependencies: Object.freeze([]) }),
        Object.freeze({ id: id(20), readKeys: Object.freeze([]),
            instantDependencies: Object.freeze([Object.freeze({ triggerId: id(10), delayed: true })]) }),
    ]), 2), runtime = createTriggerRuntime(program, Object.freeze([
        rule(10, [numericCondition(0, "le", 100)], []),
        rule(20, [triggerCondition(id(10), true)], [numericEffect(1, "set", 33)]),
    ]), Object.freeze([]), 4, 8, 4, 0, null);
    assert.equal(executeTriggerCascade(runtime, data.store, data.owner, Object.freeze([0]), 1).waves, 1);
    assert.equal(readGameDataNumericByKey(data.store, data.owner, 1), 0);
    assert.equal(executeTriggerCascade(runtime, data.store, data.owner, Object.freeze([]), 2).waves, 1);
    assert.equal(readGameDataNumericByKey(data.store, data.owner, 1), 33);
    assert.throws(() => executeTriggerCascade(runtime, data.store, data.owner, Object.freeze([]), 2), RangeError);
    destroyTriggerRuntime(runtime);
    destroyTriggerProgram(program);
    destroyGameDataStore(data.store);
    destroyGameDataSchema(data.schema);
});
test("AX-DAT-023 makes cascade conditions observe the exact saturated M24 commit value", () => {
    const data = gameData(), program = createTriggerProgram(Object.freeze([
        Object.freeze({ id: id(10), readKeys: Object.freeze([0]), instantDependencies: Object.freeze([]) }),
        Object.freeze({ id: id(20), readKeys: Object.freeze([1]), instantDependencies: Object.freeze([]) }),
    ]), 2), runtime = createTriggerRuntime(program, Object.freeze([
        rule(10, [numericCondition(0, "le", 100)], [numericEffect(1, "set", 1000)]),
        rule(20, [numericCondition(1, "eq", 100)], [objectiveEffect(0, "active")]),
    ]), Object.freeze([Object.freeze({ id: id(100), initialState: "hidden" as const })]), 4, 8, 4, 0, null);
    assert.equal(executeTriggerCascade(runtime, data.store, data.owner, Object.freeze([0]), 1).waves, 2);
    assert.equal(readGameDataNumericByKey(data.store, data.owner, 1), 100);
    assert.equal(readTriggerRuntimeSnapshot(runtime).objectives[0]!.state, "active");
    destroyTriggerRuntime(runtime);
    destroyTriggerProgram(program);
    destroyGameDataStore(data.store);
    destroyGameDataSchema(data.schema);
});
test("AX-TRG-010 permits first cooldown fire and preserves runtime on stale-owner/intent overflow", () => {
    const data = gameData(), program = createTriggerProgram(Object.freeze([
        Object.freeze({ id: id(10), readKeys: Object.freeze([0]), instantDependencies: Object.freeze([]) }),
    ]), 1), cooldown = createTriggerRuntime(program, Object.freeze([
        rule(10, [numericCondition(0, "le", 100)], [objectiveEffect(0, "active")], "cooldown"),
    ]), Object.freeze([Object.freeze({ id: id(100), initialState: "hidden" as const })]), 2, 4, 4, 0, null);
    assert.equal(executeTriggerCascade(cooldown, data.store, data.owner, "resync", 0).effects, 1);
    assert.equal(executeTriggerCascade(cooldown, data.store, data.owner, "resync", 1).effects, 0);
    assert.equal(executeTriggerCascade(cooldown, data.store, data.owner, "resync", 2).effects, 1);
    destroyTriggerRuntime(cooldown);
    const overflow = createTriggerRuntime(program, Object.freeze([
        rule(10, [numericCondition(0, "le", 100)], [intentEffect("ending", 1)], "always"),
    ]), Object.freeze([]), 2, 4, 4, 0, null), before = readTriggerRuntimeSnapshot(overflow);
    assert.throws(() => executeTriggerCascade(overflow, data.store, data.owner, "resync", 0), /intent capacity/);
    assert.deepEqual(readTriggerRuntimeSnapshot(overflow), before);
    releaseGameDataOwner(data.store, data.owner);
    assert.throws(() => executeTriggerCascade(overflow, data.store, data.owner, "resync", 1), /owner/);
    assert.deepEqual(readTriggerRuntimeSnapshot(overflow), before);
    destroyTriggerRuntime(overflow);
    destroyTriggerProgram(program);
    destroyGameDataStore(data.store);
    destroyGameDataSchema(data.schema);
});
test("AX-TRG-017–018 round-trip canonical durable runtime authority without aliasing", () => {
    const data = gameData(), program = createTriggerProgram(Object.freeze([
        Object.freeze({ id: id(10), readKeys: Object.freeze([0]), instantDependencies: Object.freeze([]) }),
    ]), 1), rules = Object.freeze([
        rule(10, [numericCondition(0, "le", 100)], [objectiveEffect(0, "succeeded"), intentEffect("scene", 2)], "cooldown"),
    ]), objectives = Object.freeze([Object
            .freeze({ id: id(100), initialState: "active" as const })]), source = createTriggerRuntime(program, rules, objectives, 2, 4, 4, 2, null);
    executeTriggerCascade(source, data.store, data.owner, "resync", 3);
    const bytes = encodeTriggerRuntimeState(source),
    target = createTriggerRuntime(program, rules, objectives, 2, 4, 4, 2, null), report = restoreTriggerRuntimeState(target, bytes);
    assert.deepEqual(report, { objectives: 1, triggers: 1, intents: 1, lastTick: 3, generation: 1 });
    assert.deepEqual(readTriggerRuntimeSnapshot(target), readTriggerRuntimeSnapshot(source));
    assert.deepEqual(encodeTriggerRuntimeState(target), bytes);
    bytes.fill(0);
    assert.equal(readTriggerRuntimeSnapshot(target).objectives[0]!.state, "succeeded");
    destroyTriggerRuntime(target);
    destroyTriggerRuntime(source);
    destroyTriggerProgram(program);
    destroyGameDataStore(data.store);
    destroyGameDataSchema(data.schema);
});
test("AX-TRG-018 rejects noncanonical, incompatible, and inconsistent state atomically", () => {
    const program = createTriggerProgram(Object.freeze([
        Object.freeze({ id: id(10), readKeys: Object.freeze([0]), instantDependencies: Object.freeze([]) }),
    ]), 1), rules = Object.freeze([rule(10,
    [numericCondition(0, "eq", 0)], [], "always")]), objectives = Object.freeze([Object.freeze({ id: id(100), initialState: "active" as const })]);
    const attempt = (document: unknown, pattern: RegExp): void => {
        const runtime = createTriggerRuntime(program, rules, objectives, 1, 1, 1, 0, null), before = readTriggerRuntimeSnapshot(runtime);
        assert.throws(() => restoreTriggerRuntimeState(runtime, new TextEncoder().encode(JSON.stringify(document))), pattern);
        assert.deepEqual(readTriggerRuntimeSnapshot(runtime), before);
        destroyTriggerRuntime(runtime);
    };
    attempt({ format: "AXTRG1", generation: 0, intents: [], lastTick: 2,
        objectives: [[id(100), "active"]], triggers: [[id(10), false, 1, false, false]] }, /history/u);
    attempt({ format: "AXTRG1", generation: Number.MAX_SAFE_INTEGER, intents: [], lastTick: -1,
        objectives: [[id(100), "active"]], triggers: [[id(10), false, -1, false, false]] }, /fields/u);
    attempt({ format: "AXTRG1", generation: 0, intents: [], lastTick: -1,
        objectives: [[id(101), "active"]], triggers: [[id(10), false, -1, false, false]] }, /identity/u);
    const spaced = new TextEncoder().encode('{ "format":"AXTRG1","generation":0,"intents":[],"lastTick":-1,"objectives":[],"triggers":[]}');
    const runtime = createTriggerRuntime(program, rules, objectives, 1, 1, 1, 0, null), before = readTriggerRuntimeSnapshot(runtime);
    assert.throws(() => restoreTriggerRuntimeState(runtime, spaced), /noncanonical/u);
    assert.deepEqual(readTriggerRuntimeSnapshot(runtime), before);
    destroyTriggerRuntime(runtime);
    destroyTriggerProgram(program);
});
