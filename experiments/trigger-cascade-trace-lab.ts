export interface CascadeEffect {
    readonly index: number;
    readonly delta: number;
}
export interface CascadeFork {
    readonly base: Int32Array;
    readonly pageSize: number;
    readonly pageIndices: Int32Array;
    readonly pages: readonly Int32Array[];
    readonly copiedBytes: number;
}
export type CascadeResult = {
    readonly kind: "committed";
    readonly fork: CascadeFork;
    readonly milliseconds: number;
} | {
    readonly kind: "failed";
    readonly failedEffect: number;
};
export interface TraceRecord {
    readonly sequence: number;
    readonly parentSequence: number;
    readonly trigger: number;
}
export interface TraceRingResult {
    readonly records: readonly TraceRecord[];
    readonly lostTrees: number;
    readonly truncatedTrees: number;
}
function nowMilliseconds(): number {
    return typeof performance === "object" ? performance.now() : Date.now();
}
function validateCascade(base: Int32Array, effects: readonly CascadeEffect[], pageSize: number): void {
    if (!Number.isSafeInteger(pageSize) || pageSize < 1 || pageSize > 65536) {
        throw new RangeError("pageSize");
    }
    for (const effect of effects) {
        if (!Number.isSafeInteger(effect.index) || effect.index < 0 || effect.index >= base.length) {
            throw new RangeError("effect.index");
        }
        if (!Number.isSafeInteger(effect.delta))
            throw new RangeError("effect.delta");
    }
}
export function stageCascade(base: Int32Array, effects: readonly CascadeEffect[], failAt = -1, pageSize = 256): CascadeResult {
    validateCascade(base, effects, pageSize);
    if (!Number.isSafeInteger(failAt) || failAt < -1 || failAt >= effects.length) {
        throw new RangeError("failAt");
    }
    const start = nowMilliseconds();
    const staged = new Map<number, Int32Array>();
    for (let effectIndex = 0; effectIndex < effects.length; effectIndex += 1) {
        if (effectIndex === failAt)
            return Object.freeze({ kind: "failed", failedEffect: effectIndex });
        const effect = effects[effectIndex]!;
        const pageIndex = Math.floor(effect.index / pageSize);
        let page = staged.get(pageIndex);
        if (page === undefined) {
            const startIndex = pageIndex * pageSize;
            page = base.slice(startIndex, Math.min(base.length, startIndex + pageSize));
            staged.set(pageIndex, page);
        }
        const localIndex = effect.index - pageIndex * pageSize;
        const next = page[localIndex]! + effect.delta;
        if (next > 2147483647 || next < -2147483648) {
            return Object.freeze({ kind: "failed", failedEffect: effectIndex });
        }
        page[localIndex] = next;
    }
    const pageIndices = Int32Array.from([...staged.keys()].sort((left, right) => left - right));
    const pages = Object.freeze(Array.from(pageIndices, (index) => staged.get(index)!));
    const copiedBytes = pages.reduce((total, page) => total + page.byteLength, 0);
    const fork = Object.freeze({ base, pageSize, pageIndices, pages, copiedBytes });
    return Object.freeze({ kind: "committed", fork, milliseconds: nowMilliseconds() - start });
}
export function readCascadeValue(fork: CascadeFork, index: number): number {
    if (!Number.isSafeInteger(index) || index < 0 || index >= fork.base.length) {
        throw new RangeError("index");
    }
    const pageIndex = Math.floor(index / fork.pageSize);
    let low = 0;
    let high = fork.pageIndices.length - 1;
    while (low <= high) {
        const middle = (low + high) >>> 1;
        const current = fork.pageIndices[middle]!;
        if (current < pageIndex)
            low = middle + 1;
        else if (current > pageIndex)
            high = middle - 1;
        else
            return fork.pages[middle]![index - pageIndex * fork.pageSize]!;
    }
    return fork.base[index]!;
}
export function appendCausalTrees(capacity: number, trees: readonly (readonly TraceRecord[])[]): TraceRingResult {
    if (!Number.isSafeInteger(capacity) || capacity < 1 || capacity > 1000000) {
        throw new RangeError("capacity");
    }
    const retained: TraceRecord[][] = [];
    let retainedCount = 0;
    let lostTrees = 0;
    let truncatedTrees = 0;
    for (const sourceTree of trees) {
        if (sourceTree.length === 0)
            continue;
        const sequences = new Set<number>();
        for (let index = 0; index < sourceTree.length; index += 1) {
            const record = sourceTree[index]!;
            if (!Number.isSafeInteger(record.sequence) || sequences.has(record.sequence)) {
                throw new RangeError("sequence");
            }
            if (index === 0 ? record.parentSequence !== -1 : !sequences.has(record.parentSequence)) {
                throw new Error("invalid causal parent");
            }
            sequences.add(record.sequence);
        }
        let tree = sourceTree.map((record) => Object.freeze({ ...record }));
        if (tree.length > capacity) {
            tree = tree.slice(0, capacity);
            truncatedTrees += 1;
        }
        while (retainedCount + tree.length > capacity && retained.length > 0) {
            retainedCount -= retained.shift()!.length;
            lostTrees += 1;
        }
        retained.push(tree);
        retainedCount += tree.length;
    }
    return Object.freeze({
        records: Object.freeze(retained.flat()),
        lostTrees,
        truncatedTrees
    });
}
export function measureCascadeCommit(effectCount = 10000): object {
    const base = new Int32Array(effectCount);
    const effects = Array.from({ length: effectCount }, (_, index) => ({ index, delta: 1 }));
    const result = stageCascade(base, effects);
    if (result.kind !== "committed")
        throw new Error("unexpected failure");
    return Object.freeze({
        effectCount,
        milliseconds: result.milliseconds,
        copiedBytes: result.fork.copiedBytes,
        sourceBytes: base.byteLength
    });
}
export function measureCascadeFailureInjection(effectCount = 10000): object {
    if (!Number.isSafeInteger(effectCount) || effectCount < 1 || effectCount > 10000) {
        throw new RangeError("effectCount");
    }
    const base = new Int32Array(effectCount);
    const effects = Array.from({ length: effectCount }, (_, index) => ({ index, delta: 1 }));
    const start = nowMilliseconds();
    for (let failAt = 0; failAt < effectCount; failAt += 1) {
        const result = stageCascade(base, effects, failAt);
        if (result.kind !== "failed" || result.failedEffect !== failAt) {
            throw new Error("failure injection mismatch");
        }
    }
    let sourceChecksum = 0;
    for (const value of base)
        sourceChecksum += value;
    return Object.freeze({
        effectCount,
        injectedFailures: effectCount,
        sourceChecksum,
        milliseconds: nowMilliseconds() - start
    });
}
