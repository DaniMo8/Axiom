export interface ContactConstraint {
    readonly bodyA: number;
    readonly bodyB: number;
    readonly id: number;
}
export interface ContactColoringMeasurement {
    readonly bodyCount: number;
    readonly constraintCount: number;
    readonly colorCount: number;
    readonly colorBytes: number;
    readonly forwardHash: number;
    readonly reverseHash: number;
    readonly conflictCount: number;
}
function canonicalConstraints(bodyCount: number, constraints: readonly ContactConstraint[]): ContactConstraint[] {
    const ids = new Set<number>();
    const result = constraints.map((constraint) => {
        if (!Number.isSafeInteger(constraint.bodyA) || !Number.isSafeInteger(constraint.bodyB)
            || constraint.bodyA < 0 || constraint.bodyB < 0
            || constraint.bodyA >= bodyCount || constraint.bodyB >= bodyCount
            || constraint.bodyA === constraint.bodyB)
            throw new RangeError("body");
        if (!Number.isSafeInteger(constraint.id) || constraint.id < 0 || ids.has(constraint.id)) {
            throw new RangeError("id");
        }
        ids.add(constraint.id);
        return Object.freeze({
            bodyA: Math.min(constraint.bodyA, constraint.bodyB),
            bodyB: Math.max(constraint.bodyA, constraint.bodyB),
            id: constraint.id
        });
    });
    result.sort((left, right) => left.bodyA - right.bodyA
        || left.bodyB - right.bodyB || left.id - right.id);
    return result;
}
export function colorContactConstraints(bodyCount: number, constraints: readonly ContactConstraint[]): {
    readonly ordered: readonly ContactConstraint[];
    readonly colors: Uint8Array;
    readonly colorCount: number;
} {
    if (!Number.isSafeInteger(bodyCount) || bodyCount < 1 || bodyCount > 100000) {
        throw new RangeError("bodyCount");
    }
    const ordered = canonicalConstraints(bodyCount, constraints);
    const colors = new Uint8Array(ordered.length);
    const usedMasks = new BigUint64Array(bodyCount);
    let colorCount = 0;
    for (let index = 0; index < ordered.length; index += 1) {
        const constraint = ordered[index]!;
        const used = usedMasks[constraint.bodyA]! | usedMasks[constraint.bodyB]!;
        let color = 0;
        while (color < 64 && (used & (1n << BigInt(color))) !== 0n)
            color += 1;
        if (color >= 64)
            throw new RangeError("color ceiling");
        colors[index] = color;
        const bit = 1n << BigInt(color);
        usedMasks[constraint.bodyA] |= bit;
        usedMasks[constraint.bodyB] |= bit;
        colorCount = Math.max(colorCount, color + 1);
    }
    return Object.freeze({ ordered: Object.freeze(ordered), colors, colorCount });
}
function solveColored(bodyCount: number, ordered: readonly ContactConstraint[], colors: Uint8Array, colorCount: number, reverseWithinColor: boolean): number {
    const velocity = new Float64Array(bodyCount);
    for (let color = 0; color < colorCount; color += 1) {
        if (reverseWithinColor) {
            for (let index = ordered.length - 1; index >= 0; index -= 1) {
                if (colors[index] !== color)
                    continue;
                const constraint = ordered[index]!;
                velocity[constraint.bodyA] += constraint.id + 1;
                velocity[constraint.bodyB] -= constraint.id + 1;
            }
        }
        else {
            for (let index = 0; index < ordered.length; index += 1) {
                if (colors[index] !== color)
                    continue;
                const constraint = ordered[index]!;
                velocity[constraint.bodyA] += constraint.id + 1;
                velocity[constraint.bodyB] -= constraint.id + 1;
            }
        }
    }
    let hash = 2166136261;
    for (const value of velocity)
        hash = Math.imul(hash ^ Math.round(value), 16777619) >>> 0;
    return hash;
}
export function measureContactColoring(bodyCount = 2000): ContactColoringMeasurement {
    if (!Number.isSafeInteger(bodyCount) || bodyCount < 2 || bodyCount > 100000) {
        throw new RangeError("bodyCount");
    }
    const constraints: ContactConstraint[] = [];
    for (let body = 0; body + 1 < bodyCount; body += 1) {
        constraints.push({ bodyA: body, bodyB: body + 1, id: constraints.length });
    }
    for (let body = 0; body + 17 < bodyCount; body += 17) {
        constraints.push({ bodyA: body, bodyB: body + 17, id: constraints.length });
    }
    const forward = colorContactConstraints(bodyCount, constraints);
    const reverse = colorContactConstraints(bodyCount, constraints.slice().reverse());
    let conflictCount = 0;
    for (let color = 0; color < forward.colorCount; color += 1) {
        const used = new Uint8Array(bodyCount);
        for (let index = 0; index < forward.ordered.length; index += 1) {
            if (forward.colors[index] !== color)
                continue;
            const constraint = forward.ordered[index]!;
            if (used[constraint.bodyA] !== 0 || used[constraint.bodyB] !== 0)
                conflictCount += 1;
            used[constraint.bodyA] = 1;
            used[constraint.bodyB] = 1;
        }
    }
    return Object.freeze({
        bodyCount,
        constraintCount: forward.ordered.length,
        colorCount: forward.colorCount,
        colorBytes: forward.colors.byteLength,
        forwardHash: solveColored(bodyCount, forward.ordered, forward.colors, forward.colorCount, false),
        reverseHash: solveColored(bodyCount, reverse.ordered, reverse.colors, reverse.colorCount, true),
        conflictCount
    });
}
