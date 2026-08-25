export interface NestedPrefabIdentityResult {
    readonly templateCount: number;
    readonly entityCount: number;
    readonly tupleBytes: number;
    readonly pathBytes: number;
    readonly tupleMilliseconds: number;
    readonly pathMilliseconds: number;
    readonly matches: boolean;
    readonly checksum: number;
}
/** Research-only M23 nested-prefab provenance representation control. */
export function runNestedPrefabIdentityExperiment(templateCount: number, placementsPerTemplate: number): NestedPrefabIdentityResult {
    if (!Number.isInteger(templateCount) || templateCount < 1 || templateCount > 8 || !Number.isInteger(placementsPerTemplate)
        || placementsPerTemplate < 1 || placementsPerTemplate > 4)
        throw new RangeError("nested-prefab experiment input is invalid");
    const counts = new Uint32Array(templateCount);
    counts[0] = 4;
    for (let template = 1; template < templateCount; template += 1) {
        const next = 4 + counts[template - 1]! * placementsPerTemplate;
        if (next > 100000)
            throw new RangeError("nested-prefab experiment expansion is excessive");
        counts[template] = next;
    }
    const entityCount = counts[templateCount - 1]!, owners = new Uint8Array(entityCount), placements = new Uint32Array(entityCount);
    const locals = new Uint8Array(entityCount), paths: string[] = new Array(entityCount);
    let tupleAt = 0, pathAt = 0;
    const tupleStarted = performance.now(), tupleStack: Array<[
        number,
        number
    ]> = [[templateCount - 1, 1]];
    while (tupleStack.length > 0) {
        const [template, placement] = tupleStack.pop()!;
        for (let local = 0; local < 4; local += 1) {
            owners[tupleAt] = template;
            placements[tupleAt] = placement;
            locals[tupleAt] = local;
            tupleAt += 1;
        }
        if (template > 0)
            for (let child = placementsPerTemplate - 1; child >= 0; child -= 1)
                tupleStack.push([template - 1, Math.imul(placement, 5) + child + 1]);
    }
    const tupleMilliseconds = performance.now() - tupleStarted, pathStarted = performance.now();
    const pathStack: Array<[
        number,
        number
    ]> = [[templateCount - 1, 1]];
    while (pathStack.length > 0) {
        const [template, placement] = pathStack.pop()!;
        for (let local = 0; local < 4; local += 1)
            paths[pathAt++] = `${template}/${placement}/${local}`;
        if (template > 0)
            for (let child = placementsPerTemplate - 1; child >= 0; child -= 1)
                pathStack.push([template - 1, Math.imul(placement, 5) + child + 1]);
    }
    const pathMilliseconds = performance.now() - pathStarted;
    let matches = tupleAt === entityCount && pathAt === entityCount, checksum = 0, pathBytes = 0;
    for (let index = 0; index < entityCount; index += 1) {
        const path = paths[index]!;
        pathBytes += path.length * 2;
        checksum = (checksum + owners[index]! + placements[index]! + locals[index]!) >>> 0;
        const parts = path.split("/");
        if (parts.length !== 3 || Number(parts[0]) !== owners[index] || Number(parts[1]) !== placements[index]
            || Number(parts[2]) !== locals[index])
            matches = false;
    }
    return Object.freeze({ templateCount, entityCount, tupleBytes: owners.byteLength + placements.byteLength + locals.byteLength,
        pathBytes, tupleMilliseconds, pathMilliseconds, matches, checksum });
}
