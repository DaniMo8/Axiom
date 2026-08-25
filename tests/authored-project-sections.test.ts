import assert from "node:assert/strict";
import test from "node:test";
import { decodeAuthoredDataSection, decodeAuthoredEventSection, encodeAuthoredDataSection, encodeAuthoredEventSection, decodeAuthoredNarrativeSection,
encodeAuthoredNarrativeSection, decodeEventNodeRuntimeSection, encodeEventNodeRuntimeSection } from "../src/project/authored-project-sections.ts";
const data = Object.freeze({ definitions: Object.freeze([Object.freeze({ id: "00000000000000000000000000000001", label: "Health",
            kind: "number" as const, scope: "campaign" as const, minimum: 0, maximum: 100, defaultValue: 100 })]),
    owners: Object.freeze([Object.freeze({ id: "10000000000000000000000000000000", label: "Player" })]),
    values: Object.freeze({ "10000000000000000000000000000000": Object.freeze({ "00000000000000000000000000000001": 80 }) }) });
const events = Object.freeze([Object.freeze({ id: "10000000000000000000000000000000", typeId: "input.activate",
        targetEntityId: null, nextIds: Object.freeze([]) })]);
test("AX-PRJ-054-057 canonically round-trip authored Data and Event authorities", () => {
    const dataBytes = encodeAuthoredDataSection(data), eventBytes = encodeAuthoredEventSection(events);
    assert.deepEqual(decodeAuthoredDataSection(dataBytes), data);
    assert.deepEqual(decodeAuthoredEventSection(eventBytes), events);
    assert.deepEqual(encodeAuthoredDataSection(decodeAuthoredDataSection(dataBytes)), dataBytes);
    assert.deepEqual(encodeAuthoredEventSection(decodeAuthoredEventSection(eventBytes)), eventBytes);
});
test("AX-PRJ-097/098 canonically round-trip keyed Event runtime authority", () => {
    const records = Object.freeze([Object.freeze({ nodeId: "1".repeat(32), dueTick: 0,
            conditions: Object.freeze([]), effects: Object.freeze([]) })]);
    const bytes = encodeEventNodeRuntimeSection(records);
    assert.deepEqual(decodeEventNodeRuntimeSection(bytes), records);
    assert.deepEqual(encodeEventNodeRuntimeSection(decodeEventNodeRuntimeSection(bytes)), bytes);
});
test("AX-PRJ-054-057 reject hostile schema values and event graphs", () => {
    const bad = structuredClone(data) as {
        values: Record<string, Record<string, number>>;
    };
    bad.values["10000000000000000000000000000000"]!["00000000000000000000000000000001"] = 101;
    assert.throws(() => encodeAuthoredDataSection(Object.freeze(bad) as typeof data));
    const text = new TextEncoder().encode("{}");
    assert.throws(() => decodeAuthoredDataSection(text));
    assert.throws(() => decodeAuthoredEventSection(text));
});
test("AX-PRJ-060/061 round-trip reference-validated Narrative sections", () => {
    const narrative = Object.freeze({ nodes: Object.freeze([Object.freeze({ id: "10000000000000000000000000000000",
                kind: "dialogue" as const, text: "Hello", nextIds: Object.freeze([]), eventNodeId: "10000000000000000000000000000000",
                dataDefinitionId: "00000000000000000000000000000001", dataOwnerId: "10000000000000000000000000000000" })]),
        eventNodeIds: Object.freeze(["10000000000000000000000000000000"]),
        dataDefinitionIds: Object.freeze(["00000000000000000000000000000001"]),
        dataOwnerIds: Object.freeze(["10000000000000000000000000000000"]) });
    const bytes = encodeAuthoredNarrativeSection(narrative);
    assert.deepEqual(decodeAuthoredNarrativeSection(bytes), narrative);
    assert.deepEqual(encodeAuthoredNarrativeSection(decodeAuthoredNarrativeSection(bytes)), bytes);
});
