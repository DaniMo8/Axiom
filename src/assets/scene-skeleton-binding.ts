import type { DecodedGltfScene } from "./gltf-types.ts";
import { createSkeletonSignatureDescriptor, deriveSkeletonSignatures, destroySkeletonSignatureDescriptor,
mapSkeletonRebase, type SkeletonRebaseReport, type SkeletonSignatureDescriptor, type SkeletonSignatures } from "./skeleton-signature.ts";
import type { AssetSha256Adapter } from "./asset-source-store.ts";
export interface SceneSkeletonBinding {
    readonly jointCount: number;
    readonly skinIndex: number;
    readonly closed: boolean;
}
interface BindingState {
    descriptor: SkeletonSignatureDescriptor;
    skinOrdinals: Uint16Array;
    nodeIndices: Uint32Array;
    readonly skinIndex: number;
    closed: boolean;
}
const bindingStates = new WeakMap<SceneSkeletonBinding, BindingState>();
function requireSceneSkeletonBinding(binding: SceneSkeletonBinding): BindingState {
    const state = bindingStates.get(binding);
    if (state === undefined || !Object.isFrozen(binding) || state.closed || state.descriptor.closed) {
        throw new TypeError("scene skeleton binding is closed or foreign");
    }
    return state;
}
/** AX-AST-021 */
export function createSceneSkeletonBinding(scene: DecodedGltfScene, skinIndex: number): SceneSkeletonBinding {
    if (scene === null || typeof scene !== "object" || !Array.isArray(scene.nodes) || !Array.isArray(scene.skins)
        || !Number.isInteger(skinIndex) || skinIndex < 0 || skinIndex >= scene.skins.length) {
        throw new RangeError("scene skeleton binding input is invalid");
    }
    const skin = scene.skins[skinIndex]!;
    if (!(skin.joints instanceof Uint32Array) || skin.joints.length < 1 || skin.joints.length > 1024) {
        throw new RangeError("scene skin joints are invalid");
    }
    const nodeToOrdinal = new Int32Array(scene.nodes.length);
    nodeToOrdinal.fill(-1);
    for (let ordinal = 0; ordinal < skin.joints.length; ordinal += 1) {
        const nodeIndex = skin.joints[ordinal]!;
        if (nodeIndex >= scene.nodes.length || nodeToOrdinal[nodeIndex] !== -1)
            throw new RangeError("scene skin joint is duplicate or missing");
        nodeToOrdinal[nodeIndex] = ordinal;
    }
    const ordinalParents = new Int16Array(skin.joints.length);
    ordinalParents.fill(-1);
    for (let ordinal = 0; ordinal < skin.joints.length; ordinal += 1) {
        let ancestor = scene.nodes[skin.joints[ordinal]!]!.parent, steps = 0;
        while (ancestor >= 0) {
            if (!Number.isInteger(ancestor) || ancestor >= scene.nodes.length || steps++ >= scene.nodes.length) {
                throw new RangeError("scene joint ancestry is invalid");
            }
            const parentOrdinal = nodeToOrdinal[ancestor]!;
            if (parentOrdinal >= 0) {
                ordinalParents[ordinal] = parentOrdinal;
                break;
            }
            ancestor = scene.nodes[ancestor]!.parent;
        }
    }
    const emitted = new Uint8Array(skin.joints.length), ordinalToDescriptor = new Uint16Array(skin.joints.length);
    const skinOrdinals = new Uint16Array(skin.joints.length), nodeIndices = new Uint32Array(skin.joints.length);
    let count = 0;
    while (count < skin.joints.length) {
        let progressed = false;
        for (let ordinal = 0; ordinal < skin.joints.length; ordinal += 1)
            if (emitted[ordinal] === 0) {
                const parent = ordinalParents[ordinal]!;
                if (parent >= 0 && emitted[parent] === 0)
                    continue;
                emitted[ordinal] = 1;
                ordinalToDescriptor[ordinal] = count;
                skinOrdinals[count] = ordinal;
                nodeIndices[count] = skin.joints[ordinal]!;
                count += 1;
                progressed = true;
            }
        if (!progressed)
            throw new RangeError("scene skin joint topology contains a cycle");
    }
    const parents = new Int16Array(count), matrices = new Float32Array(count * 16);
    parents.fill(-1);
    for (let descriptorJoint = 0; descriptorJoint < count; descriptorJoint += 1) {
        const ordinal = skinOrdinals[descriptorJoint]!, parentOrdinal = ordinalParents[ordinal]!;
        if (parentOrdinal >= 0)
            parents[descriptorJoint] = ordinalToDescriptor[parentOrdinal]!;
        const matrix = scene.nodes[nodeIndices[descriptorJoint]!]!.localMatrix;
        if (!(matrix instanceof Float32Array) || matrix.length !== 16)
            throw new RangeError("scene joint matrix is invalid");
        matrices.set(matrix, descriptorJoint * 16);
    }
    const descriptor = createSkeletonSignatureDescriptor(parents, matrices);
    const state: BindingState = { descriptor, skinOrdinals, nodeIndices, skinIndex, closed: false };
    let facade: SceneSkeletonBinding;
    facade = Object.freeze(Object.defineProperties({}, {
        jointCount: { enumerable: true, get: () => state.closed ? 0 : state.skinOrdinals.length },
        skinIndex: { enumerable: true, value: skinIndex }, closed: { enumerable: true, get: () => state.closed },
    })) as SceneSkeletonBinding;
    bindingStates.set(facade, state);
    return facade;
}
/** AX-AST-022 */
export function copySceneSkeletonSkinOrdinals(binding: SceneSkeletonBinding, output: Uint16Array): Uint16Array {
    const state = requireSceneSkeletonBinding(binding);
    if (!(output instanceof Uint16Array) || output.length < state.skinOrdinals.length)
        throw new RangeError("skin ordinal output is too small");
    output.set(state.skinOrdinals);
    return output;
}
/** AX-AST-023 */
export function copySceneSkeletonNodeIndices(binding: SceneSkeletonBinding, output: Uint32Array): Uint32Array {
    const state = requireSceneSkeletonBinding(binding);
    if (!(output instanceof Uint32Array) || output.length < state.nodeIndices.length)
        throw new RangeError("joint node output is too small");
    output.set(state.nodeIndices);
    return output;
}
/** AX-AST-025 */
export async function deriveSceneSkeletonSignatures(binding: SceneSkeletonBinding, adapter: AssetSha256Adapter): Promise<SkeletonSignatures> {
    const state = requireSceneSkeletonBinding(binding), result = await deriveSkeletonSignatures(state.descriptor, adapter);
    if (requireSceneSkeletonBinding(binding) !== state)
        throw new TypeError("scene skeleton binding changed during hashing");
    return result;
}
/** AX-AST-026 */
export function mapSceneSkeletonRebase(base: SceneSkeletonBinding, target: SceneSkeletonBinding, output: Uint16Array): SkeletonRebaseReport {
    return mapSkeletonRebase(requireSceneSkeletonBinding(base).descriptor, requireSceneSkeletonBinding(target).descriptor, output);
}
/** AX-AST-024 */
export function destroySceneSkeletonBinding(binding: SceneSkeletonBinding): void {
    const state = bindingStates.get(binding);
    if (state === undefined || !Object.isFrozen(binding))
        throw new TypeError("scene skeleton binding is foreign");
    if (state.closed)
        return;
    state.closed = true;
    destroySkeletonSignatureDescriptor(state.descriptor);
    state.skinOrdinals = new Uint16Array(0);
    state.nodeIndices = new Uint32Array(0);
}
