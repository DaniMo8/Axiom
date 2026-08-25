declare const process: {
    readonly argv: readonly string[];
};
export interface SkeletonRebaseExperimentReport {
    readonly renamedCompatible: boolean;
    readonly changedRestDetected: boolean;
    readonly reorderedCompatible: boolean;
    readonly missingRejected: boolean;
    readonly ambiguousRejected: boolean;
    readonly acceptedCases: number;
    readonly rejectedCases: number;
}
interface RebaseResult {
    readonly compatible: boolean;
    readonly restMismatchCount: number;
}
function evaluateSkeletonRebase(baseParents: Int16Array, baseRest: Float32Array, targetParents: Int16Array, targetRest: Float32Array): RebaseResult {
    const count = baseParents.length;
    if (count < 1 || count > 1024 || targetParents.length !== count || baseRest.length !== count * 3 || targetRest.length !== count * 3) {
        return Object.freeze({ compatible: false, restMismatchCount: 0 });
    }
    const exactTopology = baseParents.every((parent, index) => parent === targetParents[index]);
    if (exactTopology) {
        let mismatches = 0;
        for (let joint = 0; joint < count; joint += 1) {
            const offset = joint * 3;
            if (baseRest[offset] !== targetRest[offset] || baseRest[offset + 1] !== targetRest[offset + 1]
                || baseRest[offset + 2] !== targetRest[offset + 2])
                mismatches += 1;
        }
        return Object.freeze({ compatible: true, restMismatchCount: mismatches });
    }
    const buildKeys = (parents: Int16Array, rest: Float32Array): string[] | undefined => {
        const keys = new Array<string>(count), visiting = new Uint8Array(count);
        const keyFor = (joint: number): string | undefined => {
            if (joint < 0 || joint >= count || visiting[joint] === 1)
                return undefined;
            if (keys[joint] !== undefined)
                return keys[joint];
            visiting[joint] = 1;
            const parent = parents[joint]!;
            if (parent >= joint && parent !== -1)
                return undefined;
            const parentKey = parent === -1 ? "root" : keyFor(parent);
            if (parentKey === undefined)
                return undefined;
            const offset = joint * 3;
            const key = `${parentKey}/${rest[offset]!.toFixed(5)},${rest[offset + 1]!.toFixed(5)},${rest[offset + 2]!.toFixed(5)}`;
            keys[joint] = key;
            visiting[joint] = 2;
            return key;
        };
        for (let joint = 0; joint < count; joint += 1)
            if (keyFor(joint) === undefined)
                return undefined;
        return keys;
    };
    const baseKeys = buildKeys(baseParents, baseRest), targetKeys = buildKeys(targetParents, targetRest);
    if (baseKeys === undefined || targetKeys === undefined)
        return Object.freeze({ compatible: false, restMismatchCount: 0 });
    const unique = new Map<string, number>();
    for (let joint = 0; joint < count; joint += 1) {
        const key = targetKeys[joint]!;
        if (unique.has(key))
            return Object.freeze({ compatible: false, restMismatchCount: 0 });
        unique.set(key, joint);
    }
    for (const key of baseKeys)
        if (!unique.has(key))
            return Object.freeze({ compatible: false, restMismatchCount: 0 });
    return Object.freeze({ compatible: true, restMismatchCount: 0 });
}
/** Research-only M22 skeleton-signature and override-rebase corpus. */
export function runSkeletonRebaseExperiment(): SkeletonRebaseExperimentReport {
    const parents = new Int16Array([-1, 0, 0, 1, 2]);
    const rest = new Float32Array([0, 0, 0, -1, 1, 0, 1, 1, 0, 0, -1, 0, 0, -1, 0]);
    const renamedCompatible = evaluateSkeletonRebase(parents, rest, parents.slice(), rest.slice()).compatible;
    const changed = rest.slice();
    changed[4] = 1.25;
    const changedResult = evaluateSkeletonRebase(parents, rest, parents.slice(), changed);
    const reorderedParents = new Int16Array([-1, 0, 1, 0, 3]);
    const reorderedRest = new Float32Array([0, 0, 0, 1, 1, 0, 0, -1, 0, -1, 1, 0, 0, -1, 0]);
    const reorderedCompatible = evaluateSkeletonRebase(parents, rest, reorderedParents, reorderedRest).compatible;
    const missingRejected = !evaluateSkeletonRebase(parents, rest, new Int16Array([-1, 0, 0, 1]), new Float32Array(12)).compatible;
    const ambiguousParents = new Int16Array([-1, 0, 0, 1, 2]), ambiguousRest = new Float32Array(15);
    const ambiguousRejected = !evaluateSkeletonRebase(ambiguousParents, ambiguousRest, new Int16Array([-1, 0, 1, 0, 3]), new Float32Array(15)).compatible;
    const acceptedCases = Number(renamedCompatible) + Number(changedResult.compatible) + Number(reorderedCompatible);
    const rejectedCases = Number(missingRejected) + Number(ambiguousRejected);
    return Object.freeze({ renamedCompatible, changedRestDetected: changedResult.compatible && changedResult.restMismatchCount === 1,
        reorderedCompatible, missingRejected, ambiguousRejected, acceptedCases, rejectedCases });
}
if (process.argv[1]?.endsWith("skeleton-rebase-lab.ts"))
    console.log(JSON.stringify(runSkeletonRebaseExperiment(), null, 2));
