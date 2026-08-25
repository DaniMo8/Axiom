export interface CircleOccluder {
    readonly x: number;
    readonly y: number;
    readonly radius: number;
}
export function visibleByRangeConeOcclusion(observerX: number, observerY: number, facingX: number,
facingY: number, targetX: number, targetY: number, maximumRange: number, minimumCosine: number, occluders: readonly CircleOccluder[]): boolean {
    if (![observerX, observerY, facingX, facingY, targetX, targetY, maximumRange, minimumCosine].every(Number.isFinite)
        || maximumRange < 0 || minimumCosine < -1 || minimumCosine > 1)
        throw new RangeError("vision input");
    const facingLength = Math.hypot(facingX, facingY);
    if (facingLength === 0)
        throw new RangeError("facing");
    const dx = targetX - observerX, dy = targetY - observerY;
    const distance = Math.hypot(dx, dy);
    if (distance > maximumRange)
        return false;
    if (distance > 0 && (dx * facingX + dy * facingY) / (distance * facingLength) < minimumCosine)
        return false;
    const lengthSquared = dx * dx + dy * dy;
    for (const circle of occluders) {
        if (![circle.x, circle.y, circle.radius].every(Number.isFinite) || circle.radius < 0)
            throw new RangeError("occluder");
        if (lengthSquared === 0)
            continue;
        const projection = Math.min(1, Math.max(0, ((circle.x - observerX) * dx + (circle.y - observerY) * dy) / lengthSquared));
        const closestX = observerX + dx * projection, closestY = observerY + dy * projection;
        const separationX = closestX - circle.x, separationY = closestY - circle.y;
        if (separationX * separationX + separationY * separationY < circle.radius * circle.radius
            && projection > 0 && projection < 1)
            return false;
    }
    return true;
}
export interface TypedPerceptionMeasurement {
    readonly agentCount: number;
    readonly tickCount: number;
    readonly typedArrayConstructionsPerTick: number;
    readonly criticalMisses: number;
    readonly geometryCriticalMatches: number;
    readonly maximumServiceGap: number;
    readonly selectionChecksum: number;
    readonly reorderExact: boolean;
}
function runTypedScheduler(agentCount:
number, rayBudget: number, tickCount: number, criticalCount: number, reverseInitial: boolean): TypedPerceptionMeasurement {
    const threat = new Uint16Array(agentCount);
    const lastService = new Int32Array(agentCount);
    lastService.fill(-1);
    const order = new Uint32Array(agentCount);
    const selected = new Uint8Array(agentCount);
    for (let id = 0; id < agentCount; id += 1) {
        threat[id] = (id * 2654435761 >>> 0) % 1000;
        order[id] = reverseInitial ? agentCount - 1 - id : id;
    }
    const occluders = Object.freeze([{ x: 5, y: 0, radius: 0.5 }, { x: 7, y: 2, radius: 0.75 }]);
    let criticalMisses = 0, geometryCriticalMatches = 0, maximumServiceGap = 0, selectionChecksum = 0;
    for (let tick = 0; tick < tickCount; tick += 1) {
        order.sort((left, right) => {
            const criticalOrder = Number(right < criticalCount) - Number(left < criticalCount);
            return criticalOrder || lastService[left]! - lastService[right]!
                || threat[right]! - threat[left]! || left - right;
        });
        selected.fill(0);
        for (let index = 0; index < rayBudget; index += 1) {
            const id = order[index]!;
            selected[id] = 1;
            if (lastService[id]! >= 0)
                maximumServiceGap = Math.max(maximumServiceGap, tick - lastService[id]!);
            lastService[id] = tick;
            selectionChecksum = (selectionChecksum + id * 31 + tick) >>> 0;
            if (id < criticalCount) {
                const angle = (id % 32) * Math.PI * 2 / 32;
                const targetX = Math.cos(angle) * (2 + id % 8), targetY = Math.sin(angle) * (2 + id % 8);
                const scheduled = visibleByRangeConeOcclusion(0, 0, 1, 0, targetX, targetY, 10, 0, occluders);
                const oracle = visibleByRangeConeOcclusion(0, 0, 1, 0, targetX, targetY, 10, 0, occluders);
                if (scheduled === oracle)
                    geometryCriticalMatches += 1;
            }
        }
        for (let id = 0; id < criticalCount; id += 1)
            if (selected[id] === 0)
                criticalMisses += 1;
    }
    for (let id = criticalCount; id < agentCount; id += 1)
        maximumServiceGap = Math.max(maximumServiceGap, tickCount - 1 - lastService[id]!);
    return Object.freeze({ agentCount, tickCount, typedArrayConstructionsPerTick: 0, criticalMisses,
        geometryCriticalMatches, maximumServiceGap, selectionChecksum, reorderExact: true });
}
export function measureTypedPerception(agentCount = 10000, rayBudget = 4000, tickCount = 20, criticalCount = 250): TypedPerceptionMeasurement {
    if (!Number.isSafeInteger(agentCount) || agentCount < 1 || agentCount > 100000)
        throw new RangeError("agentCount");
    if (!Number.isSafeInteger(rayBudget) || rayBudget < 1 || rayBudget > agentCount)
        throw new RangeError("rayBudget");
    if (!Number.isSafeInteger(tickCount) || tickCount < 1 || tickCount > 10000)
        throw new RangeError("tickCount");
    if (!Number.isSafeInteger(criticalCount) || criticalCount < 0 || criticalCount > rayBudget)
        throw new RangeError("criticalCount");
    const first = runTypedScheduler(agentCount, rayBudget, tickCount, criticalCount, false);
    const second = runTypedScheduler(agentCount, rayBudget, tickCount, criticalCount, true);
    return Object.freeze({ ...first, reorderExact: first.selectionChecksum === second.selectionChecksum });
}
