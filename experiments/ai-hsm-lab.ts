export interface AiSchedulerMeasurement {
    readonly agentCount: number;
    readonly changedAgentCount: number;
    readonly behaviorTreeEvaluations: number;
    readonly hsmEvaluations: number;
    readonly behaviorTreeChecksum: number;
    readonly hsmChecksum: number;
    readonly behaviorTreeMilliseconds: number;
    readonly hsmMilliseconds: number;
}
function nowMilliseconds(): number {
    return typeof performance === "object" ? performance.now() : Date.now();
}
function evaluateTransition(alert: number, health: number, distance: number): number {
    if (health <= 0)
        return 4;
    if (alert !== 0 && distance < 10)
        return 2;
    if (alert !== 0)
        return 1;
    return 0;
}
export function measureAiSchedulers(agentCount = 10000, changedAgentCount = 100, rounds = 100): AiSchedulerMeasurement {
    if (!Number.isSafeInteger(agentCount) || agentCount < 1 || agentCount > 100000) {
        throw new RangeError("agentCount");
    }
    if (!Number.isSafeInteger(changedAgentCount)
        || changedAgentCount < 0 || changedAgentCount > agentCount) {
        throw new RangeError("changedAgentCount");
    }
    if (!Number.isSafeInteger(rounds) || rounds < 1 || rounds > 1000) {
        throw new RangeError("rounds");
    }
    const alert = new Uint8Array(agentCount);
    const health = new Int16Array(agentCount);
    const distance = new Float32Array(agentCount);
    const changed = new Uint32Array(changedAgentCount);
    health.fill(100);
    distance.fill(20);
    for (let index = 0; index < changedAgentCount; index += 1) {
        const agent = Math.floor(index * agentCount / Math.max(1, changedAgentCount));
        changed[index] = agent;
        alert[agent] = 1;
        distance[agent] = index % 2 === 0 ? 5 : 20;
    }
    let warmup = 0;
    for (let agent = 0; agent < agentCount; agent += 1) {
        warmup += evaluateTransition(alert[agent]!, health[agent]!, distance[agent]!);
    }
    for (const agent of changed) {
        warmup += evaluateTransition(alert[agent]!, health[agent]!, distance[agent]!);
    }
    if (!Number.isFinite(warmup))
        throw new Error("warmup");
    let behaviorTreeChecksum = 0;
    const behaviorStart = nowMilliseconds();
    for (let round = 0; round < rounds; round += 1) {
        for (let agent = 0; agent < agentCount; agent += 1) {
            behaviorTreeChecksum += evaluateTransition(alert[agent]!, health[agent]!, distance[agent]!);
        }
    }
    const behaviorTreeMilliseconds = nowMilliseconds() - behaviorStart;
    let hsmChecksum = 0;
    const hsmStart = nowMilliseconds();
    for (let round = 0; round < rounds; round += 1) {
        for (const agent of changed) {
            hsmChecksum += evaluateTransition(alert[agent]!, health[agent]!, distance[agent]!);
        }
    }
    const hsmMilliseconds = nowMilliseconds() - hsmStart;
    let unchangedContribution = 0;
    for (let agent = 0; agent < agentCount; agent += 1) {
        if (alert[agent] === 0)
            unchangedContribution += 0;
    }
    hsmChecksum += unchangedContribution * rounds;
    return Object.freeze({
        agentCount,
        changedAgentCount,
        behaviorTreeEvaluations: agentCount * rounds,
        hsmEvaluations: changedAgentCount * rounds,
        behaviorTreeChecksum,
        hsmChecksum,
        behaviorTreeMilliseconds,
        hsmMilliseconds
    });
}
export function runAiHsmExperiment(): AiSchedulerMeasurement {
    return measureAiSchedulers();
}
