import { applyRotationalBodyAngularImpulse,
readRotationalBodySnapshot, writeRotationalBodyInverseInertiaWorld, type RotationalBody } from "./rotational-body.ts";
export interface RotationalContactImpulseReceipt {
    readonly normalImpulse: number;
    readonly frictionImpulse: number;
}
const cross = (a: ArrayLike<number>, b: ArrayLike<number>) => [a[1]! * b[2]! - a[2]! * b[1]!, a[2]! * b[0]! - a[0]! * b[2]!, a[0]! * b[1]! - a[1]! * b[0]!];
const dot = (a: ArrayLike<number>, b: ArrayLike<number>) => a[0]! * b[0]! + a[1]! * b[1]! + a[2]! * b[2]!;
function matrixVector(m: Float64Array, v: ArrayLike<number>): number[] {
    return [m[0]! * v[0]! + m[1]! * v[1]! + m[2]! * v[2]!, m[3]! * v[0]! + m[4]! * v[1]! + m[5]! * v[2]!, m[6]! * v[0]! + m[7]! * v[1]! + m[8]! * v[2]!];
}
function effective(inverseMass: number, inertia: Float64Array, arm: ArrayLike<number>, axis: ArrayLike<number>): number {
    const rx = cross(arm, axis);
    return inverseMass + dot(cross(matrixVector(inertia, rx), arm), axis);
}
function localImpulse(body: RotationalBody, world: readonly number[]): number[] {
    const q = readRotationalBodySnapshot(body).orientation,
    [x, y, z, w] = q, tx = 2 * (-y * world[2]! + z * world[1]!), ty = 2 * (-z * world[0]! + x * world[2]!), tz = 2 * (-x * world[1]! + y * world[0]!);
    return [world[0]! + w * tx - y * tz + z * ty, world[1]! + w * ty - z * tx + x * tz, world[2]! + w * tz - x * ty + y * tx];
}
/** AX-PHY-083 */
export function solveRotationalContactImpulse(a:
RotationalBody, b: RotationalBody, aPosition: Float64Array, bPosition: Float64Array, aVelocity: Float64Array, bVelocity: Float64Array, inverseMassA:
number, inverseMassB: number, contact: Float64Array, restitution: number, friction: number, bias: number): RotationalContactImpulseReceipt {
    const arrays = [aPosition, bPosition, aVelocity, bVelocity];
    if (arrays.some(value => !(value instanceof Float64Array) || value.length < 3 || [...value.slice(0, 3)].some(v => !Number.isFinite(v)))
        || !(contact instanceof Float64Array) || contact.length < 8 || [...contact.slice(0, 8)].some(v => !Number.isFinite(v))
        || !Number.isFinite(inverseMassA) || inverseMassA < 0 || !Number.isFinite(inverseMassB) || inverseMassB < 0
        || !Number.isFinite(restitution) || restitution < 0 || restitution > 1 || !Number.isFinite(friction) || friction < 0 || friction > 10
        || !Number.isFinite(bias) || bias < 0 || bias > 1)
        throw new RangeError("rotational contact solve input is invalid");
    const n = [contact[0]!, contact[1]!, contact[2]!], ra = [contact[4]! - aPosition[0]!, contact[5]! - aPosition[1]!, contact[6]! - aPosition[2]!],
    rb = [contact[4]! - bPosition[0]!, contact[5]! - bPosition[1]!, contact[6]! - bPosition[2]!], ia = new Float64Array(9), ib = new Float64Array(9);
    if (Math.abs(Math.hypot(...n) - 1) > 1e-9 || contact[3]! < 0)
        throw new RangeError("contact manifold is invalid");
    writeRotationalBodyInverseInertiaWorld(a, ia);
    writeRotationalBodyInverseInertiaWorld(b, ib);
    const wa = readRotationalBodySnapshot(a).angularVelocity, wb = readRotationalBodySnapshot(b).angularVelocity,
    va = aVelocity.map((v, i) => v + cross(wa, ra)[i]!), vb = bVelocity.map((v, i) => v + cross(wb, rb)[i]!), relative = vb.map((v, i) => v - va[i]!);
    const vn = dot(relative, n), denominator = effective(inverseMassA, ia, ra, n) + effective(inverseMassB,
    ib, rb, n), normalImpulse = denominator > 0 ? Math.max(0, (-(1 + restitution) * vn + bias * 60 * contact[3]!) / denominator) : 0;
    const tangentRaw = relative.map((v, i) => v - vn * n[i]!), tangentLength = Math.hypot(...tangentRaw), tangent = tangentLength > 1e-12 ? tangentRaw
        .map(v =>
        v / tangentLength) : [0, 0, 0], tangentDenominator = effective(inverseMassA, ia, ra, tangent) + effective(inverseMassB, ib, rb, tangent),
        unclamped = tangentDenominator > 0 ? -dot(relative, tangent) / tangentDenominator : 0, frictionImpulse = Math.max(-friction * normalImpulse,
        Math.min(friction * normalImpulse, unclamped)), impulse = n.map((v, i) => v * normalImpulse + tangent[i]! * frictionImpulse);
    for (let i = 0; i < 3; i += 1) {
        aVelocity[i] = aVelocity[i]! - impulse[i]! * inverseMassA;
        bVelocity[i] = bVelocity[i]! + impulse[i]! * inverseMassB;
    }
    const aAngular = localImpulse(a, cross(ra, impulse).map(v => -v)), bAngular = localImpulse(b, cross(rb, impulse));
    applyRotationalBodyAngularImpulse(a, aAngular[0]!, aAngular[1]!, aAngular[2]!);
    applyRotationalBodyAngularImpulse(b, bAngular[0]!, bAngular[1]!, bAngular[2]!);
    return Object.freeze({ normalImpulse, frictionImpulse });
}
