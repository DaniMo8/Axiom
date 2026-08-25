import assert from "node:assert/strict";
import test from "node:test";
import { candidateAdvanceProjectSelection, candidateProjectMultiSelection, candidateProjectSelectionDescriptor,
    type CandidateProjectSelectionInput } from "../experiments/project-selection-descriptor-candidate.ts";
const frozen = <T extends object>(value: T): Readonly<T> => Object.freeze(value);
const projectId = frozen({ kind: "project" as const, value: "01890f72-7b2c-7cc8-98c4-dc0c0c07398f" });
const sceneId = frozen({ kind: "scene" as const, value: "01890f72-7b2c-6cc8-98c4-dc0c0c07398f" });
const input = (generation = 0, origin: CandidateProjectSelectionInput["origin"] = "viewport") => frozen({ projectId, resourceId: sceneId,
    path: frozen([frozen({ kind: "entity", value: "01890f72-7b2c-6cc8-98c4-dc0c0c07398e" }),
        frozen({ kind: "component", value: "01890f72-7b2c-6cc8-98c4-dc0c0c07398d" })]), generation, origin,
    availability: "available" as const, unavailableReason: null });

test("selection owns stable Project/resource/path identity and deterministic breadcrumbs", () => {
    for (const origin of ["browser", "viewport", "graph", "table", "inspector", "problem", "agent"] as const) {
        const value = candidateProjectSelectionDescriptor(input(0, origin));
        assert.equal(value.origin, origin);
        assert.equal(value.resourceKey, `scene:${sceneId.value}`);
        assert.equal(value.breadcrumbs.length, 3);
        assert.ok(value.selectionKey.startsWith(`project:${projectId.value}/scene:${sceneId.value}/`));
        assert.ok(Object.isFrozen(value) && Object.isFrozen(value.path) && Object.isFrozen(value.breadcrumbs));
        assert.notEqual(value.projectId, projectId);
    }
});

test("missing and unloaded selections retain exact typed identity and a safe reason", () => {
    for (const availability of ["missing", "unloaded", "forbidden"] as const) {
        const value = candidateProjectSelectionDescriptor(frozen({ ...input(), availability, unavailableReason: `Target is ${availability}.` }));
        assert.equal(value.availability, availability);
        assert.equal(value.resourceKey, `scene:${sceneId.value}`);
    }
    assert.throws(() => candidateProjectSelectionDescriptor(frozen({ ...input(), availability: "missing", unavailableReason: null })), /availability/u);
    assert.throws(() => candidateProjectSelectionDescriptor(frozen({ ...input(), unavailableReason: "Unexpected reason" })), /availability/u);
    assert.throws(() => candidateProjectSelectionDescriptor(frozen({ ...input(), availability: "missing",
        unavailableReason: "Spoof\u202e" })), /unavailable reason/u);
    assert.equal(candidateProjectSelectionDescriptor(frozen({ ...input(), availability: "missing",
        unavailableReason: "Target moved 🚚" })).unavailableReason, "Target moved 🚚");
    assert.throws(() => candidateProjectSelectionDescriptor(frozen({ ...input(), availability: "missing",
        unavailableReason: `Broken${String.fromCharCode(0xd800)}` })), /unavailable reason/u);
});

test("selection advances only through the same Project and contiguous generation", () => {
    const current = candidateProjectSelectionDescriptor(input()), next = candidateAdvanceProjectSelection(current, input(1, "agent"), 0);
    assert.equal(next.generation, 1);
    assert.equal(next.origin, "agent");
    assert.throws(() => candidateAdvanceProjectSelection(current, input(1), 1), /stale/u);
    assert.throws(() => candidateAdvanceProjectSelection(current, input(2), 0), /contiguous/u);
    const other = frozen({ ...input(1), projectId: frozen({ kind: "project" as const, value: "01890f72-7b2c-7cc8-98c4-dc0c0c073980" }) });
    assert.throws(() => candidateAdvanceProjectSelection(current, other, 0), /another Project/u);
    assert.throws(() => candidateAdvanceProjectSelection(frozen({ ...current }), input(1), 0), /foreign/u);
});

test("multi-selection is deterministic and preserves explicit primary and anchor identity", () => {
    const first = candidateProjectSelectionDescriptor(input()), second = candidateProjectSelectionDescriptor(frozen({ ...input(),
        resourceId: frozen({ kind: "entity" as const, value: "01890f72-7b2c-6cc8-98c4-dc0c0c073981" }), path: frozen([]) })),
        multi = candidateProjectMultiSelection(frozen([second, first]), second.selectionKey, first.selectionKey, 0);
    assert.deepEqual(multi.selections.map(value => value.selectionKey), [first.selectionKey, second.selectionKey].sort());
    assert.equal(multi.primaryKey, second.selectionKey);
    assert.equal(multi.anchorKey, first.selectionKey);
    assert.throws(() => candidateProjectMultiSelection(frozen([first, first]), first.selectionKey, first.selectionKey, 0), /duplicate/u);
    assert.throws(() => candidateProjectMultiSelection(frozen([first]), "absent", first.selectionKey, 0), /absent/u);
    assert.throws(() => candidateProjectMultiSelection(frozen([first]), first.selectionKey, first.selectionKey, 1), /stale/u);
});

test("multi-selection accepts the bounded 4,096-target capacity and rejects overflow", () => {
    const selections = frozen(Array.from({ length: 4096 }, (_, index) => candidateProjectSelectionDescriptor(frozen({ ...input(),
        resourceId: frozen({ kind: "entity" as const, value: `01890f72-7b2c-6cc8-98c4-${index.toString(16).padStart(12, "0")}` }),
        path: frozen([]) })))), first = selections[0]!, last = selections[selections.length - 1]!,
        multi = candidateProjectMultiSelection(selections, last.selectionKey, first.selectionKey, 0);
    assert.equal(multi.selections.length, 4096);
    assert.equal(multi.primaryKey, last.selectionKey);
    assert.throws(() => candidateProjectMultiSelection(frozen([...selections, first]), last.selectionKey, first.selectionKey, 0), /invalid/u);
});

test("selection rejects mutable, wrong-kind, positional, accessor and oversized authority", () => {
    assert.throws(() => candidateProjectSelectionDescriptor({ ...input() }), /selection input/u);
    assert.throws(() => candidateProjectSelectionDescriptor(frozen({ ...input(), projectId: sceneId })), /wrong kind/u);
    assert.throws(() => candidateProjectSelectionDescriptor(frozen({ ...input(), resourceId: projectId })), /wrong kind/u);
    assert.throws(() => candidateProjectSelectionDescriptor(frozen({ ...input(), path: frozen([frozen({ kind: "node", value: "7" })]) })), /path 0/u);
    assert.throws(() => candidateProjectSelectionDescriptor(frozen({ ...input(), path: frozen(Array.from({ length: 17 }, () =>
        frozen({ kind: "entity", value: sceneId.value }))) })), /selection path/u);
    let reads = 0;
    const segment = Object.freeze(Object.defineProperties({}, { kind: { enumerable: true, get: () => { reads += 1; return "entity"; } },
        value: { enumerable: true, value: sceneId.value } }));
    assert.throws(() => candidateProjectSelectionDescriptor(frozen({ ...input(), path: frozen([segment as never]) })), /accessor/u);
    assert.equal(reads, 0);
});

test("10,000 maximum-depth selection projections stay within provisional 750 ms", () => {
    const path = frozen(Array.from({ length: 16 }, (_, index) => frozen({ kind: "component", value: `field:${index}` }))),
        source = frozen({ ...input(), path }), start = performance.now();
    for (let index = 0; index < 10_000; index += 1) candidateProjectSelectionDescriptor(source);
    assert.ok(performance.now() - start <= 750);
});
