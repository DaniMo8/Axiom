import assert from "node:assert/strict";
import test from "node:test";
import {
compileDerivedValueGraph, copyDerivedValueDefinitions, destroyDerivedValueGraph, evaluateDerivedValueGraph, evaluateDerivedValueGraphIncremental,
explainDerivedValueGraph, profileDerivedValueGraph, type DerivedExpression } from "../src/game-data/derived-value-graph.ts";
const source = (id: string): DerivedExpression => Object.freeze({ kind: "source", id });
const derived = (id: string): DerivedExpression => Object.freeze({ kind: "derived", id });
const constant = (value: number): DerivedExpression => Object.freeze({ kind: "constant", value });
test("AX-DER-001–004 compile deterministic dependencies and evaluate math", () => {
    const graph = compileDerivedValueGraph(Object.freeze([
        Object.freeze({ id: "health.ratio", expression: Object.freeze({ kind: "divide", left: source("health.current"), right: source("health.maximum") }) }),
        Object.freeze({ id: "health.percent", expression: Object.freeze({ kind: "multiply", left: derived("health.ratio"), right: constant(100) }) }),
    ]));
    const values = evaluateDerivedValueGraph(graph, Object.freeze({ "health.current": 30, "health.maximum": 50 }));
    assert.deepEqual(values, { "health.percent": 60, "health.ratio": .6 });
    assert.equal(copyDerivedValueDefinitions(graph).length, 2);
    destroyDerivedValueGraph(graph);
    assert.equal(graph.closed, true);
});
test("derived graphs reject cycles, missing sources and unsafe math", () => {
    assert.throws(() => compileDerivedValueGraph(Object.freeze([Object.freeze({ id: "loop.a", expression: derived("loop.a") })])));
    const graph = compileDerivedValueGraph(Object.freeze([Object.freeze({ id: "ratio.value", expression: Object.freeze({ kind: "divide",
                left: source("value.a"), right: source("value.b") }) })]));
    assert.throws(() => evaluateDerivedValueGraph(graph, Object.freeze({ "value.a": 1, "value.b": 0 })));
    assert.throws(() => evaluateDerivedValueGraph(graph, Object.freeze({ "value.a": 1 })));
});
test("AX-DER-008/009 explain nodes and recompute only the affected frontier", () => {
    const graph = compileDerivedValueGraph(Object.freeze([
        Object.freeze({ id: "health.ratio", expression: Object.freeze({ kind: "divide", left: source("health.current"), right: source("health.max") }) }),
        Object.freeze({ id: "health.percent", expression: Object.freeze({ kind: "multiply", left: derived("health.ratio"), right: constant(100) }) }),
        Object.freeze({ id: "score.fixed", expression: constant(7) }),
    ])), firstSource = Object.freeze({ "health.current": 5, "health.max": 10 }), secondSource = Object.freeze({ "health.current": 8, "health.max": 10 });
    const explanation = explainDerivedValueGraph(graph, firstSource);
    assert.deepEqual(explanation[0]!.dependencies, ["source:health.current", "source:health.max"]);
    assert.equal(explanation[0]!.operationCount, 3);
    assert.deepEqual(evaluateDerivedValueGraphIncremental(graph, firstSource).recomputedIds, ["health.ratio", "health.percent", "score.fixed"]);
    const next = evaluateDerivedValueGraphIncremental(graph, secondSource);
    assert.deepEqual(next.recomputedIds, ["health.ratio", "health.percent"]);
    assert.deepEqual(next.reusedIds, ["score.fixed"]);
    assert.equal(next.values["health.percent"], 80);
});
test("AX-DER-007 caches stable source snapshots and explains evaluation cost/order", () => {
    const graph = compileDerivedValueGraph(Object.freeze([Object.freeze({ id: "score.total", expression: Object.freeze({
                kind: "add", left: source("score.base"), right: constant(2)
            }) })])), snapshot
            = Object.freeze({ "score.base": 3 }), first = profileDerivedValueGraph(graph, snapshot), second = profileDerivedValueGraph(graph, snapshot);
    assert.deepEqual(first.values, { "score.total": 5 });
    assert.deepEqual(first.evaluationOrder, ["score.total"]);
    assert.equal(first.operationCount, 3);
    assert.equal(first.cacheHit, false);
    assert.equal(second.cacheHit, true);
});
