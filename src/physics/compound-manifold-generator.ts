import type { CompoundBodyObservation, CompoundChild } from "./compound-contact-observation.ts";
type Box = Extract<CompoundChild, {
    readonly kind: "box";
}>;
type Sphere = Extract<CompoundChild, {
    readonly kind: "sphere";
}>;
function rotate(q: readonly number[], x: number, y: number, z: number): [
    number,
    number,
    number
] {
    const [qx, qy, qz, qw] = q, tx = 2 * (qy! * z - qz! * y), ty = 2 * (qz! * x - qx! * z), tz = 2 * (qx! * y - qy! * x);
    return [x + qw! * tx + qy! * tz - qz! * ty, y + qw! * ty + qz! * tx - qx! * tz, z + qw! * tz + qx! * ty - qy! * tx];
}
function center(body: CompoundBodyObservation, child: CompoundChild): [
    number,
    number,
    number
] {
    const r = rotate(body.orientation, ...child.offset);
    return [body.position[0] + r[0], body.position[1] + r[1], body.position[2] + r[2]];
}
function axes(body: CompoundBodyObservation): readonly [
    readonly number[],
    readonly number[],
    readonly number[]
] {
    return [rotate(body.orientation, 1, 0, 0), rotate(body.orientation, 0, 1, 0), rotate(body.orientation, 0, 0, 1)];
}
function dot(a: readonly number[], b: readonly number[]): number { return a[0]! * b[0]! + a[1]! * b[1]! + a[2]! * b[2]!; }
function supportBox(c: readonly number[], basis: ReturnType<typeof axes>, half: readonly number[], n: readonly number[], sign: number): number[] {
    const out = [...c];
    for (let i = 0; i < 3; i += 1) {
        const s = dot(basis[i]!, n) * sign >= 0 ? 1 : -1;
        for (let k = 0; k < 3; k += 1)
            out[k] = out[k]! + basis[i]![k]! * half[i]! * s;
    }
    return out;
}
function write(output: Float64Array, n: readonly number[], depth: number, pa: readonly number[], pb: readonly number[], feature: number): number {
    output[0] = n[0]!;
    output[1] = n[1]!;
    output[2] = n[2]!;
    output[3] = Math.max(0, depth);
    output[4] = (pa[0]! + pb[0]!) * .5;
    output[5] = (pa[1]! + pb[1]!) * .5;
    output[6] = (pa[2]! + pb[2]!) * .5;
    output[7] = feature;
    return 1;
}
function sphereSphere(ab: CompoundBodyObservation, a: Sphere, bb: CompoundBodyObservation, b: Sphere, output: Float64Array): number {
    const ac = center(ab, a), bc = center(bb, b), d = [bc[0] - ac[0], bc[1] - ac[1], bc[2] - ac[2]], length = Math.hypot(...d), sum = a.radius + b.radius;
    if (length > sum)
        return 0;
    const n = length > 1e-12 ? d.map(v => v / length) : [1, 0, 0];
    return write(output, n, sum - length, ac.map((v, i) => v + n[i]! * a.radius), bc.map((v, i) => v - n[i]! * b.radius), 16);
}
function sphereBox(sb: CompoundBodyObservation, sphere: Sphere, bb: CompoundBodyObservation, box: Box, output: Float64Array, flip: boolean): number {
    const sc = center(sb, sphere), bc = center(bb, box), basis = axes(bb), delta = sc.map((v, i) => v - bc[i]!);
    const closest = [...bc];
    for (let i = 0; i < 3; i += 1) {
        const p = Math.max(-box.halfExtents[i]!, Math.min(box.halfExtents[i]!, dot(delta, basis[i]!)));
        for (let k = 0; k < 3; k += 1)
            closest[k] = closest[k]! + basis[i]![k]! * p;
    }
    const d = closest.map((v, i) => v - sc[i]!), length = Math.hypot(...d);
    if (length > sphere.radius)
        return 0;
    const n = length > 1e-12 ? d.map(v => v / length) : [...basis[0]!];
    if (flip)
        for (let i = 0; i < 3; i += 1)
            n[i] = -n[i]!;
    const ps = sc.map((v, i) => v + (flip ? -1 : 1) * n[i]! * sphere.radius);
    return flip ? write(output, n, sphere.radius - length, closest, ps, 17) : write(output, n, sphere.radius - length, ps, closest, 17);
}
function boxBox(ab: CompoundBodyObservation, a: Box, bb: CompoundBodyObservation, b: Box, output: Float64Array): number {
    const ac = center(ab, a), bc = center(bb, b), aa = axes(ab), ba = axes(bb), delta = bc.map((v, i) => v - ac[i]!);
    const candidates: number[][] = [];
    aa.forEach(v => candidates.push([...v]));
    ba.forEach(v => candidates.push([...v]));
    for (const x of aa)
        for (const y of ba)
            candidates.push([x[1]! * y[2]! - x[2]! * y[1]!, x[2]! * y[0]! - x[0]! * y[2]!, x[0]! * y[1]! - x[1]! * y[0]!]);
    let depth = Infinity, feature = -1, normal: number[] = [];
    for (let id = 0; id < 15; id += 1) {
        const axis = candidates[id]!, length = Math.hypot(...axis);
        if (length < 1e-10)
            continue;
        const n = axis.map(v => v / length);
        const ra = a.halfExtents.reduce((s, h, i) => s + h * Math.abs(dot(aa[i]!,
        n)), 0), rb = b.halfExtents.reduce((s, h, i) => s + h * Math.abs(dot(ba[i]!, n)), 0), overlap = ra + rb - Math.abs(dot(delta, n));
        if (overlap < -1e-12)
            return 0;
        if (overlap < depth - 1e-12) {
            depth = overlap;
            feature = id;
            normal = dot(delta, n) >= 0 ? n : n.map(v => -v);
        }
    }
    if (feature < 0)
        return 0;
    return write(output, normal, depth, supportBox(ac, aa, a.halfExtents, normal, 1), supportBox(bc, ba, b.halfExtents, normal, -1), feature);
}
/** AX-PHY-080 */
export function generateCompoundChildContact(aBody:
CompoundBodyObservation, a: CompoundChild, bBody: CompoundBodyObservation, b: CompoundChild, output: Float64Array): number {
    if (!(output instanceof Float64Array) || output.length < 8)
        throw new RangeError("compound manifold output is invalid");
    if (a.kind === "sphere" && b.kind === "sphere")
        return sphereSphere(aBody, a, bBody, b, output);
    if (a.kind === "sphere" && b.kind === "box")
        return sphereBox(aBody, a, bBody, b, output, false);
    if (a.kind === "box" && b.kind === "sphere")
        return sphereBox(bBody, b, aBody, a, output, true);
    return boxBox(aBody, a as Box, bBody, b as Box, output);
}
