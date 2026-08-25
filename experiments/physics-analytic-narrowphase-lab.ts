export type ContactStatus = "separated" | "contact" | "indeterminate";
type Vec3 = readonly [
    number,
    number,
    number
];
export interface ContactResult {
    readonly status: ContactStatus;
    readonly separation: number;
    readonly normalX: number;
    readonly normalY: number;
    readonly normalZ: number;
}
function contactFromDelta(dx: number, dy: number, dz: number, radius: number): ContactResult {
    const distance = Math.hypot(dx, dy, dz);
    const separation = distance - radius;
    if (!Number.isFinite(distance))
        return Object.freeze({ status: "indeterminate", separation: 0,
            normalX: 0, normalY: 0, normalZ: 0 });
    if (distance === 0)
        return Object.freeze({ status: separation <= 0 ? "contact" : "separated", separation,
            normalX: 1, normalY: 0, normalZ: 0 });
    return Object.freeze({ status: separation <= 0 ? "contact" : "separated", separation,
        normalX: dx / distance, normalY: dy / distance, normalZ: dz / distance });
}
export function sphereSphereContact(ax: number, ay: number, az: number, radiusA: number, bx: number, by: number, bz: number, radiusB: number): ContactResult {
    if (![ax, ay, az, radiusA, bx, by, bz, radiusB].every(Number.isFinite)
        || radiusA < 1e-4 || radiusB < 1e-4)
        throw new RangeError("sphere");
    return contactFromDelta(bx - ax, by - ay, bz - az, radiusA + radiusB);
}
export function sphereCapsuleContact(sx:
number, sy: number, sz: number, sphereRadius: number, capsule: readonly number[], capsuleRadius: number): ContactResult {
    if (![sx, sy, sz, sphereRadius, capsuleRadius, ...capsule].every(Number.isFinite)
        || capsule.length !== 6 || sphereRadius < 1e-4 || capsuleRadius < 1e-4)
        throw new RangeError("sphere capsule");
    const ax = capsule[0]!, ay = capsule[1]!, az = capsule[2]!;
    const dx = capsule[3]! - ax, dy = capsule[4]! - ay, dz = capsule[5]! - az;
    const lengthSquared = dx * dx + dy * dy + dz * dz;
    const t = lengthSquared === 0 ? 0 : Math.min(1, Math.max(0, ((sx - ax) * dx + (sy - ay) * dy + (sz - az) * dz) / lengthSquared));
    return contactFromDelta(ax + dx * t - sx, ay + dy * t - sy, az + dz * t - sz, sphereRadius + capsuleRadius);
}
export function sphereAabbContact(sx: number, sy: number, sz: number, radius: number, box: readonly number[]): ContactResult {
    if (![sx, sy, sz, radius, ...box].every(Number.isFinite) || box.length !== 6 || radius < 1e-4
        || box[0]! > box[3]! || box[1]! > box[4]! || box[2]! > box[5]!)
        throw new RangeError("sphere aabb");
    const closestX = Math.min(box[3]!, Math.max(box[0]!, sx));
    const closestY = Math.min(box[4]!, Math.max(box[1]!, sy));
    const closestZ = Math.min(box[5]!, Math.max(box[2]!, sz));
    const dx = closestX - sx, dy = closestY - sy, dz = closestZ - sz;
    if (dx !== 0 || dy !== 0 || dz !== 0)
        return contactFromDelta(dx, dy, dz, radius);
    const distances = [sx - box[0]!, box[3]! - sx, sy - box[1]!, box[4]! - sy, sz - box[2]!, box[5]! - sz];
    let face = 0;
    for (let index = 1; index < distances.length; index += 1)
        if (distances[index]! < distances[face]!)
            face = index;
    const normals: readonly Vec3[] = [[-1, 0, 0], [1, 0, 0], [0, -1, 0], [0, 1, 0], [0, 0, -1], [0, 0, 1]];
    const normal = normals[face]!;
    return Object.freeze({ status: "contact", separation: -(radius + distances[face]!),
        normalX: normal[0], normalY: normal[1], normalZ: normal[2] });
}
export function aabbContact(a: readonly number[], b: readonly number[]): ContactResult {
    if (a.length !== 6 || b.length !== 6 || !a.every(Number.isFinite) || !b.every(Number.isFinite)
        || a[0]! > a[3]! || a[1]! > a[4]! || a[2]! > a[5]!
        || b[0]! > b[3]! || b[1]! > b[4]! || b[2]! > b[5]!)
        throw new RangeError("aabb");
    const gaps = [Math.max(a[0]! - b[3]!, b[0]! - a[3]!),
        Math.max(a[1]! - b[4]!, b[1]! - a[4]!), Math.max(a[2]! - b[5]!, b[2]! - a[5]!)];
    const separatedAxis = gaps.indexOf(Math.max(...gaps));
    if (gaps[separatedAxis]! > 0) {
        const normal = [0, 0, 0];
        normal[separatedAxis] = (b[separatedAxis]! + b[separatedAxis + 3]!)
            >= (a[separatedAxis]! + a[separatedAxis + 3]!) ? 1 : -1;
        return Object.freeze({ status: "separated", separation: gaps[separatedAxis]!,
            normalX: normal[0]!, normalY: normal[1]!, normalZ: normal[2]! });
    }
    const overlaps = [Math.min(a[3]!, b[3]!) - Math.max(a[0]!, b[0]!),
        Math.min(a[4]!, b[4]!) - Math.max(a[1]!, b[1]!), Math.min(a[5]!, b[5]!) - Math.max(a[2]!, b[2]!)];
    const axis = overlaps.indexOf(Math.min(...overlaps));
    const normal = [0, 0, 0];
    normal[axis] = (b[axis]! + b[axis + 3]!) >= (a[axis]! + a[axis + 3]!) ? 1 : -1;
    return Object.freeze({ status: "contact", separation: -overlaps[axis]!,
        normalX: normal[0]!, normalY: normal[1]!, normalZ: normal[2]! });
}
function closestSegmentParameters(a: readonly number[], b: readonly number[]): readonly [
    number,
    number
] {
    const ux = a[3]! - a[0]!, uy = a[4]! - a[1]!, uz = a[5]! - a[2]!;
    const vx = b[3]! - b[0]!, vy = b[4]! - b[1]!, vz = b[5]! - b[2]!;
    const wx = a[0]! - b[0]!, wy = a[1]! - b[1]!, wz = a[2]! - b[2]!;
    const aa = ux * ux + uy * uy + uz * uz, bb = ux * vx + uy * vy + uz * vz;
    const cc = vx * vx + vy * vy + vz * vz, dd = ux * wx + uy * wy + uz * wz;
    const ee = vx * wx + vy * wy + vz * wz, determinant = aa * cc - bb * bb;
    let sNumerator = determinant, sDenominator = determinant;
    let tNumerator = determinant, tDenominator = determinant;
    if (determinant < 1e-24) {
        sNumerator = 0;
        sDenominator = 1;
        tNumerator = ee;
        tDenominator = cc;
    }
    else {
        sNumerator = bb * ee - cc * dd;
        tNumerator = aa * ee - bb * dd;
        if (sNumerator < 0) {
            sNumerator = 0;
            tNumerator = ee;
            tDenominator = cc;
        }
        else if (sNumerator > sDenominator) {
            sNumerator = sDenominator;
            tNumerator = ee + bb;
            tDenominator = cc;
        }
    }
    if (tNumerator < 0) {
        tNumerator = 0;
        if (-dd < 0)
            sNumerator = 0;
        else if (-dd > aa)
            sNumerator = sDenominator;
        else {
            sNumerator = -dd;
            sDenominator = aa;
        }
    }
    else if (tNumerator > tDenominator) {
        tNumerator = tDenominator;
        if (-dd + bb < 0)
            sNumerator = 0;
        else if (-dd + bb > aa)
            sNumerator = sDenominator;
        else {
            sNumerator = -dd + bb;
            sDenominator = aa;
        }
    }
    const s = Math.abs(sNumerator) < 1e-24 ? 0 : sNumerator / sDenominator;
    const t = Math.abs(tNumerator) < 1e-24 ? 0 : tNumerator / tDenominator;
    return [s, t];
}
export function capsuleCapsuleContact(a: readonly number[], radiusA: number, b: readonly number[], radiusB: number): ContactResult {
    if (a.length !== 6 || b.length !== 6 || !a.every(Number.isFinite) || !b.every(Number.isFinite)
        || !Number.isFinite(radiusA) || !Number.isFinite(radiusB) || radiusA < 1e-4 || radiusB < 1e-4) {
        throw new RangeError("capsule");
    }
    const [s, t] = closestSegmentParameters(a, b);
    const ax = a[0]! + (a[3]! - a[0]!) * s, ay = a[1]! + (a[4]! - a[1]!) * s;
    const az = a[2]! + (a[5]! - a[2]!) * s, bx = b[0]! + (b[3]! - b[0]!) * t;
    const by = b[1]! + (b[4]! - b[1]!) * t, bz = b[2]! + (b[5]! - b[2]!) * t;
    return contactFromDelta(bx - ax, by - ay, bz - az, radiusA + radiusB);
}
export interface AnalyticNarrowphaseMeasurement {
    readonly sphereSymmetryExact: boolean;
    readonly aabbTangentialSeparationDetected: boolean;
    readonly capsuleSymmetryError: number;
    readonly capsuleSampleUpperError: number;
    readonly finite: boolean;
    readonly crossShapeSamplePasses: number;
}
export function measureAnalyticNarrowphase(): AnalyticNarrowphaseMeasurement {
    const sphereAB = sphereSphereContact(0, 0, 0, 1, 1.5, 0, 0, 1);
    const sphereBA = sphereSphereContact(1.5, 0, 0, 1, 0, 0, 0, 1);
    const tangential = aabbContact([-1, -1, -1, 1, 1, 1], [2, 3, -1, 4, 5, 1]);
    let state = 0x27a11, capsuleSymmetryError = 0, capsuleSampleUpperError = 0, finite = true;
    let crossShapeSamplePasses = 0;
    for (let sample = 0; sample < 100; sample += 1) {
        const values: number[] = [];
        for (let index = 0; index < 12; index += 1) {
            state = Math.imul(state ^ sample ^ index, 16777619) >>> 0;
            values.push((state % 2000) / 100 - 10);
        }
        const a = values.slice(0, 6), b = values.slice(6, 12);
        const ab = capsuleCapsuleContact(a, 0.5, b, 0.75), ba = capsuleCapsuleContact(b, 0.75, a, 0.5);
        capsuleSymmetryError = Math.max(capsuleSymmetryError, Math.abs(ab.separation - ba.separation));
        let sampledDistance = Number.POSITIVE_INFINITY;
        for (let left = 0; left <= 100; left += 1)
            for (let right = 0; right <= 100; right += 1) {
                const s = left / 100, t = right / 100;
                const dx = a[0]! + (a[3]! - a[0]!) * s - b[0]! - (b[3]! - b[0]!) * t;
                const dy = a[1]! + (a[4]! - a[1]!) * s - b[1]! - (b[4]! - b[1]!) * t;
                const dz = a[2]! + (a[5]! - a[2]!) * s - b[2]! - (b[5]! - b[2]!) * t;
                sampledDistance = Math.min(sampledDistance, Math.hypot(dx, dy, dz));
            }
        capsuleSampleUpperError = Math.max(capsuleSampleUpperError, Math.max(0, ab.separation + 1.25 - sampledDistance));
        finite &&= Number.isFinite(ab.separation + ab.normalX + ab.normalY + ab.normalZ);
        const cross = sphereCapsuleContact(values[6]!, values[7]!, values[8]!, 0.5, a, 0.75);
        let crossSample = Number.POSITIVE_INFINITY;
        for (let step = 0; step <= 100; step += 1) {
            const t = step / 100;
            const dx = values[6]! - (a[0]! + (a[3]! - a[0]!) * t);
            const dy = values[7]! - (a[1]! + (a[4]! - a[1]!) * t);
            const dz = values[8]! - (a[2]! + (a[5]! - a[2]!) * t);
            crossSample = Math.min(crossSample, Math.hypot(dx, dy, dz));
        }
        if (cross.separation + 1.25 <= crossSample + 1e-10)
            crossShapeSamplePasses += 1;
    }
    return Object.freeze({ sphereSymmetryExact: sphereAB.separation === sphereBA.separation
            && sphereAB.normalX === -sphereBA.normalX, aabbTangentialSeparationDetected: tangential.status === "separated",
        capsuleSymmetryError, capsuleSampleUpperError, finite, crossShapeSamplePasses });
}
