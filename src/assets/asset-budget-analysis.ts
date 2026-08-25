import type { DecodedGltfScene } from "./gltf-types.ts";
export interface AssetSceneBudgetReport {
    readonly decodedCpuBytes: number;
    readonly estimatedGpuBytes: number;
    readonly drawCalls: number;
    readonly vertexCount: number;
    readonly triangleCount: number;
    readonly texturePixels: number;
    readonly animationKeyframes: number;
    readonly skinJointCount: number;
}
export interface AssetSceneBudgetProfile {
    readonly maximumDecodedCpuBytes: number;
    readonly maximumEstimatedGpuBytes: number;
    readonly maximumDrawCalls: number;
    readonly maximumTexturePixels: number;
    readonly maximumAnimationKeyframes: number;
    readonly maximumSkinJoints: number;
}
export interface AssetSceneBudgetEvaluation {
    readonly withinBudget: boolean;
    readonly violations: readonly string[];
}
export interface AssetArtifactBudgetReport {
    readonly scene: AssetSceneBudgetReport;
    readonly sourceBytes: number;
    readonly lodTriangleCounts: readonly number[];
    readonly smallestLodCoveragePermille: number | null;
    readonly collisionTriangleCount: number | null;
    readonly findings: readonly string[];
}
function bounded(value: number): boolean { return Number.isSafeInteger(value) && value >= 0; }
/** AX-ADB-056 */
export function analyzeAssetSceneBudget(scene: DecodedGltfScene): AssetSceneBudgetReport {
    if (typeof scene !== "object" || scene === null || !Array.isArray(scene.meshes) || !Array.isArray(scene.nodes)
        || !Array.isArray(scene.images) || !Array.isArray(scene.decodedImages) || !Array.isArray(scene.animations)
        || !Array.isArray(scene.skins) || scene.images.length !== scene.decodedImages.length)
        throw new TypeError("asset scene budget input is invalid");
    let decodedCpuBytes = scene.roots.byteLength, estimatedGpuBytes = 0, drawCalls = 0;
    let vertexCount = 0, triangleCount = 0, texturePixels = 0, animationKeyframes = 0, skinJointCount = 0;
    for (const node of scene.nodes)
        decodedCpuBytes += node.localMatrix.byteLength + node.translation.byteLength + node.rotation.byteLength + node.scale.byteLength;
    for (const mesh of scene.meshes)
        for (const primitive of mesh.primitives) {
            const bytes = primitive.vertices.byteLength + primitive.indices.byteLength
                + (primitive.skinAttributes?.joints.byteLength ?? 0) + (primitive.skinAttributes?.weights.byteLength ?? 0);
            decodedCpuBytes += bytes + primitive.boundingCenter.byteLength;
            estimatedGpuBytes += bytes;
            drawCalls += 1;
            if (primitive.vertices.length % 8 !== 0 || primitive.indices.length % 3 !== 0)
                throw new RangeError("asset primitive layout is invalid for budget accounting");
            vertexCount += primitive.vertices.length / 8;
            triangleCount += primitive.indices.length / 3;
        }
    for (let index = 0; index < scene.images.length; index += 1) {
        decodedCpuBytes += scene.images[index]!.bytes.byteLength;
        const decoded = scene.decodedImages[index]!, pixels = decoded.width * decoded.height;
        if (!bounded(pixels))
            throw new RangeError("asset decoded image dimensions exceed safe budget accounting");
        texturePixels += pixels;
        estimatedGpuBytes += pixels * 4;
        decodedCpuBytes += decoded.rgbaPixels?.byteLength ?? 0;
    }
    for (const skin of scene.skins) {
        decodedCpuBytes += skin.joints.byteLength + skin.inverseBindMatrices.byteLength;
        skinJointCount += skin.joints.length;
    }
    for (const animation of scene.animations)
        for (const sampler of animation.samplers) {
            decodedCpuBytes += sampler.times.byteLength + sampler.values.byteLength;
            animationKeyframes += sampler.times.length;
        }
    if (![decodedCpuBytes, estimatedGpuBytes, drawCalls, vertexCount, triangleCount, texturePixels,
        animationKeyframes, skinJointCount].every(bounded))
        throw new RangeError("asset scene exceeds safe budget accounting");
    return Object.freeze({ decodedCpuBytes, estimatedGpuBytes, drawCalls, vertexCount, triangleCount,
        texturePixels, animationKeyframes, skinJointCount });
}
/** AX-ADB-057 */
export function evaluateAssetSceneBudget(report: AssetSceneBudgetReport, profile: AssetSceneBudgetProfile): AssetSceneBudgetEvaluation {
    if (!Object.isFrozen(report) || !Object.isFrozen(profile)
        || !Object.values(report).every(bounded) || !Object.values(profile).every(value => bounded(value) && value > 0))
        throw new RangeError("asset scene budget evaluation input is invalid");
    const violations: string[] = [];
    if (report.decodedCpuBytes > profile.maximumDecodedCpuBytes)
        violations.push("decoded CPU bytes");
    if (report.estimatedGpuBytes > profile.maximumEstimatedGpuBytes)
        violations.push("estimated GPU bytes");
    if (report.drawCalls > profile.maximumDrawCalls)
        violations.push("draw calls");
    if (report.texturePixels > profile.maximumTexturePixels)
        violations.push("texture pixels");
    if (report.animationKeyframes > profile.maximumAnimationKeyframes)
        violations.push("animation keyframes");
    if (report.skinJointCount > profile.maximumSkinJoints)
        violations.push("skin joints");
    return Object.freeze({ withinBudget: violations.length === 0, violations: Object.freeze(violations) });
}
/** AX-ADB-058 */
export function analyzeAssetArtifactBudget(scene:
DecodedGltfScene, sourceBytes: number, lodTriangleCounts: readonly number[], collisionTriangleCount: number | null): AssetArtifactBudgetReport {
    if (!Number.isSafeInteger(sourceBytes) || sourceBytes < 1 || !Array.isArray(lodTriangleCounts)
        || !Object.isFrozen(lodTriangleCounts) || lodTriangleCounts.length > 16
        || lodTriangleCounts.some(value => !Number.isSafeInteger(value) || value < 1)
        || collisionTriangleCount !== null && (!Number.isSafeInteger(collisionTriangleCount) || collisionTriangleCount < 1))
        throw new RangeError("asset artifact budget input is invalid");
    const report = analyzeAssetSceneBudget(scene), findings: string[] = [];
    let coverage: number | null = null;
    if (lodTriangleCounts.length < 2)
        findings.push("LOD chain is missing");
    else {
        for (let index = 1; index < lodTriangleCounts.length; index += 1)
            if (lodTriangleCounts[index]! >= lodTriangleCounts[index - 1]!)
                throw new RangeError("asset LOD triangle counts must strictly decrease");
        coverage = Math.round(lodTriangleCounts.at(-1)! / lodTriangleCounts[0]! * 1000);
    }
    if (collisionTriangleCount === null)
        findings.push("collision representation is missing");
    else if (collisionTriangleCount > Math.max(256, report.triangleCount))
        findings.push("collision complexity exceeds render mesh");
    return Object.freeze({ scene: report, sourceBytes, lodTriangleCounts: Object.freeze([...lodTriangleCounts]),
        smallestLodCoveragePermille: coverage, collisionTriangleCount, findings: Object.freeze(findings) });
}
