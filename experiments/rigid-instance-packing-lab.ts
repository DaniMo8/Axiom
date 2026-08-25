export interface RigidInstancePackingExperimentResult {
    readonly instanceCount: number;
    readonly fullBytes: number;
    readonly packedBytes: number;
    readonly copyMedianMs: number;
    readonly packMedianMs: number;
    readonly checksum: number;
    readonly adopted: boolean;
}
/** M23 research only. */
export function runRigidInstancePackingExperiment(instanceCount: number, repetitions: number): RigidInstancePackingExperimentResult {
    if (!Number.isInteger(instanceCount) || instanceCount < 1 || instanceCount > 100000 || !Number.isInteger(repetitions)
        || repetitions < 3 || repetitions > 31 || repetitions % 2 === 0)
        throw new RangeError("instance packing experiment input is invalid");
    const source = new Float32Array(instanceCount * 16);
    for (let instance = 0; instance < instanceCount; instance += 1) {
        const offset = instance * 16, angle = Math.fround((instance % 4096) * Math.PI / 2048), cosine = Math.fround(Math.cos(angle));
        const sine = Math.fround(Math.sin(angle)), scale = Math.fround(.25 + (instance % 32) / 16);
        source[offset] = Math.fround(cosine * scale);
        source[offset + 1] = Math.fround(sine * scale);
        source[offset + 4] = Math.fround(-sine * scale);
        source[offset + 5] = Math.fround(cosine * scale);
        source[offset + 10] = scale;
        source[offset + 12] = Math.fround((instance % 1000) - 500);
        source[offset + 13] = Math.fround(Math.floor(instance / 1000) - 50);
        source[offset + 14] = Math.fround((instance % 17) - 8);
        source[offset + 15] = 1;
    }
    const full = new Float32Array(source.length), packed = new Float32Array(instanceCount * 12);
    const copyTimes: number[] = [], packTimes: number[] = [];
    for (let repetition = 0; repetition < repetitions + 2; repetition += 1) {
        let start = performance.now();
        full.set(source);
        const copy = performance.now() - start;
        start = performance.now();
        for (let instance = 0; instance < instanceCount; instance += 1) {
            const input = instance * 16, output = instance * 12;
            packed[output] = source[input]!;
            packed[output + 1] = source[input + 4]!;
            packed[output + 2] = source[input + 8]!;
            packed[output + 3] = source[input + 12]!;
            packed[output + 4] = source[input + 1]!;
            packed[output + 5] = source[input + 5]!;
            packed[output + 6] = source[input + 9]!;
            packed[output + 7] = source[input + 13]!;
            packed[output + 8] = source[input + 2]!;
            packed[output + 9] = source[input + 6]!;
            packed[output + 10] = source[input + 10]!;
            packed[output + 11] = source[input + 14]!;
        }
        const pack = performance.now() - start;
        if (repetition >= 2) {
            copyTimes.push(copy);
            packTimes.push(pack);
        }
    }
    copyTimes.sort((a, b) => a - b);
    packTimes.sort((a, b) => a - b);
    let checksum = 0, exact = true;
    const mapping = [0, 4, 8, 12, 1, 5, 9, 13, 2, 6, 10, 14] as const;
    for (let instance = 0; instance < instanceCount; instance += 1) {
        const input = instance * 16, output = instance * 12;
        for (let component = 0; component < 12; component += 1) {
            const value = packed[output + component]!;
            exact &&= value === source[input + mapping[component]!]!;
            checksum = Math.fround(checksum + value * ((component + 1) / 16));
        }
    }
    const middle = repetitions >>> 1, copyMedianMs = copyTimes[middle]!, packMedianMs = packTimes[middle]!;
    return Object.freeze({ instanceCount, fullBytes: full.byteLength, packedBytes: packed.byteLength, copyMedianMs, packMedianMs,
        checksum, adopted: exact && packed.byteLength * 4 === full.byteLength * 3 && packMedianMs <= copyMedianMs * 1.5 });
}
