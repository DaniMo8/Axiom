export type RenderQualityTier = "performance" | "balanced" | "cinematic";
export interface RenderPipelineProfile {
    readonly tier: RenderQualityTier;
    readonly textureSize: number;
    readonly lodDistances: readonly number[];
    readonly hlodDistance: number;
    readonly occlusion: boolean;
    readonly reflections: "off" | "screen" | "probe";
    readonly probeCount: number;
    readonly bloom: number;
    readonly toneMapping: "linear" | "aces";
    readonly frameBudgetMs: number;
    readonly memoryBudgetMb: number;
    readonly materialCount: number;
    readonly proceduralTextureCount: number;
}
export interface RenderFrameDemand {
    readonly frameMs: number;
    readonly memoryMb: number;
    readonly visibleObjects: number;
    readonly occludedObjects: number;
    readonly cameraDistances: readonly number[];
}
export interface RenderFramePlan {
    readonly tier: RenderQualityTier;
    readonly lodLevels: readonly number[];
    readonly hlodCount: number;
    readonly culledCount: number;
    readonly reflectionMode: RenderPipelineProfile["reflections"];
    readonly probeCount: number;
    readonly postProcessPasses: readonly string[];
    readonly texturePixels: number;
    readonly frameOverBudget: boolean;
    readonly memoryOverBudget: boolean;
    readonly qualityScale: number;
    readonly receiptHash: number;
}
const tiers = ["performance", "balanced", "cinematic"], reflectionModes = ["off", "screen", "probe"], tones = ["linear", "aces"];
function finite(value: number, minimum: number, maximum: number): boolean { return Number.isFinite(value) && value >= minimum && value <= maximum; }
/** AX-REN-012 */
export function compileRenderPipelineProfile(value: RenderPipelineProfile): RenderPipelineProfile {
    if (!Object.isFrozen(value)
        || !tiers.includes(value.tier) || !Number.isSafeInteger(value.textureSize) || value.textureSize < 64 || value.textureSize > 8192
        || !Object.isFrozen(value.lodDistances) || value.lodDistances.length < 1 || value.lodDistances.length > 8
        || !finite(value.hlodDistance, 1, 100000) || typeof value.occlusion !== "boolean" || !reflectionModes.includes(value.reflections)
        || !Number.isSafeInteger(value.probeCount) || value.probeCount < 0 || value.probeCount > 256 || !finite(value.bloom, 0, 10)
        || !tones.includes(value.toneMapping) || !finite(value.frameBudgetMs, 1, 1000) || !finite(value.memoryBudgetMb, 1, 1048576)
        || !Number.isSafeInteger(value.materialCount) || value.materialCount < 0 || value.materialCount > 65536
        || !Number.isSafeInteger(value.proceduralTextureCount) || value.proceduralTextureCount < 0 || value.proceduralTextureCount > 65536)
        throw new RangeError("render pipeline profile is invalid");
    let prior = 0;
    for (const distance of value.lodDistances) {
        if (!finite(distance, Number.MIN_VALUE, 100000) || distance <= prior)
            throw new RangeError("render LOD distances are invalid");
        prior = distance;
    }
    if (value.hlodDistance <= prior)
        throw new RangeError("render HLOD distance must exceed LOD distances");
    return Object.freeze({ ...value, lodDistances: Object.freeze([...value.lodDistances]) });
}
/** AX-REN-013 */
export function planRenderPipelineFrame(profile: RenderPipelineProfile, demand: RenderFrameDemand): RenderFramePlan {
    const authority = compileRenderPipelineProfile(profile);
    if (!Object.isFrozen(demand) || !Object.isFrozen(demand.cameraDistances)
        || !finite(demand.frameMs, 0, 10000) || !finite(demand.memoryMb, 0, 1048576) || !Number.isSafeInteger(demand.visibleObjects)
        || demand.visibleObjects < 0 || demand.visibleObjects > 1000000 || !Number.isSafeInteger(demand.occludedObjects)
        || demand.occludedObjects < 0 || demand.occludedObjects > demand.visibleObjects || demand.cameraDistances.length !== demand.visibleObjects
        || demand.cameraDistances.some(distance => !finite(distance, 0, 100000)))
        throw new RangeError("render frame demand is invalid");
    const lodLevels = demand.cameraDistances.map(distance => authority.lodDistances.findIndex(limit => distance < limit))
        .map(level => level < 0 ? authority.lodDistances.length : level), hlodCount = demand.cameraDistances
        .filter(value => value >= authority.hlodDistance).length, frameOverBudget = demand.frameMs > authority.frameBudgetMs, memoryOverBudget = demand
        .memoryMb > authority.memoryBudgetMb, qualityScale = frameOverBudget || memoryOverBudget ? authority.tier === "cinematic" ? .75 : authority
        .tier === "balanced" ? .85 : .9 : 1, postProcessPasses = Object.freeze([authority.toneMapping, ...(authority.bloom > 0 ? ["bloom"] : [])]);
    let receiptHash = 2166136261;
    for (const value of lodLevels)
        receiptHash = Math.imul(receiptHash ^ value, 16777619) >>> 0;
    return Object.freeze({ tier: authority.tier, lodLevels: Object.freeze(lodLevels), hlodCount,
        culledCount: authority.occlusion ? demand.occludedObjects : 0, reflectionMode: authority.reflections,
        probeCount: authority.reflections === "probe" ? authority.probeCount : 0, postProcessPasses,
        texturePixels: authority.textureSize ** 2 * authority.proceduralTextureCount, frameOverBudget, memoryOverBudget,
        qualityScale, receiptHash });
}
/** AX-REN-014 */
export function generateRendererTexture(profile: RenderPipelineProfile, seed: number): Uint8Array {
    const authority = compileRenderPipelineProfile(profile);
    if (!Number.isSafeInteger(seed) || seed < 0 || seed > 0xffffffff)
        throw new RangeError("renderer texture seed is invalid");
    const side = Math.min(authority.textureSize, 256), bytes = new Uint8Array(side * side * 4);
    let state = seed >>> 0;
    for (let index = 0; index < bytes.length; index += 4) {
        state = Math.imul(state ^ (state >>> 15), 2246822519) >>> 0;
        bytes[index] = state & 255;
        bytes[index + 1] = state >>> 8 & 255;
        bytes[index + 2] = state >>> 16 & 255;
        bytes[index + 3] = 255;
    }
    return bytes;
}
