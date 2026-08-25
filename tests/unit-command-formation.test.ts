import assert from "node:assert/strict";
import test from "node:test";
import { createUnitNavigationDispatch,
planUnitMoveCommand, type CommandableUnit, type UnitFormation, type UnitMoveCommand } from "../src/gameplay/unit-command-formation.ts";
const ids = ["10000000000000000000000000000001", "10000000000000000000000000000002", "10000000000000000000000000000003",
    "10000000000000000000000000000004"] as const;
const roster = Object.freeze(ids.map(id => Object.freeze({ id, enabled: true, commandable: true }))) satisfies readonly CommandableUnit[];
function command(formation: UnitFormation, selected: readonly string[] = ids, target: readonly [
    number,
    number,
    number
] = Object.freeze([0, 2, 0])): UnitMoveCommand {
    return Object.freeze({ id: "20000000000000000000000000000001", selectedUnitIds: Object.freeze([...selected]), target,
        forward: Object.freeze([0, 1]) as readonly [
            number,
            number
        ], formation, spacing: 2 });
}
test("AX-CMD-001 creates centered line, grid and wedge destinations", () => {
    const line = planUnitMoveCommand(roster, command("line"));
    assert.deepEqual(line.assignments.map(value => value.destination), [[-3, 2, 0], [-1, 2, 0], [1, 2, 0], [3, 2, 0]]);
    const grid = planUnitMoveCommand(roster, command("grid"));
    assert.deepEqual(grid.assignments.map(value => value.destination), [[-1, 2, 1], [1, 2, 1], [-1, 2, -1], [1, 2, -1]]);
    const wedge = planUnitMoveCommand(roster, command("wedge"));
    assert.deepEqual(wedge.assignments.map(value => value.destination), [[0, 2, 0], [-2, 2, -2], [2, 2, -2], [-4, 2, -4]]);
    assert.ok(Object.isFrozen(line) && Object.isFrozen(line.assignments) && line.assignments.every(value => Object.isFrozen(value.destination)));
});
test("AX-CMD-001 reports unknown, disabled and non-commandable units atomically", () => {
    const badRoster = Object.freeze([
        Object.freeze({ id: ids[0], enabled: false, commandable: true }),
        Object.freeze({ id: ids[1], enabled: true, commandable: false }),
    ]);
    const selected = Object.freeze([ids[0], ids[1], ids[2]]);
    const report = planUnitMoveCommand(badRoster, command("line", selected));
    assert.equal(report.accepted, false);
    assert.deepEqual(report.assignments, []);
    assert.deepEqual(report.diagnostics.map(value => value.code), ["disabled-unit", "not-commandable", "unknown-unit"]);
});
test("AX-CMD-001 rejects generated overflow without partial assignments", () => {
    const report = planUnitMoveCommand(roster, command("line", ids, Object.freeze([999999, 0, 999999])));
    assert.equal(report.accepted, false);
    assert.deepEqual(report.assignments, []);
    assert.ok(report.diagnostics.every(value => value.code === "destination-out-of-bounds"));
});
test("AX-CMD-001 is deterministic, canonical and input immutable", () => {
    const before = JSON.stringify(roster), first = planUnitMoveCommand(roster, command("grid")), second = planUnitMoveCommand(roster, command("grid"));
    assert.deepEqual(first, second);
    assert.notEqual(first, second);
    assert.equal(JSON.stringify(roster), before);
    const reversed = Object.freeze([...roster].reverse());
    assert.throws(() => planUnitMoveCommand(reversed, command("line")), TypeError);
    assert.throws(() => planUnitMoveCommand(roster, command("line", Object.freeze([ids[1], ids[0]]))), TypeError);
});
test("AX-CMD-001 rejects malformed ownership and numeric commands", () => {
    assert.throws(() => planUnitMoveCommand(structuredClone(roster), command("line")), RangeError);
    assert.throws(() => planUnitMoveCommand(roster, Object.freeze({ ...command("line"), forward: Object.freeze([0, 0]) as readonly [
            number,
            number
        ] })), RangeError);
    assert.throws(() => planUnitMoveCommand(roster, Object.freeze({ ...command("line"), forward: Object.freeze([1, 1]) as readonly [
            number,
            number
        ] })), RangeError);
    assert.throws(() => planUnitMoveCommand(roster, Object.freeze({ ...command("line"), spacing: .01 })), RangeError);
    assert.throws(() => planUnitMoveCommand(roster, Object.freeze({ ...command("line"),
        target: Object.freeze([Infinity, 0, 0]) as readonly [
            number,
            number,
            number
        ] })), RangeError);
});
test("AX-CMD-001 accepts the bounded maximum selection with finite destinations", () => {
    const maximum = Object.freeze(Array.from({ length: 4096 }, (_, index) => Object.freeze({
        id: index.toString(16).padStart(32, "0"), enabled: true, commandable: true,
    }))), selection = Object.freeze(maximum
        .map(value => value.id)), result = planUnitMoveCommand(maximum, Object.freeze({ ...command("grid"), selectedUnitIds: selection, spacing: .1 }));
    assert.equal(result.assignments.length, 4096);
    assert.ok(result.assignments.every(value => value.destination.every(Number.isFinite)));
});
test("AX-CMD-002 creates an immutable navigation dispatch with inclusive arrival state", () => {
    const plan = planUnitMoveCommand(roster, command("line", Object.freeze([ids[0], ids[1]]))), positions = Object.freeze([
        Object.freeze({ entityId: ids[0], position: Object.freeze([-1, 2, 0]) as readonly [
                number,
                number,
                number
            ] }),
        Object.freeze({ entityId: ids[1], position: Object.freeze([4, 2, 0]) as readonly [
                number,
                number,
                number
            ] }),
    ]), dispatch = createUnitNavigationDispatch(plan, positions, 3);
    assert.equal(dispatch.arrivedCount, 2);
    assert.equal(dispatch.pendingCount, 0);
    assert.deepEqual(dispatch.entries.map(value => [value.distance, value.status]), [[0, "arrived"], [3, "arrived"]]);
    assert.ok(Object.isFrozen(dispatch) && Object.isFrozen(dispatch.entries) && dispatch.entries.every(value => Object.isFrozen(value.position)));
});
test("AX-CMD-002 reports pending units and rejects missing or rejected authority atomically", () => {
    const plan = planUnitMoveCommand(roster, command("line", Object.freeze([ids[0]]))), positions = Object.freeze([
        Object.freeze({ entityId: ids[0], position: Object.freeze([10, 2, 0]) as readonly [
                number,
                number,
                number
            ] }),
    ]), dispatch = createUnitNavigationDispatch(plan, positions, .5);
    assert.equal(dispatch.pendingCount, 1);
    assert.equal(dispatch.entries[0]!.status, "pending");
    assert.throws(() => createUnitNavigationDispatch(plan, Object.freeze([
        Object.freeze({ entityId: ids[1], position: Object.freeze([0, 0, 0]) as readonly [
                number,
                number,
                number
            ] }),
    ]), 1), /missing/u);
    const rejected
    = planUnitMoveCommand(Object.freeze([Object.freeze({ id: ids[0], enabled: false, commandable: true })]), command("line", Object.freeze([ids[0]])));
    assert.throws(() => createUnitNavigationDispatch(rejected, positions, 1), RangeError);
});
