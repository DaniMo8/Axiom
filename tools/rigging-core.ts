export interface Bounds3 {
    readonly min: readonly [
        number,
        number,
        number
    ];
    readonly max: readonly [
        number,
        number,
        number
    ];
}
export interface HumanoidSkeleton {
    readonly names: readonly string[];
    readonly parents: Int16Array;
    readonly localTranslations: Float32Array;
    readonly globalPositions: Float32Array;
    readonly inverseBindMatrices: Float32Array;
}
export interface RigWeights {
    readonly joints: Uint16Array;
    readonly weights: Float32Array;
}
export interface ToolAnimationTrack {
    readonly joint: number;
    readonly path: "translation" | "rotation";
    readonly values: Float32Array;
}
export interface ToolAnimation {
    readonly name: string;
    readonly times: Float32Array;
    readonly tracks: readonly ToolAnimationTrack[];
}
const NAMES = ["hips", "spine", "chest", "neck", "head", "upperArm.L", "lowerArm.L",
    "hand.L", "upperArm.R", "lowerArm.R", "hand.R", "upperLeg.L", "lowerLeg.L", "foot.L", "toe.L", "upperLeg.R", "lowerLeg.R", "foot.R", "toe.R"] as const;
const PARENTS = [-1, 0, 1, 2, 3, 2, 5, 6, 2, 8, 9, 0, 11, 12, 13, 0, 15, 16, 17] as const;
function finiteBounds(bounds: Bounds3): void {
    if (typeof bounds !== "object" || bounds === null || bounds.min.length !== 3 || bounds.max.length !== 3)
        throw new RangeError("bounds must contain two XYZ triples");
    for (let i = 0; i < 3; i += 1)
        if (!Number.isFinite(bounds.min[i]) || !Number.isFinite(bounds.max[i]) || bounds.max[i]! <= bounds.min[i]!)
            throw new RangeError("bounds must be finite and positive");
    const height = bounds.max[1] - bounds.min[1];
    if (height < .5 || height > 3)
        throw new RangeError("humanoid height is out of range");
}
/** AX-TOOL-RIG-001 */
export function createHumanoidSkeleton(bounds: Bounds3): HumanoidSkeleton {
    finiteBounds(bounds);
    const min = bounds
        .min, max = bounds.max, h = max[1] - min[1], cx = (min[0] + max[0]) * .5, cz = (min[2] + max[2]) * .5, w = max[0] - min[0], d = max[2] - min[2];
    const y = (n: number) => min[1] + h * n, armX = Math.min(w * .43, h * .17), hipX = Math.min(w * .20, h * .065), footZ = cz + d * .23;
    const points: number[][] = [
        [cx, y(.49), cz], [cx, y(.61), cz], [cx, y(.73), cz], [cx, y(.82), cz], [cx, y(.91), cz],
        [cx - armX * .55, y(.735), cz], [cx - armX * .72, y(.58), cz], [cx - armX * .78, y(.43), cz],
        [cx + armX * .55, y(.735), cz], [cx + armX * .72, y(.58), cz], [cx + armX * .78, y(.43), cz],
        [cx - hipX, y(.47), cz], [cx - hipX, y(.255), cz], [cx - hipX, y(.045), cz], [cx - hipX, y(.025), footZ],
        [cx + hipX, y(.47), cz], [cx + hipX, y(.255), cz], [cx + hipX, y(.045), cz], [cx + hipX, y(.025), footZ],
    ];
    const parents = new Int16Array(PARENTS), globalPositions = new Float32Array(points
        .length * 3), localTranslations = new Float32Array(points.length * 3), inverseBindMatrices = new Float32Array(points.length * 16);
    for (let i = 0; i < points.length; i += 1) {
        const p = points[i]!, parent = parents[i]!;
        for (let c = 0; c < 3; c += 1) {
            const value = p[c]!;
            globalPositions[i * 3 + c] = value;
            localTranslations[i * 3 + c] = parent < 0 ? value : value - points[parent]![c]!;
        }
        const o = i * 16;
        inverseBindMatrices[o] = 1;
        inverseBindMatrices[o + 5] = 1;
        inverseBindMatrices[o + 10] = 1;
        inverseBindMatrices[o + 15] = 1;
        inverseBindMatrices[o + 12] = -p[0]!;
        inverseBindMatrices[o + 13] = -p[1]!;
        inverseBindMatrices[o + 14] = -p[2]!;
    }
    return Object.freeze({ names: Object.freeze([...NAMES]), parents, localTranslations, globalPositions, inverseBindMatrices });
}
function segmentDistanceSquared(px: number, py: number, pz: number, ax: number, ay: number, az: number, bx: number, by: number, bz: number): number {
    const dx = bx - ax, dy = by - ay, dz = bz - az, l2 = dx * dx + dy * dy + dz * dz;
    const t = l2 > 1e-12 ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy + (pz - az) * dz) / l2)) : 0;
    const x = px - (ax + dx * t), y = py - (ay + dy * t), z = pz - (az + dz * t);
    return x * x + y * y + z * z;
}
/** AX-TOOL-RIG-002 */
export function assignHumanoidWeights(positions: Float32Array, skeleton: HumanoidSkeleton): RigWeights {
    if (!(positions instanceof Float32Array) || positions.length < 3 || positions.length % 3 !== 0 || positions.length / 3 > 1048575)
        throw new RangeError("positions are invalid");
    if (skeleton.names.length !== 19 || skeleton.parents.length !== 19 || skeleton.globalPositions.length !== 57)
        throw new RangeError("skeleton is invalid");
    const joints = new Uint16Array(positions
        .length / 3 * 4), weights = new Float32Array(joints.length), g = skeleton.globalPositions, hipsY = g[1]!, chestY = g[7]!, centerX = g[0]!;
    for (let v = 0; v < positions.length / 3; v += 1) {
        const px = positions[v * 3]!, py = positions[v * 3 + 1]!, pz = positions[v * 3 + 2]!;
        if (!Number.isFinite(px) || !Number.isFinite(py) || !Number.isFinite(pz))
            throw new RangeError("positions must be finite");
        const bestD = [Infinity, Infinity, Infinity, Infinity], bestJ = [0, 0, 0, 0];
        for (let j = 0; j < 19; j += 1) {
            const parent = skeleton.parents[j]!, a = parent < 0 ? j : parent;
            const isLeft = (j
                >= 5 && j <= 7) || (j >= 11 && j <= 14), isRight = (j >= 8 && j <= 10) || (j >= 15 && j <= 18), isArm = j >= 5 && j <= 10, isLeg = j >= 11;
            if (px < centerX - .01 && isRight || px > centerX + .01 && isLeft)
                continue;
            if (isArm && (py < hipsY || Math.abs(px - centerX) < .055))
                continue;
            if (isLeg && (py > hipsY + .04 || Math.abs(px - centerX) < .018))
                continue;
            let d = segmentDistanceSquared(px, py, pz, g[a * 3]!, g[a * 3 + 1]!, g[a * 3 + 2]!, g[j * 3]!, g[j * 3 + 1]!, g[j * 3 + 2]!);
            if (!isArm && !isLeg && Math.abs(px - centerX) > .14)
                d += .025;
            if (isArm && py > chestY + .13)
                d += .04;
            for (let k = 0; k < 4; k += 1)
                if (d < bestD[k]!) {
                    for (let q = 3; q > k; q -= 1) {
                        bestD[q] = bestD[q - 1]!;
                        bestJ[q] = bestJ[q - 1]!;
                    }
                    bestD[k] = d;
                    bestJ[k] = j;
                    break;
                }
        }
        let sum = 0;
        for (let k = 0; k < 4; k += 1) {
            const influence = Number.isFinite(bestD[k]!) ? 1 / ((bestD[k]! + .0004) * (bestD[k]! + .0004)) : 0;
            joints[v * 4 + k] = bestJ[k]!;
            weights[v * 4 + k] = influence;
            sum += influence;
        }
        if (!(sum > 0)) {
            joints[v * 4] = 0;
            weights[v * 4] = 1;
            sum = 1;
        }
        for (let k = 0; k < 4; k += 1)
            weights[v * 4 + k] /= sum;
    }
    return Object.freeze({ joints, weights });
}
function axisAngle(x:
number, y: number, z: number, radians: number): number[] { const s = Math.sin(radians * .5); return [x * s, y * s, z * s, Math.cos(radians * .5)]; }
/** AX-TOOL-ANI-002 */
export function createIdleAnimation(skeleton: HumanoidSkeleton, durationSeconds = 4): ToolAnimation {
    if (skeleton.names.length !== 19 || !Number.isFinite(durationSeconds) || durationSeconds < 2 || durationSeconds > 10)
        throw new RangeError("idle animation input is invalid");
    const times = new Float32Array([0, durationSeconds / 3, durationSeconds * 2 / 3, durationSeconds]), tracks: ToolAnimationTrack[] = [];
    const rotation = (joint: number, axis: readonly [
        number,
        number,
        number
    ], degrees: number) => {
        const values = new Float32Array(16);
        for (let k = 0; k < 4; k += 1) {
            const phase = k === 1 ? 1 : k === 2 ? -1 : 0, q = axisAngle(axis[0], axis[1], axis[2], degrees * Math.PI / 180 * phase);
            values.set(q, k * 4);
        }
        tracks.push(Object.freeze({ joint, path: "rotation" as const, values }));
    };
    const hips = new Float32Array(12), base = skeleton.localTranslations;
    for (let k = 0; k < 4; k += 1) {
        hips[k * 3] = base[0]!;
        hips[k * 3 + 1] = base[1]! + ((k === 1 || k === 2) ? .004 : 0);
        hips[k * 3 + 2] = base[2]!;
    }
    tracks.push(Object.freeze({ joint: 0, path: "translation", values: hips }));
    rotation(2, [0, 0, 1], 1.25);
    rotation(3, [0, 1, 0], .8);
    rotation(5, [0, 0, 1], -.8);
    rotation(8, [0, 0, 1], .8);
    return Object.freeze({ name: "Idle", times, tracks: Object.freeze(tracks) });
}
