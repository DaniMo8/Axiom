export interface FogWorldBounds {
    readonly minimumX: number;
    readonly minimumZ: number;
    readonly maximumX: number;
    readonly maximumZ: number;
}
export interface FogObserver {
    readonly entityId: string;
    readonly x: number;
    readonly z: number;
    readonly radius: number;
}
export interface FogVisibilityGrid {
    readonly width: number;
    readonly height: number;
    readonly bounds: FogWorldBounds;
    readonly cells: readonly number[];
    readonly visibleCount: number;
    readonly exploredCount: number;
}
export interface MinimapContact {
    readonly entityId: string;
    readonly x: number;
    readonly z: number;
    readonly kind: string;
    readonly alwaysVisible: boolean;
}
export interface MinimapProjectedContact {
    readonly entityId: string;
    readonly kind: string;
    readonly u: number;
    readonly v: number;
    readonly visibility: "explored" | "visible";
}
const ID = /^[0-9a-f]{32}$/u, NAME = /^[a-z0-9]+(?:[.-][a-z0-9]+)*$/u;
function exact(value: unknown, keys: readonly string[]): value is Record<string, unknown> {
    return typeof value === "object" && value !== null && !Array.isArray(value) && Object.isFrozen(value)
        && Reflect.ownKeys(value).length === keys.length && Reflect.ownKeys(value).every(key => typeof key === "string" && keys.includes(key));
}
function array(value: unknown, minimum: number, maximum: number): value is readonly unknown[] {
    return Array.isArray(value) && Object.isFrozen(value) && value.length >= minimum && value.length <= maximum
        && Reflect.ownKeys(value).length === value.length + 1;
}
function validateBounds(bounds: FogWorldBounds): void {
    if (!exact(bounds, ["minimumX", "minimumZ", "maximumX", "maximumZ"]))
        throw new TypeError("fog world bounds are invalid");
    const values = [bounds.minimumX, bounds.minimumZ, bounds.maximumX, bounds.maximumZ];
    if (!values.every(value => Number.isFinite(value) && Math.abs(value) <= 1000000)
        || bounds.minimumX >= bounds.maximumX || bounds.minimumZ >= bounds.maximumZ)
        throw new RangeError("fog world bounds are invalid");
}
function canonical(value: number): number {
    const result = Math.fround(value);
    return Object.is(result, -0) ? 0 : result;
}
function validateGrid(grid: FogVisibilityGrid): void {
    if (!exact(grid, ["width", "height", "bounds", "cells", "visibleCount", "exploredCount"])
        || !Number.isInteger(grid.width) || grid.width < 1 || grid.width > 512 || !Number.isInteger(grid.height)
        || grid.height < 1 || grid.height > 512 || grid.width * grid.height > 262144 || !array(grid
        .cells, grid.width * grid.height, grid.width * grid.height) || !Number.isInteger(grid.visibleCount) || !Number.isInteger(grid.exploredCount))
        throw new TypeError("fog projection is invalid");
    validateBounds(grid.bounds);
    let visible = 0, explored = 0;
    for (const state of grid.cells) {
        if (state !== 0 && state !== 1 && state !== 2)
            throw new RangeError("fog cell state is invalid");
        if (state === 2)
            visible += 1;
        if (state !== 0)
            explored += 1;
    }
    if (visible !== grid.visibleCount || explored !== grid.exploredCount)
        throw new Error("fog projection counts disagree");
}
/** AX-FOG-001 */
export function projectFogVisibilityGrid(width:
number, height: number, bounds: FogWorldBounds, priorCells: readonly number[], observers: readonly FogObserver[]): FogVisibilityGrid {
    if (!Number.isInteger(width) || width < 1 || width > 512 || !Number.isInteger(height) || height < 1 || height > 512
        || width * height > 262144 || !array(priorCells, width * height, width * height) || !array(observers, 0, 4096))
        throw new RangeError("fog projection dimensions or ownership are invalid");
    validateBounds(bounds);
    for (const state of priorCells)
        if (state !== 0 && state !== 1 && state !== 2)
            throw new RangeError("prior fog state is invalid");
    let priorId = "";
    for (const unknownObserver of observers) {
        if (!exact(unknownObserver, ["entityId", "x", "z", "radius"]))
            throw new TypeError("fog observer is invalid");
        const observer = unknownObserver as unknown as FogObserver;
        if (!ID.test(observer.entityId) || observer.entityId <= priorId || !Number.isFinite(observer.x) || !Number.isFinite(observer.z)
            || observer.x < bounds.minimumX || observer.x > bounds.maximumX || observer.z < bounds.minimumZ || observer.z > bounds.maximumZ
            || !Number.isFinite(observer.radius) || observer.radius < 0 || observer.radius > 100000)
            throw new RangeError("fog observers are non-canonical");
        priorId = observer.entityId;
    }
    const cells: number[]
    = Array.from(priorCells, state => state === 0 ? 0 : 1), extentX = bounds.maximumX - bounds.minimumX, extentZ = bounds.maximumZ - bounds.minimumZ;
    for (let row = 0; row < height; row += 1)
        for (let column = 0; column < width; column += 1) {
            const x = bounds.minimumX + (column + .5) / width * extentX, z = bounds.minimumZ + (row + .5) / height * extentZ;
            for (const observer of observers) {
                const dx = x - observer.x, dz = z - observer.z;
                if (dx * dx + dz * dz <= observer.radius * observer.radius) {
                    cells[row * width + column] = 2;
                    break;
                }
            }
        }
    let visibleCount = 0, exploredCount = 0;
    for (const state of cells) {
        if (state === 2)
            visibleCount += 1;
        if (state !== 0)
            exploredCount += 1;
    }
    return Object.freeze({ width, height, bounds: Object.freeze({ ...bounds }), cells: Object.freeze(cells), visibleCount, exploredCount });
}
/** AX-FOG-002 */
export function projectMinimapContacts(grid: FogVisibilityGrid, contacts: readonly MinimapContact[]): readonly MinimapProjectedContact[] {
    validateGrid(grid);
    if (!array(contacts, 0, 65535))
        throw new RangeError("minimap contact ownership or capacity is invalid");
    const output: MinimapProjectedContact[] = [], extentX = grid.bounds.maximumX - grid.bounds.minimumX, extentZ = grid.bounds.maximumZ - grid.bounds.minimumZ;
    let priorId = "";
    for (const unknownContact of contacts) {
        if (!exact(unknownContact, ["entityId", "x", "z", "kind", "alwaysVisible"]))
            throw new TypeError("minimap contact is invalid");
        const contact = unknownContact as unknown as MinimapContact;
        if (!ID.test(contact.entityId) || contact.entityId <= priorId || !Number.isFinite(contact.x) || !Number.isFinite(contact.z)
            || contact.x < grid.bounds.minimumX || contact.x > grid.bounds.maximumX || contact.z < grid.bounds.minimumZ
            || contact.z > grid.bounds.maximumZ || typeof contact.kind !== "string" || contact.kind.length > 96
            || contact.kind !== contact.kind.normalize("NFC") || !NAME.test(contact.kind) || typeof contact.alwaysVisible !== "boolean")
            throw new RangeError("minimap contacts are non-canonical");
        priorId = contact.entityId;
        const column = Math.min(grid.width - 1, Math.floor((contact.x - grid.bounds.minimumX) / extentX * grid.width)), row = Math
            .min(grid.height - 1, Math.floor((contact.z - grid.bounds.minimumZ) / extentZ * grid.height)), state = grid.cells[row * grid.width + column]!;
        if (state === 0 && !contact.alwaysVisible)
            continue;
        output.push(Object.freeze({ entityId: contact.entityId, kind: contact.kind,
            u: canonical((contact.x - grid.bounds.minimumX) / extentX), v: canonical((contact.z - grid.bounds.minimumZ) / extentZ),
            visibility: state === 2 ? "visible" : "explored" }));
    }
    return Object.freeze(output);
}
