import { validateProjectEnvelope, type ProjectEnvelopeV1 } from "./project-envelope.ts";
export interface SceneDependencyIssue {
    readonly sceneId: string;
    readonly path: string;
    readonly kind: "asset" | "scene";
    readonly targetId: string;
}
export interface SceneStreamingPlan {
    readonly sceneIds: readonly string[];
    readonly assetEntryIds: readonly string[];
    readonly unresolved: readonly SceneDependencyIssue[];
}
/** AX-PRJ-093 */
export function analyzeSceneDependencies(project: ProjectEnvelopeV1): readonly SceneDependencyIssue[] {
    const source = validateProjectEnvelope(project), sceneIds = new Set(source.scenes.map(value => value.id));
    const assetIds = new Set<string>();
    for (const asset of source.assets) {
        assetIds.add(asset.id);
        if (typeof asset.payload === "object" && asset.payload !== null && !Array.isArray(asset.payload))
            for (const key of ["sourceKey", "prefabId"])
                if (typeof (asset.payload as Record<string, unknown>)[key] === "string")
                    assetIds.add((asset.payload as Record<string, string>)[key]!);
    }
    const issues: SceneDependencyIssue[] = [];
    for (const scene of source.scenes) {
        const stack: Array<readonly [
            unknown,
            string,
            number
        ]> = [[scene.payload, "$", 0]];
        while (stack.length > 0) {
            const [value, path, depth] = stack.pop()!;
            if (depth > 128)
                throw new RangeError("scene dependency depth is excessive");
            if (Array.isArray(value)) {
                for (let index = value.length - 1; index >= 0; index -= 1)
                    stack.push([value[index], `${path}[${index}]`, depth + 1]);
            }
            else if (typeof value === "object" && value !== null) {
                for (const [key, child] of Object.entries(value).reverse()) {
                    const childPath = `${path}.${key}`;
                    if (key === "assetId" && typeof child === "string" && !assetIds.has(child))
                        issues.push(Object.freeze({ sceneId: scene.id, path: childPath, kind: "asset", targetId: child }));
                    else if ((key === "targetSceneId" || key === "nextSceneId") && typeof child === "string"
                        && !sceneIds.has(child))
                        issues.push(Object.freeze({ sceneId: scene.id, path: childPath, kind: "scene", targetId: child }));
                    if (typeof child === "object" && child !== null)
                        stack.push([child, childPath, depth + 1]);
                }
            }
            if (stack.length > 4000000)
                throw new RangeError("scene dependency graph is excessive");
        }
    }
    issues.sort((left, right) => left.sceneId.localeCompare(right.sceneId) || left.path.localeCompare(right.path));
    return Object.freeze(issues);
}
/** AX-PRJ-094 */
export function composeSceneStreamingPlan(project:
ProjectEnvelopeV1, activeSceneId: string, preloadSceneIds: readonly string[], maximumAssets: number): SceneStreamingPlan {
    const source = validateProjectEnvelope(project), byScene = new Map(source.scenes.map(value => [value.id, value]));
    if (!byScene.has(activeSceneId) || !Array.isArray(preloadSceneIds) || !Object.isFrozen(preloadSceneIds)
        || preloadSceneIds.length > 64 || new Set(preloadSceneIds).size !== preloadSceneIds.length
        || preloadSceneIds.some(id => !byScene.has(id) || id === activeSceneId)
        || !Number.isSafeInteger(maximumAssets) || maximumAssets < 0 || maximumAssets > 65535)
        throw new RangeError("scene streaming plan input is invalid");
    const aliases = new Map<string, string>();
    for (const asset of source.assets) {
        aliases.set(asset.id, asset.id);
        if (typeof asset.payload === "object" && asset.payload !== null && !Array.isArray(asset.payload))
            for (const key of ["sourceKey", "prefabId"]) {
                const alias = (asset.payload as Record<string, unknown>)[key];
                if (typeof alias === "string") {
                    if (aliases.has(alias) && aliases.get(alias) !== asset.id)
                        throw new RangeError("scene streaming asset alias is ambiguous");
                    aliases.set(alias, asset.id);
                }
            }
    }
    const sceneIds = Object.freeze([activeSceneId, ...preloadSceneIds]), assets = new Set<string>();
    for (const sceneId of sceneIds) {
        const stack: unknown[] = [byScene.get(sceneId)!.payload];
        while (stack.length > 0) {
            const value = stack.pop();
            if (Array.isArray(value))
                stack.push(...value);
            else if (typeof value === "object" && value !== null)
                for (const [key, child] of Object.entries(value)) {
                    if (key === "assetId" && typeof child === "string" && aliases.has(child))
                        assets.add(aliases.get(child)!);
                    if (typeof child === "object" && child !== null)
                        stack.push(child);
                }
            if (stack.length > 4000000)
                throw new RangeError("scene streaming graph is excessive");
        }
    }
    const assetEntryIds = [...assets].sort();
    if (assetEntryIds.length > maximumAssets)
        throw new RangeError("scene streaming asset budget is exceeded");
    const selected = new Set(sceneIds), unresolved = analyzeSceneDependencies(source).filter(issue => selected.has(issue.sceneId));
    return Object.freeze({ sceneIds, assetEntryIds: Object.freeze(assetEntryIds), unresolved: Object.freeze(unresolved) });
}
