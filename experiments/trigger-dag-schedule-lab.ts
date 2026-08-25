import { compileDerivedOrder, type DerivedEdge } from "./derived-dag-corpus-lab.ts";
export interface TriggerDependency extends DerivedEdge {
    readonly delayed: boolean;
}
export function compileInstantTriggerOrder(nodeCount: number, dependencies: readonly TriggerDependency[]): Int32Array {
    for (const dependency of dependencies) {
        if (typeof dependency.delayed !== "boolean")
            throw new TypeError("delayed");
    }
    return compileDerivedOrder(nodeCount, dependencies.filter(dependency => !dependency.delayed));
}
function simulatePresentationRate(framesPerSecond: number, seconds: number): number {
    let accumulator = 0;
    let state = 0x12345678;
    let sequence = 0;
    for (let frame = 0; frame < framesPerSecond * seconds; frame += 1) {
        accumulator += 60;
        while (accumulator >= framesPerSecond) {
            accumulator -= framesPerSecond;
            state = Math.imul(state ^ sequence, 16777619) >>> 0;
            state = (state + ((sequence % 17) - 8)) >>> 0;
            sequence += 1;
        }
    }
    if (sequence !== seconds * 60 || accumulator !== 0)
        throw new Error("schedule duration");
    return state;
}
export interface TriggerDagScheduleResult {
    readonly randomNodes: number;
    readonly randomEdges: number;
    readonly reorderExact: boolean;
    readonly delayedCycleAccepted: boolean;
    readonly instantCyclePath: string;
    readonly hash30: number;
    readonly hash60: number;
    readonly hash144: number;
    readonly presentationIndependent: boolean;
}
export function measureTriggerDagSchedule(randomNodes = 4096): TriggerDagScheduleResult {
    if (!Number.isSafeInteger(randomNodes) || randomNodes < 16 || randomNodes > 100000)
        throw new RangeError("randomNodes");
    const dependencies: TriggerDependency[] = [];
    for (let node = 1; node < randomNodes; node += 1) {
        dependencies.push({ from: (node * 2654435761 >>> 0) % node, to: node, delayed: false });
        if (node % 7 === 0)
            dependencies.push({ from: node, to: node >>> 1, delayed: true });
    }
    const forward = compileInstantTriggerOrder(randomNodes, dependencies);
    const reverse = compileInstantTriggerOrder(randomNodes, [...dependencies].reverse());
    const reorderExact = forward.every((node, index) => node === reverse[index]);
    let delayedCycleAccepted = true;
    try {
        compileInstantTriggerOrder(2, [
            { from: 0, to: 1, delayed: false }, { from: 1, to: 0, delayed: true }
        ]);
    }
    catch {
        delayedCycleAccepted = false;
    }
    let instantCyclePath = "";
    try {
        compileInstantTriggerOrder(3, [
            { from: 0, to: 1, delayed: false }, { from: 1, to: 2, delayed: false },
            { from: 2, to: 0, delayed: false }
        ]);
    }
    catch (error) {
        instantCyclePath = error instanceof Error ? error.message : String(error);
    }
    const hash30 = simulatePresentationRate(30, 10);
    const hash60 = simulatePresentationRate(60, 10);
    const hash144 = simulatePresentationRate(144, 10);
    return Object.freeze({ randomNodes, randomEdges: dependencies.length, reorderExact,
        delayedCycleAccepted, instantCyclePath, hash30, hash60, hash144,
        presentationIndependent: hash30 === hash60 && hash30 === hash144 });
}
