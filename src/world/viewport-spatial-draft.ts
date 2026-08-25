export type ViewportPoint = readonly [
    number,
    number,
    number
];
export interface ViewportSpatialDraft {
    readonly kind: "volume" | "path";
    readonly points: readonly ViewportPoint[];
    readonly minimum: ViewportPoint;
    readonly maximum: ViewportPoint;
}
/** AX-WLD-037 */
export function composeViewportSpatialDraft(kind: "volume" | "path", points: readonly ViewportPoint[]): ViewportSpatialDraft {
    const minimumCount = kind === "volume" ? 2 : 2;
    const maximumCount = kind === "volume" ? 2 : 4096;
    if ((kind !== "volume" && kind !== "path") || !Object.isFrozen(points)
        || points.length < minimumCount || points.length > maximumCount)
        throw new RangeError("Viewport spatial draft input is invalid");
    const owned = points.map((point, index) => {
        if (!Object.isFrozen(point) || point.length !== 3 || point.some(value => !Number.isFinite(value) || Math.abs(value) > 1000000))
            throw new RangeError("Viewport point is invalid");
        if (index > 0 && point.every((value, axis) => value === points[index - 1]![axis]))
            throw new RangeError("Viewport points must be distinct");
        return Object.freeze([point[0], point[1], point[2]]) as ViewportPoint;
    });
    const minimum = Object.freeze([Math.min(...owned.map(point => point[0])), Math.min(...owned.map(point => point[1])),
        Math.min(...owned.map(point => point[2]))]) as ViewportPoint;
    const maximum = Object.freeze([Math.max(...owned.map(point => point[0])), Math.max(...owned.map(point => point[1])),
        Math.max(...owned.map(point => point[2]))]) as ViewportPoint;
    if (kind === "volume" && minimum.some((value, axis) => value === maximum[axis]))
        throw new RangeError("Viewport volume must have non-zero extent");
    return Object.freeze({ kind, points: Object.freeze(owned), minimum, maximum });
}
