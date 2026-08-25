declare const process: {
    readonly argv: readonly string[];
};
export interface AnimationOverrideRuntimeExperimentReport {
    readonly jointCount: number;
    readonly patchedJointCount: number;
    readonly iterations: number;
    readonly sparseMicroseconds: number;
    readonly denseMicroseconds: number;
    readonly speedup: number;
    readonly sparseBytes: number;
    readonly denseBytes: number;
    readonly checksum: number;
}
function applyPatch(output: Float32Array, joint: number, weight: number): void {
    const offset = joint * 10;
    output[offset] = Math.fround(output[offset]! * weight + .01);
    output[offset + 1] = Math.fround(output[offset + 1]! * weight + .02);
    output[offset + 2] = Math.fround(output[offset + 2]! * weight + .03);
}
/** Research-only M22 sparse animation override patch experiment. */
export function runAnimationOverrideRuntimeExperiment(jointCount = 128, patchedJointCount = 8, iterations = 100000): AnimationOverrideRuntimeExperimentReport {
    if (!Number.isInteger(jointCount) || jointCount < 1 || jointCount > 1024 || !Number.isInteger(patchedJointCount)
        || patchedJointCount < 0 || patchedJointCount > jointCount || !Number.isInteger(iterations)
        || iterations < 1 || iterations > 1000000)
        throw new RangeError("animation override experiment limits are invalid");
    const initial = new Float32Array(jointCount * 10);
    initial.fill(1);
    const sparse = initial.slice(), dense = initial.slice(), joints = new Uint16Array(patchedJointCount);
    const weights = new Float32Array(jointCount);
    weights.fill(1);
    for (let index = 0; index < patchedJointCount; index += 1) {
        const joint = Math.floor(index * jointCount / Math.max(1, patchedJointCount));
        joints[index] = joint;
        weights[joint] = Math.fround(.25 + index % 4 * .125);
    }
    const sparseStart = performance.now();
    for (let iteration = 0; iteration < iterations; iteration += 1)
        for (let index = 0; index < joints.length; index += 1)
            applyPatch(sparse, joints[index]!, weights[joints[index]!]!);
    const sparseMicroseconds = Math.max(0, Math.round((performance.now() - sparseStart) * 1000));
    const denseStart = performance.now();
    for (let iteration = 0; iteration < iterations; iteration += 1)
        for (let joint = 0; joint < jointCount; joint += 1)
            if (weights[joint] !== 1)
                applyPatch(dense, joint, weights[joint]!);
    const denseMicroseconds = Math.max(0, Math.round((performance.now() - denseStart) * 1000));
    let checksum = 0;
    for (let index = 0; index < sparse.length; index += 1) {
        if (sparse[index] !== dense[index])
            throw new Error("sparse and dense override results diverged");
        checksum = Math.fround(checksum + sparse[index]!);
    }
    return Object.freeze({ jointCount, patchedJointCount, iterations, sparseMicroseconds, denseMicroseconds,
        speedup: denseMicroseconds / Math.max(1, sparseMicroseconds), sparseBytes: joints.byteLength + patchedJointCount * 44,
        denseBytes: weights.byteLength + jointCount * 40, checksum });
}
if (process.argv[1]?.endsWith("animation-override-runtime-lab.ts"))
    console.log(JSON.stringify(runAnimationOverrideRuntimeExperiment(), null, 2));
