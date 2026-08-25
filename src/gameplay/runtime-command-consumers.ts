import type { ProductionAdvanceReceipt, ProductionCompletion, ProductionQueueState } from "./resource-production-queue.ts";
import type { UnitNavigationDispatch, UnitNavigationDispatchEntry } from "./unit-command-formation.ts";
import type { FogVisibilityGrid } from "../render/fog-minimap-projection.ts";
export interface ProductionSpawnTransform {
    readonly producerEntityId: string;
    readonly position: readonly [
        number,
        number,
        number
    ];
}
export interface ProductionSpawnRequest {
    readonly entityId: string;
    readonly assetId: string;
    readonly producerEntityId: string;
    readonly position: readonly [
        number,
        number,
        number
    ];
}
export interface ProductionSpawnDiagnostic {
    readonly code: "duplicate-entity" | "missing-producer";
    readonly id: string;
}
export interface ProductionSpawnBatch {
    readonly accepted: boolean;
    readonly diagnostics: readonly ProductionSpawnDiagnostic[];
    readonly spawns: readonly ProductionSpawnRequest[];
}
export interface RuntimeStatusValues {
    readonly resources: readonly Readonly<{
        readonly resourceId: string;
        readonly amount: number;
    }>[];
    readonly queuedJobs: number;
    readonly selectedEntities: number;
    readonly movingUnits: number;
    readonly arrivedUnits: number;
    readonly visibleCells: number;
    readonly exploredCells: number;
    readonly exploredRatio: number;
}
const ID = /^[0-9a-f]{32}$/u;
function exact(value: unknown, keys: readonly string[]): value is Record<string, unknown> {
    return typeof value === "object" && value !== null && !Array.isArray(value) && Object.isFrozen(value)
        && Reflect.ownKeys(value).length === keys.length && Reflect.ownKeys(value).every(key => typeof key === "string" && keys.includes(key));
}
function array(value: unknown, minimum: number, maximum: number): value is readonly unknown[] {
    return Array.isArray(value) && Object.isFrozen(value) && value.length >= minimum && value.length <= maximum
        && Reflect.ownKeys(value).length === value.length + 1;
}
function vector(value: unknown): value is readonly [
    number,
    number,
    number
] {
    return array(value, 3, 3) && value.every(component => typeof component === "number" && Number.isFinite(component)
        && Math.abs(component) <= 1000000);
}
function canonical(value: number): number {
    const output = Math.fround(value);
    return Object.is(output, -0) ? 0 : output;
}
function validateDispatch(dispatch: UnitNavigationDispatch): void {
    if (!exact(dispatch, ["commandId", "arrivedCount", "pendingCount", "entries"]) || !ID.test(dispatch.commandId)
        || !array(dispatch.entries, 1, 4096) || dispatch.arrivedCount + dispatch.pendingCount !== dispatch.entries.length)
        throw new TypeError("navigation dispatch is invalid");
    let arrived = 0;
    for (const entry of dispatch.entries) {
        if (!exact(entry, ["entityId", "position", "destination", "distance", "status"]) || !ID.test(entry.entityId)
            || !vector(entry.position) || !vector(entry.destination) || !Number.isFinite(entry.distance) || entry.distance < 0
            || entry.status !== "arrived" && entry.status !== "pending")
            throw new TypeError("navigation dispatch entry is invalid");
        if (entry.status === "arrived")
            arrived += 1;
    }
    if (arrived !== dispatch.arrivedCount)
        throw new Error("navigation dispatch counts disagree");
}
/** AX-RUN-001 */
export function advanceUnitNavigationDispatch(dispatch:
UnitNavigationDispatch, deltaSeconds: number, speed: number, arrivalRadius: number): UnitNavigationDispatch {
    validateDispatch(dispatch);
    if (!Number.isFinite(deltaSeconds) || deltaSeconds <= 0 || deltaSeconds > 1 || !Number.isFinite(speed) || speed <= 0 || speed > 1000
        || !Number.isFinite(arrivalRadius) || arrivalRadius < .01 || arrivalRadius > 100)
        throw new RangeError("navigation locomotion step is invalid");
    const maximumStep = speed * deltaSeconds, entries: UnitNavigationDispatchEntry[] = [];
    let arrivedCount = 0;
    for (const entry of dispatch.entries) {
        const dx = entry.destination[0] - entry.position[0], dy = entry.destination[1] - entry.position[1], dz = entry.destination[2]
            - entry.position[2], distance = Math.hypot(dx, dy, dz), scale = distance === 0 ? 0 : Math.min(1, maximumStep / distance), position: readonly [
            number,
            number,
            number
        ] = Object.freeze([canonical(entry.position[0] + dx * scale),
            canonical(entry.position[1] + dy * scale), canonical(entry
                .position[2] + dz * scale)]), remaining = canonical(Math.hypot(entry.destination[0] - position[0], entry.destination[1] - position[1], entry
            .destination[2] - position[2])), status = remaining <= arrivalRadius ? "arrived" as const : "pending" as const, destination: readonly [
            number,
            number,
            number
        ] = Object.freeze([entry.destination[0], entry.destination[1], entry.destination[2]]);
        if (status === "arrived")
            arrivedCount += 1;
        entries.push(Object.freeze({ entityId: entry.entityId, position, destination, distance: remaining, status }));
    }
    return Object.freeze({ commandId: dispatch.commandId, arrivedCount, pendingCount: entries.length - arrivedCount,
        entries: Object.freeze(entries) });
}
/** AX-RUN-002 */
export function composeProductionSpawnBatch(completions:
readonly ProductionCompletion[], transforms: readonly ProductionSpawnTransform[], existingEntityIds: readonly string[]): ProductionSpawnBatch {
    if (!array(completions, 0, 65535) || !array(transforms, 1, 65535) || !array(existingEntityIds, 0, 1000000))
        throw new RangeError("production spawn input ownership or capacity is invalid");
    let prior = "";
    const existing = new Set<string>();
    for (const id of existingEntityIds) {
        if (typeof id !== "string" || !ID.test(id) || id <= prior)
            throw new TypeError("existing entity identities are non-canonical");
        prior = id;
        existing.add(id);
    }
    const byProducer = new Map<string, ProductionSpawnTransform>();
    prior = "";
    for (const unknownTransform of transforms) {
        if (!exact(unknownTransform, ["producerEntityId", "position"]))
            throw new TypeError("production spawn transform is invalid");
        const transform = unknownTransform as unknown as ProductionSpawnTransform;
        if (!ID.test(transform.producerEntityId) || transform.producerEntityId <= prior || !vector(transform.position))
            throw new TypeError("production spawn transforms are non-canonical");
        prior = transform.producerEntityId;
        byProducer.set(transform.producerEntityId, transform);
    }
    const diagnostics: ProductionSpawnDiagnostic[] = [], seen = new Set<string>(), spawns: ProductionSpawnRequest[] = [];
    for (const unknownCompletion of completions) {
        if (!exact(unknownCompletion, ["jobId", "producerEntityId", "outputAssetId"]))
            throw new TypeError("production completion is invalid");
        const completion = unknownCompletion as unknown as ProductionCompletion, transform = byProducer.get(completion.producerEntityId);
        if (![completion.jobId, completion.producerEntityId, completion.outputAssetId].every(value => ID.test(value)))
            throw new TypeError("production completion identity is invalid");
        if (existing.has(completion.jobId) || seen.has(completion.jobId))
            diagnostics.push(Object.freeze({ code: "duplicate-entity", id: completion.jobId }));
        else if (transform === undefined)
            diagnostics.push(Object.freeze({ code: "missing-producer", id: completion.producerEntityId }));
        else {
            seen.add(completion.jobId);
            const position: readonly [
                number,
                number,
                number
            ] = Object.freeze([
                transform.position[0], transform.position[1], transform.position[2],
            ]);
            spawns.push(Object.freeze({ entityId: completion.jobId, assetId: completion.outputAssetId,
                producerEntityId: completion.producerEntityId, position }));
        }
    }
    if (diagnostics.length > 0)
        return Object.freeze({ accepted: false, diagnostics: Object.freeze(diagnostics), spawns: Object.freeze([]) });
    return Object.freeze({ accepted: true, diagnostics: Object.freeze([]), spawns: Object.freeze(spawns) });
}
/** AX-RUN-003 */
export function projectRuntimeStatusValues(state:
ProductionQueueState, dispatch: UnitNavigationDispatch | null, selectedEntities: number, fog: FogVisibilityGrid): RuntimeStatusValues {
    if (!exact(state, ["revision", "resources", "jobs"]) || !array(state.resources, 1, 4096) || !array(state.jobs, 0, 65535)
        || dispatch !== null && (validateDispatch(dispatch), false) || !Number.isInteger(selectedEntities)
        || selectedEntities < 0 || selectedEntities > 4096
        || !exact(fog, ["width", "height", "bounds", "cells", "visibleCount", "exploredCount"]) || !Number.isInteger(fog.width)
        || !Number.isInteger(fog.height) || !array(fog.cells, fog.width * fog.height, fog.width * fog.height)
        || fog.visibleCount < 0 || fog.exploredCount < fog.visibleCount || fog.exploredCount > fog.cells.length)
        throw new TypeError("runtime status projection input is invalid");
    const resources = Object.freeze(state.resources.map(value => Object.freeze({ resourceId: value.resourceId, amount: value.amount })));
    return Object.freeze({ resources, queuedJobs: state.jobs.length, selectedEntities, movingUnits: dispatch?.pendingCount ?? 0,
        arrivedUnits: dispatch?.arrivedCount ?? 0, visibleCells: fog.visibleCount, exploredCells: fog.exploredCount,
        exploredRatio: canonical(fog.exploredCount / fog.cells.length) });
}
