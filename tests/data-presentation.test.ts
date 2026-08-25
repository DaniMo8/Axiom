import assert from "node:assert/strict";
import test from "node:test";
import { appendRuntimeWatch, applyRuntimeWatchOverride, clearRuntimeWatch, createRuntimeWatch,
compileTypedDataBindings, destroyRuntimeWatch, destroyTypedDataBindings, projectDataBinding, projectTypedDataBindings, queryRuntimeWatch,
readRuntimeWatchReplay, setRuntimeWatchBreakpoint, type DataBindingDefinition, type RuntimeWatchRecord, } from "../src/game-data/data-presentation.ts";
const binding = (kind: DataBindingDefinition["kind"]): DataBindingDefinition => Object.freeze({
    id: `hud.${kind}`,
    kind,
    prefix: kind === "progress" ? "HP " : "",
    suffix: kind === "progress" ? "%" : "",
    decimals: 1,
    minimum: 0,
    maximum: 100,
});
test("AX-BND-002–004 project every generic authority target with exact types", () => {
    const targets = ["trigger", "ai-blackboard", "ui-hud",
        "dialogue",
        "quest",
        "animation", "audio", "cinematic", "derived"] as const, owner = compileTypedDataBindings(Object.freeze(targets.map((target, index) =>
        Object.freeze({ id: `binding.${index}`, sourceId: "player.health", target, targetId: `${target}.target`, valueType: "number" as const }))));
    const commands = projectTypedDataBindings(owner, Object.freeze({ "player.health": 10 }));
    assert.deepEqual(commands.map(value => value.target), targets);
    assert.ok(commands.every(value => value.value === 10));
    assert.throws(() => projectTypedDataBindings(owner, Object.freeze({ "player.health": "bad" })));
    destroyTypedDataBindings(owner);
    assert.equal(owner.closed, true);
});
test("AX-WCH-006–008 break, override and correlate replay evidence", () => {
    const watch = createRuntimeWatch(8);
    assert.equal(setRuntimeWatchBreakpoint(watch, "player.stats", "health.current", true).action, "breakpoint-added");
    appendRuntimeWatch(watch, record(1));
    assert.equal(watch.paused, true);
    const receipt = applyRuntimeWatchOverride(watch, 2, "player.stats", "health.current", 99);
    assert.equal(receipt.action, "override");
    assert.equal(receipt.paused, true);
    assert.deepEqual(readRuntimeWatchReplay(watch, 8).map(value => [value.causalId, value.replayFrame]), [["editor.override", 2]]);
});
const record = (tick: number, source = "player.stats", key = "health.current"): RuntimeWatchRecord => Object.freeze({
    tick, source, key, oldValue: tick - 1, newValue: tick,
});
test("data bindings produce immutable text, progress and visibility", () => {
    const text = projectDataBinding(binding("text"), 12.25);
    const progress = projectDataBinding(binding("progress"), 125);
    const hidden = projectDataBinding(binding("visibility"), false);
    assert.deepEqual(text, { text: "12.3", progress: null, visible: true });
    assert.deepEqual(progress, { text: "HP 125.0%", progress: 1, visible: true });
    assert.deepEqual(hidden, { text: "", progress: null, visible: false });
    assert.equal(Object.isFrozen(progress), true);
    assert.throws(() => projectDataBinding({ ...binding("text") }, 1));
    assert.throws(() => projectDataBinding(binding("progress"), "bad"));
});
test("Runtime Watch evicts oldest entries and filters newest changes", () => {
    const watch = createRuntimeWatch(2);
    appendRuntimeWatch(watch, record(1));
    appendRuntimeWatch(watch, record(2, "npc.stats", "health.current"));
    appendRuntimeWatch(watch, record(3));
    assert.equal(watch.count, 2);
    assert.deepEqual(queryRuntimeWatch(watch, "player.stats", null, 2).map(item => item.tick), [3]);
    assert.throws(() => appendRuntimeWatch(watch, record(2)));
    clearRuntimeWatch(watch);
    assert.equal(watch.count, 0);
    destroyRuntimeWatch(watch);
    assert.equal(watch.closed, true);
    assert.throws(() => queryRuntimeWatch(watch, null, null, 1));
});
test("Runtime Watch validates capacity and provenance", () => {
    assert.throws(() => createRuntimeWatch(0));
    const watch = createRuntimeWatch(1);
    assert.throws(() => appendRuntimeWatch(watch, Object.freeze({
        ...record(1), source: "Invalid source",
    })));
});
