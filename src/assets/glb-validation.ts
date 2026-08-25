import { parseGlb } from "./glb-container.ts";
import { parseGltfScene } from "./gltf-parser.ts";
export interface ValidatedGlbAsset {
    readonly sceneCount: number;
    readonly selectedSceneIndex: number;
    readonly rootCount: number;
    readonly nodeCount: number;
    readonly meshCount: number;
    readonly primitiveCount: number;
    readonly materialCount: number;
    readonly imageCount: number;
    readonly skinCount: number;
    readonly animationCount: number;
}
/** AX-AST-020 */
export function validateGlbAssetBytes(bytes: Uint8Array): ValidatedGlbAsset {
    if (!(bytes instanceof Uint8Array) || bytes.byteLength < 20 || bytes.byteLength > 268435456) {
        throw new RangeError("GLB validation source length is invalid");
    }
    const owned = bytes.slice();
    const container = parseGlb(owned.buffer as ArrayBuffer);
    const scene = parseGltfScene(container.document, container.binary);
    const scenesValue = container.document["scenes"];
    const sceneCount = Array.isArray(scenesValue) ? scenesValue.length : 0;
    const selectedValue = container.document["scene"];
    const selectedSceneIndex = selectedValue === undefined ? 0 : selectedValue as number;
    return Object.freeze({ sceneCount, selectedSceneIndex, rootCount: scene.roots.length, nodeCount: scene.nodes.length,
        meshCount: scene.meshes.length, primitiveCount: scene.primitiveCount, materialCount: scene.materials.length,
        imageCount: scene.images.length, skinCount: scene.skins.length, animationCount: scene.animations.length });
}
/** AX-AST-118 */
export function readEmbeddedAxiomAssetId(bytes: Uint8Array): string | null {
    if (!(bytes instanceof Uint8Array) || bytes.byteLength < 20 || bytes.byteLength > 268435456)
        throw new RangeError("GLB identity source length is invalid");
    const document = parseGlb(bytes.slice().buffer as ArrayBuffer).document, ids = new Set<string>(), inspect = (value: unknown): void => {
        if (value === null || typeof value !== "object" || Array.isArray(value))
            return;
        const extras = (value as Record<string, unknown>)["extras"];
        if (extras === null || typeof extras !== "object" || Array.isArray(extras))
            return;
        const record = extras as Record<string, unknown>, direct = record["axiomAssetId"] ?? record["axiom_asset_id"], nested = record["axiom"];
        const candidate = direct ?? (nested !== null && typeof nested === "object" && !Array.isArray(nested)
            ? (nested as Record<string, unknown>)["assetId"] : undefined);
        if (candidate !== undefined) {
            if (typeof candidate !== "string" || !/^[0-9a-f]{32}$/u.test(candidate))
                throw new RangeError("Embedded Axiom Asset ID is invalid");
            ids.add(candidate);
        }
    };
    inspect(document);
    for (const key of ["scenes", "nodes"] as const) {
        const values = document[key];
        if (Array.isArray(values))
            for (const value of values)
                inspect(value);
    }
    if (ids.size > 1)
        throw new RangeError("GLB contains conflicting embedded Axiom Asset IDs");
    return ids.values().next().value ?? null;
}
