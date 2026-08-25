export type JsonObject = Record<string, unknown>;
export interface GlbContainer {
    readonly document: JsonObject;
    readonly binary: ArrayBuffer;
}
export type GltfAccessorUsage = "vertex" | "index" | "animation" | "inverseBind";
export interface GltfAccessorView {
    readonly view: DataView;
    readonly start: number;
    readonly stride: number;
    readonly count: number;
    readonly componentType: 5121 | 5123 | 5125 | 5126;
    readonly components: 1 | 2 | 3 | 4 | 16;
    readonly normalized: boolean;
    readonly target: 34962 | 34963 | undefined;
}
export interface ScenePrimitive {
    readonly vertices: Float32Array;
    readonly indices: Uint16Array | Uint32Array;
    readonly material: number;
    readonly boundingCenter: Float32Array;
    readonly boundingRadius: number;
    readonly skinAttributes?: SkinAttributes;
    readonly tangents?: Float32Array;
    readonly morphTargets?: readonly SceneMorphTarget[];
}
export interface SceneMorphTarget {
    readonly positions?: Float32Array;
    readonly normals?: Float32Array;
    readonly tangents?: Float32Array;
}
export interface SceneMesh {
    readonly primitives: readonly ScenePrimitive[];
    readonly morphWeights?: Float32Array;
}
export interface SceneNode {
    readonly parent: number;
    readonly mesh: number;
    readonly skin: number;
    readonly localMatrix: Float32Array;
    readonly translation: Float32Array;
    readonly rotation: Float32Array;
    readonly scale: Float32Array;
    readonly morphWeights?: Float32Array;
}
export interface SkinAttributes {
    readonly joints: Uint16Array;
    readonly weights: Float32Array;
}
export interface SceneSkin {
    readonly joints: Uint32Array;
    readonly inverseBindMatrices: Float32Array;
    readonly skeleton: number;
}
export type AnimationPath = "translation" | "rotation" | "scale";
export type AnimationInterpolation = "STEP" | "LINEAR" | "CUBICSPLINE";
export interface SceneAnimationSampler {
    readonly times: Float32Array;
    readonly values: Float32Array;
    readonly components: 3 | 4;
    readonly interpolation: AnimationInterpolation;
}
export interface SceneAnimationChannel {
    readonly sampler: number;
    readonly node: number;
    readonly path: AnimationPath;
}
export interface SceneAnimation {
    readonly name: string;
    readonly duration: number;
    readonly samplers: readonly SceneAnimationSampler[];
    readonly channels: readonly SceneAnimationChannel[];
}
export interface GltfAnimationData {
    readonly skins: readonly SceneSkin[];
    readonly animations: readonly SceneAnimation[];
}
export interface SceneMaterial {
    readonly baseColorFactor: Float32Array;
    readonly metallicFactor: number;
    readonly roughnessFactor: number;
    readonly baseColorImage: number;
    readonly metallicRoughnessImage: number;
    readonly normalImage: number;
    readonly baseColorSampler: number;
    readonly metallicRoughnessSampler: number;
    readonly normalSampler: number;
    readonly occlusionImage: number;
    readonly occlusionSampler: number;
    readonly emissiveImage: number;
    readonly emissiveSampler: number;
    readonly normalScale: number;
    readonly occlusionStrength: number;
    readonly emissiveFactor: Float32Array;
    readonly alphaMode: "OPAQUE" | "MASK" | "BLEND";
    readonly alphaCutoff: number;
    readonly doubleSided: boolean;
}
export interface SceneTextureSampler {
    readonly magFilter: 9728 | 9729;
    readonly minFilter: 9728 | 9729 | 9984 | 9985 | 9986 | 9987;
    readonly wrapS: 33071 | 33648 | 10497;
    readonly wrapT: 33071 | 33648 | 10497;
}
export interface GltfMaterialData {
    readonly materials: readonly SceneMaterial[];
    readonly samplers: readonly SceneTextureSampler[];
}
export interface GltfImageData {
    readonly images: readonly EmbeddedSceneImage[];
}
export interface GltfNodeData {
    readonly nodes: readonly SceneNode[];
    readonly roots: Uint32Array;
}
export interface GltfMeshData {
    readonly meshes: readonly SceneMesh[];
    readonly primitiveCount: number;
}
export interface EmbeddedSceneImage {
    readonly mimeType: "image/jpeg" | "image/png";
    readonly bytes: Uint8Array;
}
export interface LoadedGltfScene {
    readonly meshes: readonly SceneMesh[];
    readonly nodes: readonly SceneNode[];
    readonly roots: Uint32Array;
    readonly materials: readonly SceneMaterial[];
    readonly images: readonly EmbeddedSceneImage[];
    readonly samplers?: readonly SceneTextureSampler[];
    readonly primitiveCount: number;
    readonly skins: readonly SceneSkin[];
    readonly animations: readonly SceneAnimation[];
}
export interface DecodedSceneImage {
    readonly width: number;
    readonly height: number;
    readonly rgbaPixels?: Uint8Array;
    close?: () => void;
}
export interface DecodedGltfScene extends LoadedGltfScene {
    readonly decodedImages: readonly DecodedSceneImage[];
}
export type SceneFetcher = (input: string, init: RequestInit) => Promise<Response>;
export type SceneImageDecoder = (bytes: Uint8Array, mimeType: string) => Promise<DecodedSceneImage>;
