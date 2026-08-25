/** AX-COL-001 */
export function spheresOverlap(ax: number, ay: number, az: number, ar: number, bx: number, by: number, bz: number, br: number): boolean {
    if (![ax, ay, az, ar, bx, by, bz, br].every(Number.isFinite) || ar < 0 || br < 0 || ar > 1e12 || br > 1e12)
        throw new RangeError("invalid spheres");
    const dx = ax - bx, dy = ay - by, dz = az - bz, sum = ar + br, distanceSquared = dx * dx + dy * dy + dz * dz;
    if (!Number.isFinite(distanceSquared) || !Number.isFinite(sum * sum))
        throw new RangeError("sphere calculation overflow");
    return distanceSquared <= sum * sum;
}
/** AX-COL-002 */
export function intersectRayAabb(origin: Float32Array, direction: Float32Array, minimum: Float32Array, maximum: Float32Array): number {
    if (origin.length < 3 || direction.length < 3 || minimum.length < 3 || maximum.length < 3)
        throw new RangeError("invalid ray AABB storage");
    let directionLength = 0, tMinimum = 0, tMaximum = Infinity;
    for (let axis = 0; axis < 3; axis += 1) {
        const o = origin[axis]!, d = direction[axis]!, low = minimum[axis]!, high = maximum[axis]!;
        if (![o, d, low, high].every(Number.isFinite) || low > high)
            throw new RangeError("invalid ray AABB values");
        directionLength += d * d;
        if (Math.abs(d) < 1e-12) {
            if (o < low || o > high)
                return Infinity;
            continue;
        }
        let first = (low - o) / d, second = (high - o) / d;
        if (first > second) {
            const swap = first;
            first = second;
            second = swap;
        }
        if (first > tMinimum)
            tMinimum = first;
        if (second < tMaximum)
            tMaximum = second;
        if (tMinimum > tMaximum)
            return Infinity;
    }
    if (Math.abs(directionLength - 1) > 1e-4)
        throw new RangeError("ray direction must be normalized");
    return tMaximum < 0 ? Infinity : tMinimum;
}
