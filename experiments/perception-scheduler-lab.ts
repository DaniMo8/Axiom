export interface PerceptionSchedulerMeasurement {
    readonly agentCount: number;
    readonly rayBudget: number;
    readonly tickCount: number;
    readonly baselineRays: number;
    readonly scheduledRays: number;
    readonly reductionFraction: number;
    readonly criticalMisses: number;
    readonly maximumServiceGap: number;
    readonly selectionChecksum: number;
}
interface Candidate {
    readonly id: number;
    readonly critical: boolean;
    readonly threat: number;
}
function compareCandidate(left: Candidate, right: Candidate, lastService: Int32Array): number {
    if (left.critical !== right.critical)
        return left.critical ? -1 : 1;
    const leftStaleness = -lastService[left.id]!;
    const rightStaleness = -lastService[right.id]!;
    return rightStaleness - leftStaleness || right.threat - left.threat || left.id - right.id;
}
export function measurePerceptionScheduler(agentCount = 10000, rayBudget = 4000, tickCount = 20, criticalCount = 250): PerceptionSchedulerMeasurement {
    if (!Number.isSafeInteger(agentCount) || agentCount < 1 || agentCount > 100000) {
        throw new RangeError("agentCount");
    }
    if (!Number.isSafeInteger(rayBudget) || rayBudget < 1 || rayBudget > agentCount) {
        throw new RangeError("rayBudget");
    }
    if (!Number.isSafeInteger(tickCount) || tickCount < 1 || tickCount > 10000) {
        throw new RangeError("tickCount");
    }
    if (!Number.isSafeInteger(criticalCount) || criticalCount < 0 || criticalCount > rayBudget) {
        throw new RangeError("criticalCount");
    }
    const candidates: Candidate[] = Array.from({ length: agentCount }, (_, id) => ({
        id,
        critical: id < criticalCount,
        threat: (id * 2654435761 >>> 0) % 1000
    }));
    const lastService = new Int32Array(agentCount);
    lastService.fill(-1);
    let criticalMisses = 0;
    let maximumServiceGap = 0;
    let selectionChecksum = 0;
    for (let tick = 0; tick < tickCount; tick += 1) {
        candidates.sort((left, right) => compareCandidate(left, right, lastService));
        const selected = new Uint8Array(agentCount);
        for (let index = 0; index < rayBudget; index += 1) {
            const id = candidates[index]!.id;
            selected[id] = 1;
            if (lastService[id]! >= 0)
                maximumServiceGap = Math.max(maximumServiceGap, tick - lastService[id]!);
            lastService[id] = tick;
            selectionChecksum = (selectionChecksum + id * 31 + tick) >>> 0;
        }
        for (let id = 0; id < criticalCount; id += 1)
            if (selected[id] === 0)
                criticalMisses += 1;
    }
    for (let id = criticalCount; id < agentCount; id += 1) {
        maximumServiceGap = Math.max(maximumServiceGap, tickCount - 1 - lastService[id]!);
    }
    const baselineRays = agentCount * tickCount;
    const scheduledRays = rayBudget * tickCount;
    return Object.freeze({
        agentCount, rayBudget, tickCount, baselineRays, scheduledRays,
        reductionFraction: 1 - scheduledRays / baselineRays,
        criticalMisses, maximumServiceGap, selectionChecksum
    });
}
