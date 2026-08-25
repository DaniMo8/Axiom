export type CrowdScenario = "opposing" | "crossing" | "bottleneck" | "stopped";
interface CrowdRun {
    readonly hash: number;
    readonly collisions: number;
    readonly checks: number;
    readonly milliseconds: number;
}
function nowMilliseconds(): number { return typeof performance === "object" ? performance.now() : Date.now(); }
function makeCrowd(agentCount: number, scenario: CrowdScenario): {
    x: Float64Array;
    y: Float64Array;
    desiredX: Float64Array;
    desiredY: Float64Array;
} {
    const x = new Float64Array(agentCount), y = new Float64Array(agentCount);
    const desiredX = new Float64Array(agentCount), desiredY = new Float64Array(agentCount);
    for (let id = 0; id < agentCount; id += 1) {
        const column = id % 40, row = Math.floor(id / 40);
        x[id] = column * 1.5;
        y[id] = row * 1.5;
        if (scenario === "opposing")
            desiredX[id] = (row & 1) === 0 ? 1 : -1;
        else if (scenario === "crossing") {
            if ((id & 1) === 0)
                desiredX[id] = 1;
            else
                desiredY[id] = 1;
        }
        else if (scenario === "bottleneck") {
            desiredX[id] = column < 20 ? 1 : -1;
            desiredY[id] = (12 - row) * 0.02;
        }
        else if (id % 11 !== 0)
            desiredX[id] = 1;
    }
    return { x, y, desiredX, desiredY };
}
function buildSpatialNeighbors(x: Float64Array, y: Float64Array, radius: number): number[][] {
    const cells = new Map<string, number[]>();
    for (let id = 0; id < x.length; id += 1) {
        const key = `${Math.floor(x[id]! / radius)}:${Math.floor(y[id]! / radius)}`;
        const list = cells.get(key) ?? [];
        list.push(id);
        cells.set(key, list);
    }
    const neighbors: number[][] = Array.from({ length: x.length }, () => []);
    const radiusSquared = radius * radius;
    for (let id = 0; id < x.length; id += 1) {
        const cellX = Math.floor(x[id]! / radius), cellY = Math.floor(y[id]! / radius);
        for (let dy = -1; dy <= 1; dy += 1)
            for (let dx = -1; dx <= 1; dx += 1) {
                for (const other of cells.get(`${cellX + dx}:${cellY + dy}`) ?? []) {
                    if (other === id)
                        continue;
                    const separationX = x[id]! - x[other]!, separationY = y[id]! - y[other]!;
                    if (separationX * separationX + separationY * separationY <= radiusSquared)
                        neighbors[id]!.push(other);
                }
            }
        neighbors[id]!.sort((left, right) => left - right);
    }
    return neighbors;
}
function runCrowd(agentCount: number, scenario: CrowdScenario, spatial: boolean, reverse: boolean): CrowdRun {
    const crowd = makeCrowd(agentCount, scenario);
    const spatialNeighbors = spatial ? buildSpatialNeighbors(crowd.x, crowd.y, 3) : null;
    const velocityX = new Float64Array(agentCount), velocityY = new Float64Array(agentCount);
    let checks = 0;
    const started = nowMilliseconds();
    for (let step = 0; step < agentCount; step += 1) {
        const id = reverse ? agentCount - 1 - step : step;
        const neighbors = spatialNeighbors?.[id] ?? Array.from({ length: agentCount }, (_, other) => other).filter(other => other !== id);
        let bestScore = Number.POSITIVE_INFINITY, bestX = 0, bestY = 0;
        for (let direction = 0; direction < 16; direction += 1) {
            const angle = direction * Math.PI * 2 / 16;
            const candidateX = Math.cos(angle), candidateY = Math.sin(angle);
            let penalty = (candidateX - crowd.desiredX[id]!) ** 2 + (candidateY - crowd.desiredY[id]!) ** 2;
            for (const other of neighbors) {
                checks += 1;
                const dx = crowd.x[id]! + candidateX - crowd.x[other]! - crowd.desiredX[other]!;
                const dy = crowd.y[id]! + candidateY - crowd.y[other]! - crowd.desiredY[other]!;
                const distanceSquared = dx * dx + dy * dy;
                if (distanceSquared < 1)
                    penalty += (1 - distanceSquared) * 100;
            }
            penalty += ((id & 1) === 0 ? candidateY : -candidateY) * -0.0001;
            if (penalty < bestScore) {
                bestScore = penalty;
                bestX = candidateX;
                bestY = candidateY;
            }
        }
        velocityX[id] = bestX;
        velocityY[id] = bestY;
    }
    const milliseconds = nowMilliseconds() - started;
    let collisions = 0, hash = 2166136261;
    for (let left = 0; left < agentCount; left += 1) {
        for (let right = left + 1; right < agentCount; right += 1) {
            const dx = crowd.x[left]! + velocityX[left]! - crowd.x[right]! - velocityX[right]!;
            const dy = crowd.y[left]! + velocityY[left]! - crowd.y[right]! - velocityY[right]!;
            if (dx * dx + dy * dy < 1)
                collisions += 1;
        }
        hash = Math.imul(hash ^ Math.round(velocityX[left]! * 1e6), 16777619) >>> 0;
        hash = Math.imul(hash ^ Math.round(velocityY[left]! * 1e6), 16777619) >>> 0;
    }
    return Object.freeze({ hash, collisions, checks, milliseconds });
}
export interface SpatialAvoidanceMeasurement {
    readonly agentCount: number;
    readonly scenarioExact: boolean;
    readonly reorderExact: boolean;
    readonly spatialChecks: number;
    readonly bruteChecks: number;
    readonly checkReduction: number;
    readonly spatialMilliseconds: number;
    readonly bruteMilliseconds: number;
    readonly collisionRatio: number;
    readonly adopted: boolean;
}
export function measureSpatialAvoidance(agentCount = 1000): SpatialAvoidanceMeasurement {
    if (!Number.isSafeInteger(agentCount) || agentCount < 40 || agentCount > 2000)
        throw new RangeError("agentCount");
    const scenarios: CrowdScenario[] = ["opposing", "crossing", "bottleneck", "stopped"];
    let scenarioExact = true, reorderExact = true, spatialChecks = 0, bruteChecks = 0;
    let spatialMilliseconds = 0, bruteMilliseconds = 0, spatialCollisions = 0, bruteCollisions = 0;
    for (const scenario of scenarios) {
        const spatial = runCrowd(agentCount, scenario, true, false);
        const reversed = runCrowd(agentCount, scenario, true, true);
        const brute = runCrowd(agentCount, scenario, false, false);
        scenarioExact &&= spatial.hash === brute.hash;
        reorderExact &&= spatial.hash === reversed.hash;
        spatialChecks += spatial.checks;
        bruteChecks += brute.checks;
        spatialMilliseconds += spatial.milliseconds;
        bruteMilliseconds += brute.milliseconds;
        spatialCollisions += spatial.collisions;
        bruteCollisions += brute.collisions;
    }
    const collisionRatio = bruteCollisions === 0 ? (spatialCollisions === 0 ? 1 : Number.POSITIVE_INFINITY)
        : spatialCollisions / bruteCollisions;
    const checkReduction = 1 - spatialChecks / bruteChecks;
    return Object.freeze({ agentCount, scenarioExact, reorderExact, spatialChecks, bruteChecks,
        checkReduction, spatialMilliseconds, bruteMilliseconds, collisionRatio,
        adopted: scenarioExact && reorderExact && collisionRatio <= 1.25 && spatialMilliseconds <= 2 });
}
