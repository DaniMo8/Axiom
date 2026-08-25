export type UnitFormation = "grid" | "line" | "wedge";
export interface CommandableUnit {
    readonly id: string;
    readonly enabled: boolean;
    readonly commandable: boolean;
}
export interface UnitMoveCommand {
    readonly id: string;
    readonly selectedUnitIds: readonly string[];
    readonly target: readonly [
        number,
        number,
        number
    ];
    readonly forward: readonly [
        number,
        number
    ];
    readonly formation: UnitFormation;
    readonly spacing: number;
}
export type UnitCommandDiagnosticCode = "destination-out-of-bounds" | "disabled-unit" | "not-commandable" | "unknown-unit";
export interface UnitCommandDiagnostic {
    readonly code: UnitCommandDiagnosticCode;
    readonly entityId: string | null;
    readonly message: string;
}
export interface UnitCommandAssignment {
    readonly entityId: string;
    readonly destination: readonly [
        number,
        number,
        number
    ];
}
export interface UnitCommandPlan {
    readonly accepted: boolean;
    readonly commandId: string;
    readonly assignments: readonly UnitCommandAssignment[];
    readonly diagnostics: readonly UnitCommandDiagnostic[];
}
export interface UnitNavigationPosition {
    readonly entityId: string;
    readonly position: readonly [
        number,
        number,
        number
    ];
}
export interface UnitNavigationDispatchEntry {
    readonly entityId: string;
    readonly position: readonly [
        number,
        number,
        number
    ];
    readonly destination: readonly [
        number,
        number,
        number
    ];
    readonly distance: number;
    readonly status: "arrived" | "pending";
}
export interface UnitNavigationDispatch {
    readonly commandId: string;
    readonly arrivedCount: number;
    readonly pendingCount: number;
    readonly entries: readonly UnitNavigationDispatchEntry[];
}
const ID = /^[0-9a-f]{32}$/u;
function exactRecord(value: unknown, keys: readonly string[]): value is Record<string, unknown> {
    if (typeof value !== "object" || value === null || Array.isArray(value) || !Object.isFrozen(value))
        return false;
    const own = Reflect.ownKeys(value);
    return own.length === keys.length && own.every(key => typeof key === "string" && keys.includes(key))
        && keys.every(key => {
            const descriptor = Object.getOwnPropertyDescriptor(value, key);
            return descriptor !== undefined && "value" in descriptor && descriptor.enumerable;
        });
}
function exactArray(value: unknown, minimum: number, maximum: number): value is readonly unknown[] {
    if (!Array.isArray(value) || !Object.isFrozen(value) || value.length < minimum || value.length > maximum
        || Reflect.ownKeys(value).length !== value.length + 1)
        return false;
    for (let index = 0; index < value.length; index += 1)
        if (!Object.prototype.hasOwnProperty.call(value, index))
            return false;
    return true;
}
function canonical(value: number): number {
    const rounded = Math.fround(value);
    return Object.is(rounded, -0) ? 0 : rounded;
}
function diagnostic(code: UnitCommandDiagnosticCode, entityId: string | null, message: string): UnitCommandDiagnostic {
    return Object.freeze({ code, entityId, message });
}
function offsetFor(formation: UnitFormation, rank: number, count: number): readonly [
    number,
    number
] {
    if (formation === "line")
        return [rank - (count - 1) * .5, 0];
    if (formation === "grid") {
        const columns = Math.ceil(Math.sqrt(count)), rows = Math.ceil(count / columns), row = Math.floor(rank / columns), column = rank % columns;
        const rowCount = row === rows - 1 ? count - row * columns : columns;
        return [column - (rowCount - 1) * .5, row - (rows - 1) * .5];
    }
    if (rank === 0)
        return [0, 0];
    const depth = Math.ceil(rank / 2);
    return [rank % 2 === 1 ? -depth : depth, depth];
}
/** AX-CMD-001 */
export function planUnitMoveCommand(roster: readonly CommandableUnit[], command: UnitMoveCommand): UnitCommandPlan {
    if (!exactArray(roster, 1, 65535) || !exactRecord(command, ["id", "selectedUnitIds", "target", "forward", "formation", "spacing"]))
        throw new RangeError("unit command ownership or capacity is invalid");
    const byId = new Map<string, CommandableUnit>();
    let previous = "";
    for (const unknownUnit of roster) {
        if (!exactRecord(unknownUnit, ["id", "enabled", "commandable"]))
            throw new TypeError("commandable unit is invalid");
        const unit = unknownUnit as unknown as CommandableUnit;
        if (typeof unit.id !== "string" || !ID.test(unit.id) || unit.id <= previous || typeof unit.enabled !== "boolean"
            || typeof unit.commandable !== "boolean")
            throw new TypeError("commandable roster is non-canonical");
        previous = unit.id;
        byId.set(unit.id, unit);
    }
    if (typeof command.id !== "string" || !ID.test(command.id) || !exactArray(command.selectedUnitIds, 1, 4096)
        || !exactArray(command.target, 3, 3) || !exactArray(command.forward, 2, 2)
        || command.formation !== "line" && command.formation !== "grid" && command.formation !== "wedge"
        || !Number.isFinite(command.spacing) || command.spacing < .1 || command.spacing > 100)
        throw new RangeError("unit move command is invalid");
    previous = "";
    for (const id of command.selectedUnitIds) {
        if (typeof id !== "string" || !ID.test(id) || id <= previous)
            throw new TypeError("selected unit identities are non-canonical");
        previous = id;
    }
    for (const coordinate of command.target)
        if (!Number.isFinite(coordinate) || coordinate < -1000000 || coordinate > 1000000)
            throw new RangeError("unit command target is invalid");
    const forwardX = command.forward[0], forwardZ = command.forward[1];
    if (!Number.isFinite(forwardX) || !Number.isFinite(forwardZ) || Math.abs(forwardX * forwardX + forwardZ * forwardZ - 1) > 1e-5)
        throw new RangeError("unit command forward is invalid");
    const diagnostics: UnitCommandDiagnostic[] = [];
    for (const id of command.selectedUnitIds) {
        const unit = byId.get(id);
        if (unit === undefined)
            diagnostics.push(diagnostic("unknown-unit", id, `Unknown unit: ${id}`));
        else if (!unit.enabled)
            diagnostics.push(diagnostic("disabled-unit", id, `Disabled unit: ${id}`));
        else if (!unit.commandable)
            diagnostics.push(diagnostic("not-commandable", id, `Unit is not commandable: ${id}`));
    }
    if (diagnostics.length > 0)
        return Object.freeze({ accepted: false, commandId: command.id, assignments: Object.freeze([]),
            diagnostics: Object.freeze(diagnostics) });
    const rightX = forwardZ, rightZ = -forwardX, assignments: UnitCommandAssignment[] = [];
    for (let rank = 0; rank < command.selectedUnitIds.length; rank += 1) {
        const [side, depth] = offsetFor(command.formation, rank, command.selectedUnitIds.length);
        const x = canonical(command.target[0] + command.spacing * (side * rightX - depth * forwardX));
        const y = canonical(command.target[1]);
        const z = canonical(command.target[2] + command.spacing * (side * rightZ - depth * forwardZ));
        if (Math.abs(x) > 1000000 || Math.abs(y) > 1000000 || Math.abs(z) > 1000000)
            diagnostics.push(diagnostic("destination-out-of-bounds",
            command.selectedUnitIds[rank]!, `Formation destination is out of bounds: ${command.selectedUnitIds[rank]!}`));
        else {
            const destination: readonly [
                number,
                number,
                number
            ] = Object.freeze([x, y, z]);
            assignments.push(Object.freeze({ entityId: command.selectedUnitIds[rank]!, destination }));
        }
    }
    if (diagnostics.length > 0)
        return Object.freeze({ accepted: false, commandId: command.id, assignments: Object.freeze([]),
            diagnostics: Object.freeze(diagnostics) });
    return Object.freeze({ accepted: true, commandId: command.id, assignments: Object.freeze(assignments),
        diagnostics: Object.freeze([]) });
}
/** AX-CMD-002 */
export function createUnitNavigationDispatch(plan:
UnitCommandPlan, positions: readonly UnitNavigationPosition[], arrivalRadius: number): UnitNavigationDispatch {
    if (!exactRecord(plan, ["accepted", "commandId", "assignments", "diagnostics"]) || !plan.accepted
        || typeof plan.commandId !== "string" || !ID.test(plan.commandId) || !exactArray(plan.assignments, 1, 4096)
        || !exactArray(plan.diagnostics, 0, 0) || !exactArray(positions, 1, 65535)
        || !Number.isFinite(arrivalRadius) || arrivalRadius < .01 || arrivalRadius > 100)
        throw new RangeError("unit navigation dispatch input is invalid");
    const byId = new Map<string, UnitNavigationPosition>();
    let previous = "";
    for (const unknownPosition of positions) {
        if (!exactRecord(unknownPosition, ["entityId", "position"]))
            throw new TypeError("unit navigation position is invalid");
        const position = unknownPosition as unknown as UnitNavigationPosition;
        if (typeof position.entityId !== "string" || !ID.test(position.entityId) || position.entityId <= previous
            || !exactArray(position.position, 3, 3) || position.position.some(value => typeof value !== "number" || !Number.isFinite(value)
            || Math.abs(value) > 1000000))
            throw new TypeError("unit navigation positions are non-canonical");
        previous = position.entityId;
        byId.set(position.entityId, position);
    }
    const entries: UnitNavigationDispatchEntry[] = [];
    let arrivedCount = 0;
    for (const unknownAssignment of plan.assignments) {
        if (!exactRecord(unknownAssignment, ["entityId", "destination"]))
            throw new TypeError("unit navigation assignment is invalid");
        const assignment = unknownAssignment as unknown as UnitCommandAssignment, position = byId.get(assignment.entityId);
        if (position === undefined)
            throw new Error(`unit navigation position is missing: ${assignment.entityId}`);
        if (!exactArray(assignment.destination, 3, 3) || assignment.destination.some(value => typeof value !== "number"
            || !Number.isFinite(value) || Math.abs(value) > 1000000))
            throw new TypeError("unit navigation destination is invalid");
        const dx = assignment
            .destination[0] - position.position[0], dy = assignment.destination[1] - position.position[1], dz = assignment.destination[2] - position
            .position[2], distance = canonical(Math.hypot(dx, dy, dz)), status = distance <= arrivalRadius ? "arrived" as const : "pending" as const;
        if (status === "arrived")
            arrivedCount += 1;
        const source: readonly [
            number,
            number,
            number
        ] = Object.freeze([
            position.position[0], position.position[1], position.position[2],
        ]);
        const destination: readonly [
            number,
            number,
            number
        ] = Object.freeze([
            assignment.destination[0], assignment.destination[1], assignment.destination[2],
        ]);
        entries.push(Object.freeze({ entityId: assignment.entityId, position: source, destination, distance, status }));
    }
    return Object.freeze({ commandId: plan.commandId, arrivedCount, pendingCount: entries.length - arrivedCount,
        entries: Object.freeze(entries) });
}
