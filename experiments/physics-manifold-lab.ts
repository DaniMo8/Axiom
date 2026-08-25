export interface ContactCandidate {
    readonly feature: number;
    readonly x: number;
    readonly y: number;
    readonly z: number;
    readonly separation: number;
}
export interface PersistentManifold {
    readonly features: Uint32Array;
    readonly positions: Float64Array;
    readonly separations: Float64Array;
    readonly normalImpulses: Float64Array;
    readonly tangentImpulses: Float64Array;
    readonly materialGeneration: number;
    readonly shapeGeneration: number;
    readonly bytes: number;
}
function validateGeneration(value: number, label: string): void {
    if (!Number.isSafeInteger(value) || value < 1 || value > 4294967295)
        throw new RangeError(label);
}
function validateCandidate(candidate: ContactCandidate): void {
    if (!Number.isSafeInteger(candidate.feature) || candidate.feature < 0 || candidate.feature > 4294967295
        || ![candidate.x, candidate.y, candidate.z, candidate.separation].every(Number.isFinite)) {
        throw new RangeError("contact candidate");
    }
}
function selectFour(candidates: readonly ContactCandidate[]): readonly ContactCandidate[] {
    if (candidates.length <= 4)
        return [...candidates].sort((left, right) => left.feature - right.feature);
    const remaining = [...candidates].sort((left, right) => left.separation - right.separation || left.feature - right.feature);
    const selected: ContactCandidate[] = [remaining.shift()!];
    while (selected.length < 4 && remaining.length > 0) {
        let bestIndex = 0, bestDistance = Number.NEGATIVE_INFINITY;
        for (let index = 0; index < remaining.length; index += 1) {
            const candidate = remaining[index]!;
            let minimumDistance = Number.POSITIVE_INFINITY;
            for (const existing of selected) {
                const dx = candidate.x - existing.x, dy = candidate.y - existing.y, dz = candidate.z - existing.z;
                minimumDistance = Math.min(minimumDistance, dx * dx + dy * dy + dz * dz);
            }
            if (minimumDistance > bestDistance
                || (minimumDistance === bestDistance && candidate.feature < remaining[bestIndex]!.feature)) {
                bestDistance = minimumDistance;
                bestIndex = index;
            }
        }
        selected.push(remaining.splice(bestIndex, 1)[0]!);
    }
    return selected.sort((left, right) => left.feature - right.feature);
}
export function buildPersistentManifold(candidates:
readonly ContactCandidate[], previous: PersistentManifold | null, materialGeneration: number, shapeGeneration: number): PersistentManifold {
    validateGeneration(materialGeneration, "materialGeneration");
    validateGeneration(shapeGeneration, "shapeGeneration");
    if (candidates.length > 65536)
        throw new RangeError("candidate count");
    const seen = new Set<number>();
    for (const candidate of candidates) {
        validateCandidate(candidate);
        if (seen.has(candidate.feature))
            throw new Error("duplicate contact feature");
        seen.add(candidate.feature);
    }
    const selected = selectFour(candidates);
    const features = new Uint32Array(selected.length);
    const positions = new Float64Array(selected.length * 3);
    const separations = new Float64Array(selected.length);
    const normalImpulses = new Float64Array(selected.length);
    const tangentImpulses = new Float64Array(selected.length * 2);
    const canWarmStart = previous !== null && previous.materialGeneration === materialGeneration
        && previous.shapeGeneration === shapeGeneration;
    for (let index = 0; index < selected.length; index += 1) {
        const candidate = selected[index]!;
        features[index] = candidate.feature;
        positions.set([candidate.x, candidate.y, candidate.z], index * 3);
        separations[index] = candidate.separation;
        if (canWarmStart) {
            const oldIndex = previous.features.indexOf(candidate.feature);
            if (oldIndex >= 0) {
                normalImpulses[index] = previous.normalImpulses[oldIndex]!;
                tangentImpulses[index * 2] = previous.tangentImpulses[oldIndex * 2]!;
                tangentImpulses[index * 2 + 1] = previous.tangentImpulses[oldIndex * 2 + 1]!;
            }
        }
    }
    const bytes = features.byteLength + positions.byteLength + separations.byteLength
        + normalImpulses.byteLength + tangentImpulses.byteLength;
    return Object.freeze({ features, positions, separations, normalImpulses, tangentImpulses,
        materialGeneration, shapeGeneration, bytes });
}
export interface ManifoldMeasurement {
    readonly candidateCount: number;
    readonly retainedCount: number;
    readonly reorderExact: boolean;
    readonly deepestRetained: boolean;
    readonly warmStartMatches: number;
    readonly materialInvalidated: boolean;
    readonly shapeInvalidated: boolean;
    readonly teleportCleared: boolean;
    readonly bytes: number;
}
export function measurePersistentManifold(): ManifoldMeasurement {
    const candidates = Array.from({ length: 16 }, (_, feature) => ({ feature,
        x: feature % 4, y: Math.floor(feature / 4), z: (feature % 3) * 0.1,
        separation: feature === 7 ? -0.5 : -0.01 * feature }));
    const first = buildPersistentManifold(candidates, null, 1, 1);
    first.normalImpulses.fill(2);
    first.tangentImpulses.fill(0.5);
    const reordered = buildPersistentManifold([...candidates].reverse(), first, 1, 1);
    const materialChanged = buildPersistentManifold(candidates, first, 2, 1);
    const shapeChanged = buildPersistentManifold(candidates, first, 1, 2);
    const teleported = buildPersistentManifold([], first, 1, 2);
    return Object.freeze({ candidateCount: candidates.length, retainedCount: first.features.length,
        reorderExact: first.features.every((feature, index) => feature === reordered.features[index]),
        deepestRetained: first.features.includes(7),
        warmStartMatches: reordered.normalImpulses.reduce((count, impulse) => count + Number(impulse === 2), 0),
        materialInvalidated: materialChanged.normalImpulses.every(impulse => impulse === 0),
        shapeInvalidated: shapeChanged.normalImpulses.every(impulse => impulse === 0),
        teleportCleared: teleported.features.length === 0,
        bytes: first.bytes });
}
