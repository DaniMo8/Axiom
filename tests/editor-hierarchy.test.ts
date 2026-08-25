import assert from "node:assert/strict";
import test from "node:test";
import { createEditorHierarchy,
moveEditorHierarchyFocus, projectEditorHierarchy, selectEditorHierarchyNode, setEditorHierarchyExpanded } from "../src/editor/editor-hierarchy.ts";
function outputs(length: number): [
    Uint32Array,
    Uint16Array,
    Uint32Array,
    Uint32Array
] {
    return [new Uint32Array(length), new Uint16Array(length), new Uint32Array(length), new Uint32Array(length)];
}
test("EDT-001 through EDT-005 project expansion, filter ancestors, and ARIA positions", () => {
    const parents = new Int32Array([-1, 0, 0, 1]);
    const hierarchy = createEditorHierarchy(parents, ["World", "Group", "Camera", "Hero"]);
    parents.fill(-1);
    const projected = outputs(4);
    assert.equal(projectEditorHierarchy(hierarchy, "", ...projected), 3);
    assert.deepEqual([...projected[0].subarray(0, 3)], [0, 1, 2]);
    assert.equal(setEditorHierarchyExpanded(hierarchy, 1, true), true);
    assert.equal(setEditorHierarchyExpanded(hierarchy, 1, true), false);
    assert.equal(setEditorHierarchyExpanded(hierarchy, 2, true), false);
    assert.equal(projectEditorHierarchy(hierarchy, "", ...projected), 4);
    assert.deepEqual([...projected[1]], [1, 2, 2, 3]);
    assert.deepEqual([...projected[2]], [1, 1, 2, 1]);
    assert.deepEqual([...projected[3]], [1, 2, 2, 1]);
    setEditorHierarchyExpanded(hierarchy, 1, false);
    assert.equal(projectEditorHierarchy(hierarchy, "hero", ...projected), 3);
    assert.deepEqual([...projected[0].subarray(0, 3)], [0, 1, 3]);
});
test("EDT-004 and EDT-005 preserve focus-selection distinction and keyboard movement", () => {
    const hierarchy = createEditorHierarchy(new Int32Array([-1, 0, 0]), ["World", "Hero", "Camera"]);
    const [indices, levels, positions, sizes] = outputs(3);
    const count = projectEditorHierarchy(hierarchy, "", indices, levels, positions, sizes);
    assert.equal(moveEditorHierarchyFocus(hierarchy, indices, count, "first"), 0);
    assert.equal(hierarchy.selectedNode, -1);
    assert.equal(moveEditorHierarchyFocus(hierarchy, indices, count, "next"), 1);
    assert.equal(moveEditorHierarchyFocus(hierarchy, indices, count, "activate"), 1);
    assert.equal(hierarchy.selectedNode, 1);
    assert.equal(moveEditorHierarchyFocus(hierarchy, indices, count, "parent"), 0);
    assert.equal(hierarchy.selectedNode, 1);
    assert.equal(moveEditorHierarchyFocus(hierarchy, indices, count, "child"), 1);
    assert.equal(selectEditorHierarchyNode(hierarchy, -1), -1);
    assert.equal(hierarchy.focusedNode, 1);
});
test("EDT hierarchy rejects hostile topology, Unicode, outputs, and projections atomically", () => {
    assert.throws(() => createEditorHierarchy(new Int32Array([0]), ["loop"]), RangeError);
    assert.throws(() => createEditorHierarchy(new Int32Array([-1]), ["\ud800"]), RangeError);
    const hierarchy = createEditorHierarchy(new Int32Array([-1, 0]), ["World", "Hero"]);
    const projected = outputs(2);
    projected[0].fill(77);
    assert.throws(() => projectEditorHierarchy(hierarchy, "x", new Uint32Array(1), projected[1], projected[2], projected[3]), RangeError);
    assert.deepEqual([...projected[0]], [77, 77]);
    assert.throws(() => selectEditorHierarchyNode(hierarchy, 2), RangeError);
    assert.equal(hierarchy.selectedNode, -1);
    assert.throws(() => moveEditorHierarchyFocus(hierarchy, new Uint32Array([1, 0]), 2, "next"), RangeError);
    assert.throws(() => projectEditorHierarchy({} as never, "", ...projected), TypeError);
});
test("EDT-003 projects 100,000 nodes within the documented reference ceiling", () => {
    const count = 100000, parents = new Int32Array(count), labels = new Array<string>(count);
    parents[0] = -1;
    labels[0] = "World";
    for (let index = 1; index < count; index += 1) {
        parents[index] = 0;
        labels[index] = `Entity ${index}`;
    }
    const hierarchy = createEditorHierarchy(parents, labels), projected = outputs(count), started = performance.now();
    assert.equal(projectEditorHierarchy(hierarchy, "999", ...projected), 281);
    assert.ok(performance.now() - started <= 50);
});
