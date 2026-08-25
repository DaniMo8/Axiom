import type { TerrainEdit } from "./terrain-world.ts";
export type TerrainBrushMode = "sculpt" | "flatten" | "smooth";
export interface TerrainBrushRequest {
    readonly mode: TerrainBrushMode;
    readonly centerX: number;
    readonly centerZ: number;
    readonly radius: number;
    readonly strength: number;
    readonly targetMillimetres: number;
}
export type TerrainHeightSampler = (globalX: number, globalZ: number) => number;
/** AX-TER-021 */
export function composeTerrainBrushEdits(request: TerrainBrushRequest, sample: TerrainHeightSampler): readonly TerrainEdit[] {
    if (!Object.isFrozen(request) || !["sculpt", "flatten", "smooth"].includes(request.mode)
        || !Number.isInteger(request.centerX) || !Number.isInteger(request.centerZ) || !Number.isInteger(request.radius)
        || request.radius < 1 || request.radius > 128 || !Number.isFinite(request.strength) || request.strength < -1000000
        || request.strength > 1000000 || !Number.isInteger(request.targetMillimetres) || Math.abs(request.targetMillimetres) > 10000000
        || typeof sample !== "function")
        throw new RangeError("terrain brush request is invalid");
    const edits: TerrainEdit[] = [], radiusSquared = request.radius * request.radius;
    for (let z = -request.radius; z <= request.radius; z += 1)
        for (let x = -request.radius; x <= request.radius; x += 1) {
            const distanceSquared = x * x + z * z;
            if (distanceSquared > radiusSquared)
                continue;
            const globalX = request.centerX + x, globalZ = request.centerZ + z, height = sample(globalX, globalZ);
            if (!Number.isFinite(height))
                throw new RangeError("terrain brush sampler returned invalid height");
            const t = 1 - Math.sqrt(distanceSquared) / request.radius, falloff = t * t * (3 - 2 * t);
            let delta: number;
            if (request.mode === "sculpt")
                delta = request.strength * falloff;
            else if (request.mode === "flatten")
                delta = (request.targetMillimetres - height) * Math.min(1, Math.abs(request.strength)) * falloff;
            else {
                const average = (sample(globalX - 1, globalZ) + sample(globalX + 1, globalZ) + sample(globalX, globalZ - 1)
                    + sample(globalX, globalZ + 1)) * .25;
                delta = (average - height) * Math.min(1, Math.abs(request.strength)) * falloff;
            }
            const rounded = Math.round(delta);
            if (rounded !== 0)
                edits.push(Object.freeze({ globalX, globalZ, deltaMillimetres: rounded }));
        }
    return Object.freeze(edits);
}
