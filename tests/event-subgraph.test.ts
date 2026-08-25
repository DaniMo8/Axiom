import assert from "node:assert/strict";
import test from "node:test";
import { instantiateEventSubgraph } from "../src/gameplay/event-subgraph.ts";
test("AX-EVT-034 expands reusable parameters into ordinary events deterministically", () => {
    const definition = Object.freeze({
        id: "1".repeat(32),
        parameters: Object.freeze(["score.target"]),
        nodes: Object.freeze([Object.freeze({
                localId: "finish",
                kind: "objective.success",
                dueTickOffset: 2,
                conditions: Object.freeze([Object.freeze({
                        kind: "data" as const,
                        key: "score.current",
                        operator: "gte" as const,
                        value: "$score.target"
                    })]),
                effects: Object.freeze([])
            })])
    });
    const instance = Object.freeze({
        namespaceId: "2".repeat(32),
        startTick: 10,
        parameters: Object.freeze({ "score.target": 100 })
    });
    const first = instantiateEventSubgraph(definition, instance);
    const second = instantiateEventSubgraph(definition, instance);
    assert.deepEqual(first, second);
    assert.equal(first[0]!.dueTick, 12);
    assert.equal(first[0]!.conditions[0]!.value, 100);
});
test("AX-EVT-034 rejects missing and non-finite parameters", () => {
    const definition = Object.freeze({
        id: "1".repeat(32),
        parameters: Object.freeze(["value"]),
        nodes: Object.freeze([Object.freeze({
                localId: "entry",
                kind: "event.entry",
                dueTickOffset: 0,
                conditions: Object.freeze([]),
                effects: Object.freeze([])
            })])
    });
    assert.throws(() => instantiateEventSubgraph(definition, Object.freeze({
        namespaceId: "2".repeat(32),
        startTick: 0,
        parameters: Object.freeze({})
    })), /parameters/u);
});
test("AX-EVT-034 validates enum membership and exact record schemas", () => {
    const definition = Object.freeze({ id: "3".repeat(32), parameters: Object.freeze([
            Object.freeze({ name: "difficulty", type: "enum" as const,
                options: Object.freeze(["easy", "hard", "normal"]) }),
            Object.freeze({ name: "player.stats", type: "record" as const,
                fields: Object.freeze({ health: "number" as const, title: "string" as const }) })
        ]), nodes: Object.freeze([Object.freeze({ localId: "entry", kind: "event.entry", dueTickOffset: 0,
                conditions: Object.freeze([]), effects: Object.freeze([]) })]) });
    const parameters = Object.freeze({ difficulty: "hard",
        "player.stats": Object.freeze({ health: 100, title: "Scout" }) });
    assert.equal(instantiateEventSubgraph(definition, Object.freeze({
        namespaceId: "4".repeat(32), startTick: 0, parameters
    })).length, 1);
    assert.throws(() => instantiateEventSubgraph(definition, Object.freeze({ namespaceId: "4".repeat(32),
        startTick: 0, parameters: Object.freeze({ ...parameters, difficulty: "nightmare" }) })), /parameter/u);
    assert.throws(() => instantiateEventSubgraph(definition, Object.freeze({ namespaceId: "4".repeat(32),
        startTick: 0, parameters: Object.freeze({ ...parameters,
            "player.stats": Object.freeze({ health: 100, title: "Scout", mana: 20 }) }) })), /parameter/u);
});
