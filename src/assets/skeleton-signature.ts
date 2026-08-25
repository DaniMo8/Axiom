import { sha256AssetBytes, type AssetSha256Adapter } from "./asset-source-store.ts";
export interface SkeletonSignatureDescriptor {
    readonly jointCount: number;
    readonly closed: boolean;
}
export interface SkeletonSignatures {
    readonly topologyHash: string;
    readonly restHash: string;
}
export interface SkeletonRebaseReport {
    readonly status: "exact" | "restChanged" | "reordered";
    readonly restMismatchCount: number;
}
interface SkeletonState {
    parents: Int16Array;
    matrices: Float32Array;
    closed: boolean;
}
const skeletonStates = new WeakMap<SkeletonSignatureDescriptor, SkeletonState>();
function requireSkeletonSignatureDescriptor(descriptor: SkeletonSignatureDescriptor): SkeletonState {
    const state = skeletonStates.get(descriptor);
    if (state === undefined || !Object.isFrozen(descriptor) || state.closed) {
        throw new TypeError("skeleton signature descriptor is closed or foreign");
    }
    return state;
}
function writeSkeletonCanonicalBytes(state: SkeletonState, includeRest: boolean): Uint8Array {
    const prefix = new TextEncoder().encode(includeRest ? "AXIOM-SKELETON-REST-v1" : "AXIOM-SKELETON-TOPO-v1");
    const bytes = new Uint8Array(prefix.length + 2 + state.parents.length * 2 + (includeRest ? state.matrices.length * 4 : 0));
    bytes.set(prefix);
    const view = new DataView(bytes.buffer);
    let offset = prefix.length;
    view.setUint16(offset, state.parents.length, true);
    offset += 2;
    for (const parent of state.parents) {
        view.setInt16(offset, parent, true);
        offset += 2;
    }
    if (includeRest)
        for (const component of state.matrices) {
            view.setFloat32(offset, component === 0 ? 0 : component, true);
            offset += 4;
        }
    return bytes;
}
function buildSkeletonPathKeys(state: SkeletonState): string[] {
    const keys: string[] = new Array(state.parents.length), unique = new Set<string>();
    for (let joint = 0; joint < state.parents.length; joint += 1) {
        const parent = state.parents[joint]!, matrix = joint * 16;
        let local = "";
        for (let component = 0; component < 16; component += 1) {
            if (component > 0)
                local += ",";
            local += state.matrices[matrix + component]!.toFixed(5);
        }
        const key = `${parent < 0 ? "root" : keys[parent]!}/${local}`;
        if (unique.has(key))
            throw new RangeError("skeleton rebase mapping is ambiguous");
        unique.add(key);
        keys[joint] = key;
    }
    return keys;
}
/** AX-ADB-032 */
export function createSkeletonSignatureDescriptor(parents: Int16Array, localMatrices: Float32Array): SkeletonSignatureDescriptor {
    if (!(parents instanceof Int16Array) || parents.length < 1 || parents.length > 1024 || !(localMatrices instanceof Float32Array)
        || localMatrices.length !== parents.length * 16)
        throw new RangeError("skeleton descriptor inputs are invalid");
    let roots = 0;
    for (let joint = 0; joint < parents.length; joint += 1) {
        const parent = parents[joint]!;
        if (parent === -1)
            roots += 1;
        else if (parent < 0 || parent >= joint)
            throw new RangeError("skeleton parent topology is invalid");
        const matrix = joint * 16;
        for (let component = 0; component < 16; component += 1)
            if (!Number.isFinite(localMatrices[matrix + component]))
                throw new RangeError("skeleton rest matrix is nonfinite");
        if (localMatrices[matrix + 3] !== 0 || localMatrices[matrix + 7] !== 0 || localMatrices[matrix + 11] !== 0
            || localMatrices[matrix + 15] !== 1)
            throw new RangeError("skeleton rest matrix is not affine");
    }
    if (roots < 1)
        throw new RangeError("skeleton requires a root");
    const state: SkeletonState = { parents: parents.slice(), matrices: localMatrices.slice(), closed: false };
    let facade: SkeletonSignatureDescriptor;
    facade = Object.freeze(Object.defineProperties({}, {
        jointCount: { enumerable: true, get: () => state.closed ? 0 : state.parents.length },
        closed: { enumerable: true, get: () => state.closed },
    })) as SkeletonSignatureDescriptor;
    skeletonStates.set(facade, state);
    return facade;
}
/** AX-ADB-033 */
export async function deriveSkeletonSignatures(descriptor: SkeletonSignatureDescriptor, adapter: AssetSha256Adapter): Promise<SkeletonSignatures> {
    const initial = requireSkeletonSignatureDescriptor(descriptor);
    const topologyHash = await sha256AssetBytes(writeSkeletonCanonicalBytes(initial, false), adapter);
    if (requireSkeletonSignatureDescriptor(descriptor) !== initial)
        throw new TypeError("skeleton descriptor changed during hashing");
    const restHash = await sha256AssetBytes(writeSkeletonCanonicalBytes(initial, true), adapter);
    if (requireSkeletonSignatureDescriptor(descriptor) !== initial)
        throw new TypeError("skeleton descriptor changed during hashing");
    return Object.freeze({ topologyHash, restHash });
}
/** AX-ADB-034 */
export function mapSkeletonRebase(base: SkeletonSignatureDescriptor, target: SkeletonSignatureDescriptor, output: Uint16Array): SkeletonRebaseReport {
    const baseState = requireSkeletonSignatureDescriptor(base), targetState = requireSkeletonSignatureDescriptor(target);
    if (!(output instanceof Uint16Array) || output.length < baseState.parents.length || targetState.parents.length !== baseState.parents.length) {
        throw new RangeError("skeleton rebase output or joint count is invalid");
    }
    let sameTopology = true, restMismatchCount = 0;
    for (let joint = 0; joint < baseState.parents.length; joint += 1) {
        if (baseState.parents[joint] !== targetState.parents[joint])
            sameTopology = false;
        const matrix = joint * 16;
        for (let component = 0; component < 16; component += 1)
            if (baseState.matrices[matrix + component]
                !== targetState.matrices[matrix + component]) {
                restMismatchCount += 1;
                break;
            }
    }
    const mapping = new Uint16Array(baseState.parents.length);
    if (sameTopology) {
        for (let joint = 0; joint < mapping.length; joint += 1)
            mapping[joint] = joint;
        output.set(mapping);
        return Object.freeze({ status: restMismatchCount === 0 ? "exact" : "restChanged", restMismatchCount });
    }
    const baseKeys = buildSkeletonPathKeys(baseState), targetKeys = buildSkeletonPathKeys(targetState), targetByKey = new Map<string, number>();
    for (let joint = 0; joint < targetKeys.length; joint += 1)
        targetByKey.set(targetKeys[joint]!, joint);
    for (let joint = 0; joint < baseKeys.length; joint += 1) {
        const mapped = targetByKey.get(baseKeys[joint]!);
        if (mapped === undefined)
            throw new RangeError("skeleton rebase mapping is incomplete");
        mapping[joint] = mapped;
    }
    output.set(mapping);
    return Object.freeze({ status: "reordered", restMismatchCount: 0 });
}
/** AX-ADB-035 */
export function destroySkeletonSignatureDescriptor(descriptor: SkeletonSignatureDescriptor): void {
    const state = skeletonStates.get(descriptor);
    if (state === undefined || !Object.isFrozen(descriptor))
        throw new TypeError("skeleton signature descriptor is foreign");
    if (state.closed)
        return;
    state.closed = true;
    state.parents = new Int16Array(0);
    state.matrices = new Float32Array(0);
}
