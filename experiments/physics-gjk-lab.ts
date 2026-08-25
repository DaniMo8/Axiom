type Vec3 = [
    number,
    number,
    number
];
export type GjkStatus = "intersecting" | "separated" | "indeterminate";
export interface GjkResult {
    readonly status: GjkStatus;
    readonly iterations: number;
}
interface InternalGjkResult extends GjkResult {
    readonly simplex: readonly Vec3[];
}
function dot(a: Vec3, b: Vec3): number { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
function subtract(a: Vec3, b: Vec3): Vec3 { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }
function negate(a: Vec3): Vec3 { return [-a[0], -a[1], -a[2]]; }
function cross(a: Vec3, b: Vec3): Vec3 {
    return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
}
function tripleCross(a: Vec3, b: Vec3, c: Vec3): Vec3 { return cross(cross(a, b), c); }
function lengthSquared(a: Vec3): number { return dot(a, a); }
function farthest(vertices: Float64Array, direction: Vec3): Vec3 {
    let selected = 0, best = Number.NEGATIVE_INFINITY;
    for (let index = 0; index < vertices.length; index += 3) {
        const projection = vertices[index]! * direction[0]
            + vertices[index + 1]! * direction[1] + vertices[index + 2]! * direction[2];
        if (projection > best || (projection === best && index < selected)) {
            best = projection;
            selected = index;
        }
    }
    return [vertices[selected]!, vertices[selected + 1]!, vertices[selected + 2]!];
}
function support(a: Float64Array, b: Float64Array, direction: Vec3): Vec3 {
    return subtract(farthest(a, direction), farthest(b, negate(direction)));
}
function choosePerpendicular(vector: Vec3): Vec3 {
    const axis: Vec3 = Math.abs(vector[0]) <= Math.abs(vector[1]) && Math.abs(vector[0]) <= Math.abs(vector[2])
        ? [1, 0, 0] : Math.abs(vector[1]) <= Math.abs(vector[2]) ? [0, 1, 0] : [0, 0, 1];
    return cross(vector, axis);
}
function lineSimplex(simplex: Vec3[], direction: Vec3): boolean {
    const a = simplex[1]!, b = simplex[0]!, ao = negate(a), ab = subtract(b, a);
    if (dot(ab, ao) > 0) {
        const next = tripleCross(ab, ao, ab);
        const resolved = lengthSquared(next) < 1e-24 ? choosePerpendicular(ab) : next;
        direction[0] = resolved[0];
        direction[1] = resolved[1];
        direction[2] = resolved[2];
    }
    else {
        simplex.splice(0, 1);
        direction[0] = ao[0];
        direction[1] = ao[1];
        direction[2] = ao[2];
    }
    return false;
}
function triangleSimplex(simplex: Vec3[], direction: Vec3): boolean {
    const a = simplex[2]!, b = simplex[1]!, c = simplex[0]!;
    const ao = negate(a), ab = subtract(b, a), ac = subtract(c, a), abc = cross(ab, ac);
    const acOutside = cross(abc, ac);
    if (dot(acOutside, ao) > 0) {
        if (dot(ac, ao) > 0) {
            simplex.splice(1, 1);
            const next = tripleCross(ac, ao, ac);
            direction[0] = next[0];
            direction[1] = next[1];
            direction[2] = next[2];
            return false;
        }
        simplex.splice(0, 1);
        return lineSimplex(simplex, direction);
    }
    const abOutside = cross(ab, abc);
    if (dot(abOutside, ao) > 0) {
        simplex.splice(0, 1);
        return lineSimplex(simplex, direction);
    }
    if (dot(abc, ao) > 0) {
        direction[0] = abc[0];
        direction[1] = abc[1];
        direction[2] = abc[2];
    }
    else {
        simplex[0] = b;
        simplex[1] = c;
        direction[0] = -abc[0];
        direction[1] = -abc[1];
        direction[2] = -abc[2];
    }
    return false;
}
function tetrahedronSimplex(simplex: Vec3[], direction: Vec3): boolean {
    const a = simplex[3]!, b = simplex[2]!, c = simplex[1]!, d = simplex[0]!, ao = negate(a);
    const ab = subtract(b, a), ac = subtract(c, a), ad = subtract(d, a);
    let abc = cross(ab, ac), acd = cross(ac, ad), adb = cross(ad, ab);
    if (dot(abc, ad) > 0)
        abc = negate(abc);
    if (dot(acd, ab) > 0)
        acd = negate(acd);
    if (dot(adb, ac) > 0)
        adb = negate(adb);
    if (dot(abc, ao) > 0) {
        simplex.splice(0, 1);
        direction[0] = abc[0];
        direction[1] = abc[1];
        direction[2] = abc[2];
        return false;
    }
    if (dot(acd, ao) > 0) {
        simplex.splice(2, 1);
        direction[0] = acd[0];
        direction[1] = acd[1];
        direction[2] = acd[2];
        return false;
    }
    if (dot(adb, ao) > 0) {
        simplex.splice(1, 1);
        direction[0] = adb[0];
        direction[1] = adb[1];
        direction[2] = adb[2];
        return false;
    }
    return true;
}
function updateSimplex(simplex: Vec3[], direction: Vec3): boolean {
    if (simplex.length === 2)
        return lineSimplex(simplex, direction);
    if (simplex.length === 3)
        return triangleSimplex(simplex, direction);
    return tetrahedronSimplex(simplex, direction);
}
function validateVertices(vertices: Float64Array): void {
    if (!(vertices instanceof Float64Array) || vertices.length < 12 || vertices.length % 3 !== 0
        || vertices.length > 3 * 65536 || !vertices.every(Number.isFinite))
        throw new RangeError("vertices");
}
function runGjk(a: Float64Array, b: Float64Array, maximumIterations: number): InternalGjkResult {
    validateVertices(a);
    validateVertices(b);
    if (!Number.isSafeInteger(maximumIterations) || maximumIterations < 1 || maximumIterations > 128) {
        throw new RangeError("maximumIterations");
    }
    const direction: Vec3 = [1, 0, 0];
    const simplex: Vec3[] = [support(a, b, direction)];
    direction[0] = -simplex[0]![0];
    direction[1] = -simplex[0]![1];
    direction[2] = -simplex[0]![2];
    if (lengthSquared(direction) < 1e-24)
        return Object.freeze({ status: "intersecting", iterations: 0,
            simplex: Object.freeze(simplex) });
    for (let iteration = 1; iteration <= maximumIterations; iteration += 1) {
        const point = support(a, b, direction);
        const projection = dot(point, direction);
        if (projection < 0)
            return Object.freeze({ status: "separated", iterations: iteration,
                simplex: Object.freeze(simplex) });
        if (projection === 0)
            return Object.freeze({ status: "intersecting", iterations: iteration,
                simplex: Object.freeze(simplex) });
        simplex.push(point);
        if (updateSimplex(simplex, direction))
            return Object.freeze({ status: "intersecting", iterations: iteration,
                simplex: Object.freeze(simplex) });
        if (lengthSquared(direction) < 1e-24)
            return Object.freeze({ status: "indeterminate", iterations: iteration,
                simplex: Object.freeze(simplex) });
    }
    return Object.freeze({ status: "indeterminate", iterations: maximumIterations,
        simplex: Object.freeze(simplex) });
}
export function gjkIntersect(a: Float64Array, b: Float64Array, maximumIterations = 32): GjkResult {
    const result = runGjk(a, b, maximumIterations);
    return Object.freeze({ status: result.status, iterations: result.iterations });
}
interface EpaFace {
    readonly a: number;
    readonly b: number;
    readonly c: number;
    readonly normal: Vec3;
    readonly distance: number;
}
export interface EpaResult {
    readonly status: "penetrating" | "touching" | "separated" | "indeterminate";
    readonly depth: number;
    readonly normalX: number;
    readonly normalY: number;
    readonly normalZ: number;
    readonly iterations: number;
}
function makeFace(vertices: readonly Vec3[], a: number, b: number, c: number): EpaFace | null {
    const ab = subtract(vertices[b]!, vertices[a]!), ac = subtract(vertices[c]!, vertices[a]!);
    let normal = cross(ab, ac);
    const magnitude = Math.sqrt(lengthSquared(normal));
    if (magnitude < 1e-12)
        return null;
    normal = [normal[0] / magnitude, normal[1] / magnitude, normal[2] / magnitude];
    let distance = dot(normal, vertices[a]!);
    if (distance < 0) {
        normal = negate(normal);
        distance = -distance;
        return Object.freeze({ a, b: c, c: b, normal, distance });
    }
    return Object.freeze({ a, b, c, normal, distance });
}
function addBoundaryEdge(edges: [
    number,
    number
][], a: number, b: number): void {
    const reverse = edges.findIndex(edge => edge[0] === b && edge[1] === a);
    if (reverse >= 0)
        edges.splice(reverse, 1);
    else
        edges.push([a, b]);
}
export function epaPenetration(a: Float64Array, b: Float64Array, maximumIterations = 64, tolerance = 1e-8): EpaResult {
    if (!Number.isSafeInteger(maximumIterations) || maximumIterations < 1 || maximumIterations > 128
        || !Number.isFinite(tolerance) || tolerance <= 0 || tolerance > 1e-2)
        throw new RangeError("epa limits");
    const gjk = runGjk(a, b, 32);
    if (gjk.status === "separated")
        return Object.freeze({ status: "separated", depth: 0,
            normalX: 0, normalY: 0, normalZ: 0, iterations: 0 });
    if (gjk.status !== "intersecting" || gjk.simplex.length < 4)
        return Object.freeze({ status: "indeterminate", depth: 0,
            normalX: 0, normalY: 0, normalZ: 0, iterations: 0 });
    const vertices: Vec3[] = gjk.simplex.map(vertex => [...vertex] as Vec3);
    const faces: EpaFace[] = [];
    for (const triangle of [[0, 1, 2], [0, 3, 1], [0, 2, 3], [1, 3, 2]] as const) {
        const face = makeFace(vertices, triangle[0], triangle[1], triangle[2]);
        if (face !== null)
            faces.push(face);
    }
    if (faces.length < 4)
        return Object.freeze({ status: "indeterminate", depth: 0,
            normalX: 0, normalY: 0, normalZ: 0, iterations: 0 });
    for (let iteration = 1; iteration <= maximumIterations; iteration += 1) {
        faces.sort((left, right) => left.distance - right.distance || left.a - right.a || left.b - right.b || left.c - right.c);
        const closest = faces[0]!;
        const point = support(a, b, closest.normal);
        const projection = dot(point, closest.normal);
        if (projection - closest.distance <= tolerance) {
            return Object.freeze({ status: closest.distance <= tolerance ? "touching" : "penetrating",
                depth: closest.distance, normalX: closest.normal[0], normalY: closest.normal[1],
                normalZ: closest.normal[2], iterations: iteration });
        }
        if (vertices.length >= 128 || faces.length >= 256)
            break;
        const pointIndex = vertices.length;
        vertices.push(point);
        const edges: [
            number,
            number
        ][] = [];
        for (let index = faces.length - 1; index >= 0; index -= 1) {
            const face = faces[index]!;
            if (dot(face.normal, subtract(point, vertices[face.a]!)) > tolerance) {
                addBoundaryEdge(edges, face.a, face.b);
                addBoundaryEdge(edges, face.b, face.c);
                addBoundaryEdge(edges, face.c, face.a);
                faces.splice(index, 1);
            }
        }
        edges.sort((left, right) => left[0] - right[0] || left[1] - right[1]);
        for (const edge of edges) {
            const face = makeFace(vertices, edge[0], edge[1], pointIndex);
            if (face !== null)
                faces.push(face);
        }
        if (faces.length === 0)
            break;
    }
    return Object.freeze({ status: "indeterminate", depth: 0,
        normalX: 0, normalY: 0, normalZ: 0, iterations: maximumIterations });
}
function cube(cx: number, cy: number, cz: number, half: number, reverse = false): Float64Array {
    const values: number[] = [];
    for (const z of [-half, half])
        for (const y of [-half, half])
            for (const x of [-half, half]) {
                values.push(cx + x, cy + y, cz + z);
            }
    if (reverse) {
        const reversed: number[] = [];
        for (let index = values.length - 3; index >= 0; index -= 3)
            reversed.push(values[index]!, values[index + 1]!, values[index + 2]!);
        return Float64Array.from(reversed);
    }
    return Float64Array.from(values);
}
function rotatedBox(cx: number, cy: number, cz: number, angle: number, reverse = false): Float64Array {
    const cosine = Math.cos(angle), sine = Math.sin(angle), values: number[] = [];
    for (const z of [-0.75, 0.75])
        for (const y of [-1, 1])
            for (const x of [-1.5, 1.5]) {
                values.push(cx + x * cosine - y * sine, cy + x * sine + y * cosine, cz + z);
            }
    if (!reverse)
        return Float64Array.from(values);
    const reordered: number[] = [];
    for (let index = values.length - 3; index >= 0; index -= 3)
        reordered.push(values[index]!, values[index + 1]!, values[index + 2]!);
    return Float64Array.from(reordered);
}
function projectedOverlap(a: Float64Array, b: Float64Array, axisX: number, axisY: number, axisZ: number): boolean {
    let minimumA = Number.POSITIVE_INFINITY, maximumA = Number.NEGATIVE_INFINITY;
    let minimumB = Number.POSITIVE_INFINITY, maximumB = Number.NEGATIVE_INFINITY;
    for (let index = 0; index < a.length; index += 3) {
        const value = a[index]! * axisX + a[index + 1]! * axisY + a[index + 2]! * axisZ;
        minimumA = Math.min(minimumA, value);
        maximumA = Math.max(maximumA, value);
    }
    for (let index = 0; index < b.length; index += 3) {
        const value = b[index]! * axisX + b[index + 1]! * axisY + b[index + 2]! * axisZ;
        minimumB = Math.min(minimumB, value);
        maximumB = Math.max(maximumB, value);
    }
    return maximumA >= minimumB && maximumB >= minimumA;
}
function rotatedBoxSat(a: Float64Array, angleA: number, b: Float64Array, angleB: number): boolean {
    const axes = [[Math.cos(angleA), Math.sin(angleA), 0], [-Math.sin(angleA), Math.cos(angleA), 0],
        [Math.cos(angleB), Math.sin(angleB), 0], [-Math.sin(angleB), Math.cos(angleB), 0], [0, 0, 1]];
    return axes.every(axis => projectedOverlap(a, b, axis[0]!, axis[1]!, axis[2]!));
}
export interface GjkMeasurement {
    readonly randomizedCases: number;
    readonly oracleMatches: number;
    readonly reorderMatches: number;
    readonly maximumIterations: number;
    readonly touchingAccepted: boolean;
    readonly degenerateExplicit: boolean;
    readonly rotatedCases: number;
    readonly rotatedOracleMatches: number;
    readonly rotatedReorderMatches: number;
    readonly epaCases: number;
    readonly epaDepthMatches: number;
    readonly epaReorderMatches: number;
}
export function measureGjk(): GjkMeasurement {
    let state = 0x27c0ffee, oracleMatches = 0, reorderMatches = 0, usedIterations = 0;
    for (let sample = 0; sample < 10000; sample += 1) {
        state = Math.imul(state ^ sample, 16777619) >>> 0;
        const x = (state % 8000) / 1000 - 4;
        state = Math.imul(state ^ 0x9e3779b9, 16777619) >>> 0;
        const y = (state % 8000) / 1000 - 4;
        state = Math.imul(state ^ 0x85ebca6b, 16777619) >>> 0;
        const z = (state % 8000) / 1000 - 4;
        const expected = Math.abs(x) <= 2 && Math.abs(y) <= 2 && Math.abs(z) <= 2;
        const forward = gjkIntersect(cube(0, 0, 0, 1), cube(x, y, z, 1));
        const reordered = gjkIntersect(cube(0, 0, 0, 1, true), cube(x, y, z, 1, true));
        if ((forward.status === "intersecting") === expected)
            oracleMatches += 1;
        if (forward.status === reordered.status)
            reorderMatches += 1;
        usedIterations = Math.max(usedIterations, forward.iterations, reordered.iterations);
    }
    const touchingAccepted = gjkIntersect(cube(0, 0, 0, 1), cube(2, 0, 0, 1)).status === "intersecting";
    const flat = new Float64Array([0, 0, 0, 1, 0, 0, 2, 0, 0, 3, 0, 0]);
    const degenerateExplicit = gjkIntersect(flat, cube(10, 0, 0, 1)).status !== "intersecting";
    let rotatedOracleMatches = 0, rotatedReorderMatches = 0;
    for (let sample = 0; sample < 5000; sample += 1) {
        state = Math.imul(state ^ sample ^ 0xa511e9b3, 16777619) >>> 0;
        const x = (state % 8000) / 1000 - 4, angleA = (sample % 360) * Math.PI / 180;
        state = Math.imul(state ^ 0x63d83595, 16777619) >>> 0;
        const y = (state % 8000) / 1000 - 4, angleB = ((sample * 17) % 360) * Math.PI / 180;
        state = Math.imul(state ^ 0x9e3779b9, 16777619) >>> 0;
        const z = (state % 5000) / 1000 - 2.5;
        const a = rotatedBox(0, 0, 0, angleA), b = rotatedBox(x, y, z, angleB);
        const expected = rotatedBoxSat(a, angleA, b, angleB);
        const forward = gjkIntersect(a, b), reordered = gjkIntersect(rotatedBox(0, 0, 0, angleA, true), rotatedBox(x, y, z, angleB, true));
        if ((forward.status === "intersecting") === expected)
            rotatedOracleMatches += 1;
        if (forward.status === reordered.status)
            rotatedReorderMatches += 1;
    }
    let epaDepthMatches = 0, epaReorderMatches = 0;
    for (let sample = 0; sample < 1000; sample += 1) {
        state = Math.imul(state ^ sample ^ 0xc2b2ae35, 16777619) >>> 0;
        const x = (state % 3800) / 1000 - 1.9;
        state = Math.imul(state ^ 0x27d4eb2f, 16777619) >>> 0;
        const y = (state % 3800) / 1000 - 1.9;
        state = Math.imul(state ^ 0x165667b1, 16777619) >>> 0;
        const z = (state % 3800) / 1000 - 1.9;
        const expected = Math.min(2 - Math.abs(x), 2 - Math.abs(y), 2 - Math.abs(z));
        const forward = epaPenetration(cube(0, 0, 0, 1), cube(x, y, z, 1));
        const reordered = epaPenetration(cube(0, 0, 0, 1, true), cube(x, y, z, 1, true));
        if (forward.status === "penetrating" && Math.abs(forward.depth - expected) <= 1e-7)
            epaDepthMatches += 1;
        if (forward.status === reordered.status && Math.abs(forward.depth - reordered.depth) <= 1e-7)
            epaReorderMatches += 1;
    }
    return Object.freeze({ randomizedCases: 10000, oracleMatches, reorderMatches,
        maximumIterations: usedIterations, touchingAccepted, degenerateExplicit,
        rotatedCases: 5000, rotatedOracleMatches, rotatedReorderMatches,
        epaCases: 1000, epaDepthMatches, epaReorderMatches });
}
