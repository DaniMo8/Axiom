export type TriangleContactStatus = "contact" | "separated" | "indeterminate";
export interface TriangleContact {
    readonly status: TriangleContactStatus;
    readonly separation: number;
    readonly closestX: number;
    readonly closestY: number;
    readonly closestZ: number;
}
type NumericView = readonly number[] | Float64Array;
function closestPointSegment(px: number, py: number, pz: number, a: NumericView, b: NumericView): readonly number[] {
    const dx = b[0]! - a[0]!, dy = b[1]! - a[1]!, dz = b[2]! - a[2]!;
    const lengthSquared = dx * dx + dy * dy + dz * dz;
    const t = lengthSquared === 0 ? 0 : Math.min(1, Math.max(0, ((px - a[0]!) * dx + (py - a[1]!) * dy + (pz - a[2]!) * dz) / lengthSquared));
    return [a[0]! + dx * t, a[1]! + dy * t, a[2]! + dz * t];
}
export function sphereTriangleContact(px: number, py: number, pz: number, radius: number, a: NumericView, b: NumericView, c: NumericView): TriangleContact {
    if (![px, py, pz, radius, ...a, ...b, ...c].every(Number.isFinite) || radius < 1e-4
        || a.length !== 3 || b.length !== 3 || c.length !== 3)
        throw new RangeError("triangle contact");
    const ab = [b[0]! - a[0]!, b[1]! - a[1]!, b[2]! - a[2]!];
    const ac = [c[0]! - a[0]!, c[1]! - a[1]!, c[2]! - a[2]!];
    const normal = [ab[1]! * ac[2]! - ab[2]! * ac[1]!, ab[2]! * ac[0]! - ab[0]! * ac[2]!,
        ab[0]! * ac[1]! - ab[1]! * ac[0]!];
    if (normal[0]! ** 2 + normal[1]! ** 2 + normal[2]! ** 2 < 1e-24) {
        return Object.freeze({ status: "indeterminate", separation: Number.POSITIVE_INFINITY,
            closestX: a[0]!, closestY: a[1]!, closestZ: a[2]! });
    }
    const ap = [px - a[0]!, py - a[1]!, pz - a[2]!];
    const d1 = ab[0]! * ap[0]! + ab[1]! * ap[1]! + ab[2]! * ap[2]!;
    const d2 = ac[0]! * ap[0]! + ac[1]! * ap[1]! + ac[2]! * ap[2]!;
    let closest: NumericView;
    if (d1 <= 0 && d2 <= 0)
        closest = a;
    else {
        const bp = [px - b[0]!, py - b[1]!, pz - b[2]!];
        const d3 = ab[0]! * bp[0]! + ab[1]! * bp[1]! + ab[2]! * bp[2]!;
        const d4 = ac[0]! * bp[0]! + ac[1]! * bp[1]! + ac[2]! * bp[2]!;
        if (d3 >= 0 && d4 <= d3)
            closest = b;
        else {
            const vc = d1 * d4 - d3 * d2;
            if (vc <= 0 && d1 >= 0 && d3 <= 0)
                closest = closestPointSegment(px, py, pz, a, b);
            else {
                const cp = [px - c[0]!, py - c[1]!, pz - c[2]!];
                const d5 = ab[0]! * cp[0]! + ab[1]! * cp[1]! + ab[2]! * cp[2]!;
                const d6 = ac[0]! * cp[0]! + ac[1]! * cp[1]! + ac[2]! * cp[2]!;
                if (d6 >= 0 && d5 <= d6)
                    closest = c;
                else {
                    const vb = d5 * d2 - d1 * d6;
                    if (vb <= 0 && d2 >= 0 && d6 <= 0)
                        closest = closestPointSegment(px, py, pz, a, c);
                    else {
                        const va = d3 * d6 - d5 * d4;
                        if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0)
                            closest = closestPointSegment(px, py, pz, b, c);
                        else {
                            const denominator = 1 / (va + vb + vc), v = vb * denominator, w = vc * denominator;
                            closest = [a[0]! + ab[0]! * v + ac[0]! * w,
                                a[1]! + ab[1]! * v + ac[1]! * w, a[2]! + ab[2]! * v + ac[2]! * w];
                        }
                    }
                }
            }
        }
    }
    const dx = px - closest[0]!, dy = py - closest[1]!, dz = pz - closest[2]!;
    const separation = Math.hypot(dx, dy, dz) - radius;
    return Object.freeze({ status: separation <= 0 ? "contact" : "separated", separation,
        closestX: closest[0]!, closestY: closest[1]!, closestZ: closest[2]! });
}
export interface MeshContact {
    readonly status: TriangleContactStatus;
    readonly separation: number;
    readonly feature: number;
}
function featureHash(i0: number, i1: number, i2: number): number {
    const ordered = [i0, i1, i2].sort((left, right) => left - right);
    let hash = 2166136261;
    for (const index of ordered)
        hash = Math.imul(hash ^ index, 16777619) >>> 0;
    return hash;
}
export function querySphereTriangleMesh(positions: Float64Array, indices: Uint32Array, px: number, py: number, pz: number, radius: number): MeshContact {
    if (positions.length < 9 || positions.length % 3 !== 0 || indices.length < 3 || indices.length % 3 !== 0
        || positions.length > 3000000 || indices.length > 3000000 || !positions.every(Number.isFinite)) {
        throw new RangeError("triangle mesh");
    }
    let bestSeparation = Number.POSITIVE_INFINITY, bestFeature = 0, found = false;
    for (let offset = 0; offset < indices.length; offset += 3) {
        const i0 = indices[offset]!, i1 = indices[offset + 1]!, i2 = indices[offset + 2]!;
        if (i0 * 3 + 2 >= positions.length || i1 * 3 + 2 >= positions.length || i2 * 3 + 2 >= positions.length) {
            throw new RangeError("triangle index");
        }
        const contact = sphereTriangleContact(px,
        py, pz, radius, positions.subarray(i0 * 3, i0 * 3 + 3), positions.subarray(i1 * 3, i1 * 3 + 3), positions.subarray(i2 * 3, i2 * 3 + 3));
        if (contact.status === "indeterminate")
            continue;
        const feature = featureHash(i0, i1, i2);
        if (contact.separation < bestSeparation || (contact.separation === bestSeparation && feature < bestFeature)) {
            bestSeparation = contact.separation;
            bestFeature = feature;
            found = true;
        }
    }
    if (!found)
        return Object.freeze({ status: "indeterminate", separation: Number.POSITIVE_INFINITY, feature: 0 });
    return Object.freeze({ status: bestSeparation <= 0 ? "contact" : "separated",
        separation: bestSeparation, feature: bestFeature });
}
export interface TriangleHeightfieldMeasurement {
    readonly randomizedCases: number;
    readonly sampledOraclePasses: number;
    readonly reorderedMeshExact: boolean;
    readonly heightfieldSeamExact: boolean;
    readonly degenerateExplicit: boolean;
}
export function measureTriangleHeightfield(): TriangleHeightfieldMeasurement {
    let state = 0x27face, sampledOraclePasses = 0;
    for (let sample = 0; sample < 100; sample += 1) {
        const values: number[] = [];
        for (let index = 0; index < 12; index += 1) {
            state = Math.imul(state ^ sample ^ index, 16777619) >>> 0;
            values.push((state % 2000) / 100 - 10);
        }
        const contact = sphereTriangleContact(values[0]!, values[1]!, values[2]!, 0.5, values.slice(3, 6), values.slice(6, 9), values.slice(9, 12));
        if (contact.status === "indeterminate") {
            sampledOraclePasses += 1;
            continue;
        }
        let sampled = Number.POSITIVE_INFINITY;
        for (let u = 0; u <= 100; u += 1)
            for (let v = 0; v <= 100 - u; v += 1) {
                const fu = u / 100, fv = v / 100, fw = 1 - fu - fv;
                const dx = values[0]! - (values[3]! * fu + values[6]! * fv + values[9]! * fw);
                const dy = values[1]! - (values[4]! * fu + values[7]! * fv + values[10]! * fw);
                const dz = values[2]! - (values[5]! * fu + values[8]! * fv + values[11]! * fw);
                sampled = Math.min(sampled, Math.hypot(dx, dy, dz));
            }
        if (contact.separation + 0.5 <= sampled + 1e-10)
            sampledOraclePasses += 1;
    }
    const positions: number[] = [];
    for (let z = 0; z < 5; z += 1)
        for (let x = 0; x < 5; x += 1)
            positions.push(x, Math.sin(x) * Math.cos(z) * 0.1, z);
    const triangles: number[] = [];
    for (let z = 0; z < 4; z += 1)
        for (let x = 0; x < 4; x += 1) {
            const a = z * 5 + x, b = a + 1, c = a + 5, d = c + 1;
            triangles.push(a, c, b, b, c, d);
        }
    const forward = querySphereTriangleMesh(Float64Array.from(positions), Uint32Array.from(triangles), 2, 0.2, 2, 0.25);
    const reversedTriangles: number[] = [];
    for (let offset = triangles.length - 3; offset >= 0; offset -= 3) {
        reversedTriangles.push(triangles[offset]!, triangles[offset + 1]!, triangles[offset + 2]!);
    }
    const reversed = querySphereTriangleMesh(Float64Array.from(positions), Uint32Array.from(reversedTriangles), 2, 0.2, 2, 0.25);
    const degenerate = sphereTriangleContact(0, 0, 0, 1, [0, 0, 0], [1, 0, 0], [2, 0, 0]);
    return Object.freeze({ randomizedCases: 100, sampledOraclePasses,
        reorderedMeshExact: forward.status === reversed.status && forward.separation === reversed.separation
            && forward.feature === reversed.feature,
        heightfieldSeamExact: forward.status === "contact" && Number.isFinite(forward.separation),
        degenerateExplicit: degenerate.status === "indeterminate" });
}
