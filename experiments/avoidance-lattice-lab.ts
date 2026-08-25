export interface AvoidanceMeasurement {
    readonly agentCount: number;
    readonly latticeDirections: number;
    readonly controlDirections: number;
    readonly latticeCollisions: number;
    readonly controlCollisions: number;
    readonly latticeMilliseconds: number;
    readonly controlMilliseconds: number;
    readonly forwardHash: number;
    readonly reverseHash: number;
}
interface AvoidanceRun {
    readonly collisions: number;
    readonly milliseconds: number;
    readonly hash: number;
}
function nowMilliseconds(): number {
    return typeof performance === "object" ? performance.now() : Date.now();
}
function runAvoidance(agentCount: number, directions: number, reverse: boolean): AvoidanceRun {
    const positionX = new Float64Array(agentCount);
    const positionY = new Float64Array(agentCount);
    const desiredX = new Float64Array(agentCount);
    const velocityX = new Float64Array(agentCount);
    const velocityY = new Float64Array(agentCount);
    for (let id = 0; id < agentCount; id += 1) {
        const left = (id & 1) === 0;
        positionX[id] = left ? -1 : 1;
        positionY[id] = Math.floor(id / 2) * 3;
        desiredX[id] = left ? 1 : -1;
    }
    const start = nowMilliseconds();
    for (let step = 0; step < agentCount; step += 1) {
        const id = reverse ? agentCount - 1 - step : step;
        const opponent = id ^ 1;
        const preferredY = (id & 1) === 0 ? 1 : -1;
        let bestScore = Number.POSITIVE_INFINITY;
        let bestX = 0;
        let bestY = 0;
        for (let direction = 0; direction < directions; direction += 1) {
            const angle = direction * Math.PI * 2 / directions;
            const candidateX = Math.cos(angle);
            const candidateY = Math.sin(angle);
            const otherFutureX = positionX[opponent]! + desiredX[opponent]!;
            const otherFutureY = positionY[opponent]!;
            const futureX = positionX[id]! + candidateX;
            const futureY = positionY[id]! + candidateY;
            const separationX = futureX - otherFutureX;
            const separationY = futureY - otherFutureY;
            const separationSquared = separationX * separationX + separationY * separationY;
            const collisionPenalty = separationSquared < 1 ? (1 - separationSquared) * 100 : 0;
            const desiredPenalty = (candidateX - desiredX[id]!) ** 2 + candidateY * candidateY;
            const sidePenalty = Math.abs(candidateY - preferredY) * 0.001;
            const score = collisionPenalty + desiredPenalty + sidePenalty;
            if (score < bestScore) {
                bestScore = score;
                bestX = candidateX;
                bestY = candidateY;
            }
        }
        velocityX[id] = bestX;
        velocityY[id] = bestY;
    }
    const milliseconds = nowMilliseconds() - start;
    let collisions = 0;
    let hash = 2166136261;
    for (let id = 0; id < agentCount; id += 1) {
        const opponent = id ^ 1;
        if (id < opponent) {
            const x = positionX[id]! + velocityX[id]! - positionX[opponent]! - velocityX[opponent]!;
            const y = positionY[id]! + velocityY[id]! - positionY[opponent]! - velocityY[opponent]!;
            if (x * x + y * y < 1)
                collisions += 1;
        }
        const quantizedX = Math.round(velocityX[id]! * 1000000);
        const quantizedY = Math.round(velocityY[id]! * 1000000);
        hash = Math.imul(hash ^ quantizedX, 16777619) >>> 0;
        hash = Math.imul(hash ^ quantizedY, 16777619) >>> 0;
    }
    return Object.freeze({ collisions, milliseconds, hash });
}
export function measureAvoidanceLattice(agentCount = 1000, latticeDirections = 16, controlDirections = 128): AvoidanceMeasurement {
    if (!Number.isSafeInteger(agentCount) || agentCount < 2
        || agentCount > 10000 || (agentCount & 1) !== 0)
        throw new RangeError("agentCount");
    if (!Number.isSafeInteger(latticeDirections) || latticeDirections < 4
        || latticeDirections > 256)
        throw new RangeError("latticeDirections");
    if (!Number.isSafeInteger(controlDirections) || controlDirections < latticeDirections
        || controlDirections > 1024)
        throw new RangeError("controlDirections");
    const forward = runAvoidance(agentCount, latticeDirections, false);
    const reverse = runAvoidance(agentCount, latticeDirections, true);
    const control = runAvoidance(agentCount, controlDirections, false);
    return Object.freeze({
        agentCount, latticeDirections, controlDirections,
        latticeCollisions: forward.collisions,
        controlCollisions: control.collisions,
        latticeMilliseconds: forward.milliseconds,
        controlMilliseconds: control.milliseconds,
        forwardHash: forward.hash,
        reverseHash: reverse.hash
    });
}
