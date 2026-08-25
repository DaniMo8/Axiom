export type NativeBlobRole = "source" | "authored" | "derived";
export type NativeBlobProvenance = Readonly<{
    classification: "authored";
    sourceId: string;
    sourceHash: string;
}> | Readonly<{
    classification: "derived";
    recipeId: string;
    recipeVersion: number;
    toolId: string;
    toolVersion: string;
    inputDigest: string;
}>;

export interface NativeProjectV2BlobInput {
    readonly bytes: Uint8Array;
    readonly sha256: string;
    readonly byteLength: number;
    readonly mime: string;
    readonly role: NativeBlobRole;
    readonly provenance: NativeBlobProvenance;
}

export interface NativeBlobChunkHasher {
    update(chunk: Uint8Array): void | Promise<void>;
    digest(): string | Promise<string>;
}

export type NativeBlobChunkHasherFactory = () => NativeBlobChunkHasher;

export interface NativeProjectV2BlobSetOwner {
    readonly projectId: string;
    readonly generation: number;
    readonly setDigest: string;
    readonly count: number;
    readonly totalBytes: number;
    readonly consumed: boolean;
}
export interface NativeProjectV2BlobSetBinding {}
export interface ConsumedNativeProjectV2BlobSetOwner extends NativeProjectV2BlobSetOwner {}

interface OwnedBlob {
    readonly bytes: Uint8Array;
    readonly sha256: string;
    readonly byteLength: number;
    readonly mime: string;
    readonly role: NativeBlobRole;
    readonly provenance: NativeBlobProvenance;
}
interface OwnerState {
    readonly projectId: string;
    readonly generation: number;
    readonly setDigest: string;
    readonly reachable: readonly string[];
    records: Map<string, OwnedBlob>;
    readonly totalBytes: number;
    status: "live" | "consumed-source" | "consumed-owner" | "destroyed";
    binding: NativeProjectV2BlobSetBinding | null;
}
interface BindingState { readonly owner: NativeProjectV2BlobSetOwner;
    readonly consumedOwner: ConsumedNativeProjectV2BlobSetOwner; readonly emptySourceRecords: Map<string, OwnedBlob>;
    status: "live" | "consumed" | "aborted" }

const ownerStates = new WeakMap<object, OwnerState>(), bindingStates = new WeakMap<object, BindingState>();
const UUID7 = /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/u;
const SHA = /^[0-9a-f]{64}$/u, MIME = /^[a-z0-9][a-z0-9!#$&^_.+-]{0,126}\/[a-z0-9][a-z0-9!#$&^_.+-]{0,126}$/u;
const KEY = /^[a-z][a-z0-9._:-]{0,127}$/u, VERSION = /^[0-9]+(?:\.[0-9]+){1,3}(?:-[a-z0-9.-]+)?$/u;
const CHUNK_BYTES = 64 * 1024, MAX_BLOBS = 262_144, MAX_BLOB_BYTES = 1024 * 1024 * 1024;

function exact(value: unknown, keys: readonly string[], label: string, frozen = true): Record<string, unknown> {
    if (value === null || typeof value !== "object" || Array.isArray(value) || Object.getPrototypeOf(value) !== Object.prototype
        || frozen && !Object.isFrozen(value)) throw new TypeError(`${label} must be a frozen plain record`);
    const descriptors = Object.getOwnPropertyDescriptors(value), own = Reflect.ownKeys(descriptors);
    if (own.length !== keys.length || own.some(key => typeof key !== "string" || !keys.includes(key)
        || !("value" in descriptors[key as string]!) || !descriptors[key as string]!.enumerable))
        throw new TypeError(`${label} fields are invalid`);
    return Object.fromEntries(keys.map(key => [key, descriptors[key]!.value]));
}
function denseFrozenArray(value: unknown, maximum: number, label: string): readonly unknown[] {
    if (!Array.isArray(value) || !Object.isFrozen(value) || value.length > maximum)
        throw new TypeError(`${label} must be a dense frozen array`);
    const descriptors = Object.getOwnPropertyDescriptors(value), keys = Reflect.ownKeys(descriptors);
    if (keys.length !== value.length + 1 || !keys.includes("length") || keys.some(key => typeof key === "symbol"))
        throw new TypeError(`${label} must be a dense frozen array`);
    const result: unknown[] = [];
    for (let index = 0; index < value.length; index += 1) {
        const descriptor = descriptors[String(index)];
        if (descriptor === undefined || !("value" in descriptor) || !descriptor.enumerable)
            throw new TypeError(`${label} entries must be enumerable data properties`);
        result.push(descriptor.value);
    }
    return Object.freeze(result);
}
function sha(value: unknown, label: string): string {
    if (typeof value !== "string" || !SHA.test(value)) throw new RangeError(`${label} is invalid`);
    return value;
}
function canonicalProvenance(value: unknown, role: NativeBlobRole, label: string): NativeBlobProvenance {
    if (role === "derived") {
        const record = exact(value, ["classification", "recipeId", "recipeVersion", "toolId", "toolVersion", "inputDigest"], label);
        if (record["classification"] !== "derived" || typeof record["recipeId"] !== "string" || !KEY.test(record["recipeId"])
            || !Number.isSafeInteger(record["recipeVersion"]) || (record["recipeVersion"] as number) < 1
            || typeof record["toolId"] !== "string" || !KEY.test(record["toolId"])
            || typeof record["toolVersion"] !== "string" || !VERSION.test(record["toolVersion"]))
            throw new RangeError(`${label} is invalid`);
        return Object.freeze({ classification: "derived", recipeId: record["recipeId"],
            recipeVersion: record["recipeVersion"], toolId: record["toolId"],
            toolVersion: record["toolVersion"],
            inputDigest: sha(record["inputDigest"], `${label}.inputDigest`) }) as NativeBlobProvenance;
    }
    const record = exact(value, ["classification", "sourceId", "sourceHash"], label);
    if (record["classification"] !== "authored" || typeof record["sourceId"] !== "string" || !KEY.test(record["sourceId"]))
        throw new RangeError(`${label} is invalid`);
    return Object.freeze({ classification: "authored", sourceId: record["sourceId"],
        sourceHash: sha(record["sourceHash"], `${label}.sourceHash`) });
}
function canonicalDescriptor(blob: OwnedBlob): object {
    return { sha256: blob.sha256, byteLength: blob.byteLength, mime: blob.mime, role: blob.role, provenance: blob.provenance };
}
async function hashChunks(bytes: Uint8Array, factory: NativeBlobChunkHasherFactory): Promise<string> {
    const hasher = factory();
    if (hasher === null || typeof hasher !== "object" || typeof hasher.update !== "function" || typeof hasher.digest !== "function")
        throw new TypeError("blob chunk hasher is invalid");
    for (let offset = 0; offset < bytes.byteLength; offset += CHUNK_BYTES)
        await hasher.update(bytes.slice(offset, Math.min(offset + CHUNK_BYTES, bytes.byteLength)));
    return sha(await hasher.digest(), "computed blob digest");
}
function stateOf(owner: NativeProjectV2BlobSetOwner): OwnerState {
    if (owner === null || typeof owner !== "object") throw new TypeError("BlobSet owner is foreign");
    const state = ownerStates.get(owner as object);
    if (state === undefined) throw new TypeError("BlobSet owner is foreign");
    return state;
}
function createOwner(state: Omit<OwnerState, "status" | "binding">,
status: "live" | "consumed-owner"): NativeProjectV2BlobSetOwner {
    const mutable: OwnerState = { ...state, status, binding: null };
    const owner = Object.freeze(Object.defineProperties({}, {
        projectId: { enumerable: true, value: state.projectId }, generation: { enumerable: true, value: state.generation },
        setDigest: { enumerable: true, value: state.setDigest }, count: { enumerable: true, value: state.records.size },
        totalBytes: { enumerable: true, value: state.totalBytes }, consumed: { enumerable: true,
            get: () => mutable.status === "consumed-source" || mutable.status === "consumed-owner" }
    })) as NativeProjectV2BlobSetOwner;
    ownerStates.set(owner, mutable); return owner;
}

/** Isolated experiment: snapshots all hostile byte views synchronously before its first digest await. */
export async function issueNativeProjectV2BlobSetOwner(projectId: string, generation: number,
reachableDigests: readonly string[], inputs: readonly NativeProjectV2BlobInput[],
hasherFactory: NativeBlobChunkHasherFactory): Promise<NativeProjectV2BlobSetOwner> {
    if (!UUID7.test(projectId) || !Number.isSafeInteger(generation) || generation < 0 || typeof hasherFactory !== "function")
        throw new RangeError("BlobSet owner identity is invalid");
    const reachable = denseFrozenArray(reachableDigests, MAX_BLOBS, "reachable digests").map((value, index) => sha(value, `reachable[${index}]`)).sort();
    if (new Set(reachable).size !== reachable.length) throw new RangeError("reachable blob digest is duplicated");
    const source = denseFrozenArray(inputs, MAX_BLOBS, "blob inputs"), snapshots: OwnedBlob[] = [];
    let totalBytes = 0;
    for (let index = 0; index < source.length; index += 1) {
        const item = exact(source[index], ["bytes", "sha256", "byteLength", "mime", "role", "provenance"], `blob[${index}]`), bytes = item["bytes"];
        if (!(bytes instanceof Uint8Array) || bytes.byteLength > MAX_BLOB_BYTES || !Number.isSafeInteger(item["byteLength"])
            || item["byteLength"] !== bytes.byteLength || typeof item["mime"] !== "string" || !MIME.test(item["mime"])
            || !["source", "authored", "derived"].includes(item["role"] as string)) throw new RangeError(`blob[${index}] is invalid`);
        totalBytes += bytes.byteLength;
        if (!Number.isSafeInteger(totalBytes) || totalBytes > MAX_BLOB_BYTES)
            throw new RangeError("BlobSet total bytes exceed limit");
        const role = item["role"] as NativeBlobRole;
        snapshots.push(Object.freeze({ bytes: bytes.slice(), sha256: sha(item["sha256"], `blob[${index}].sha256`),
            byteLength: bytes.byteLength, mime: item["mime"] as string, role,
            provenance: canonicalProvenance(item["provenance"], role, `blob[${index}].provenance`) }));
    }
    snapshots.sort((left, right) => left.sha256 < right.sha256 ? -1 : left.sha256 > right.sha256 ? 1 : 0);
    if (new Set(snapshots.map(blob => blob.sha256)).size !== snapshots.length) throw new RangeError("blob digest is duplicated or collides");
    if (reachable.length !== snapshots.length || reachable.some((digest, index) => digest !== snapshots[index]!.sha256))
        throw new RangeError("BlobSet has missing or extra reachable blobs");
    for (const blob of snapshots) if (await hashChunks(blob.bytes, hasherFactory) !== blob.sha256)
        throw new RangeError("blob digest disagrees with exact bytes");
    const descriptorBytes = new TextEncoder().encode(JSON.stringify(snapshots.map(canonicalDescriptor)));
    const setDigest = await hashChunks(descriptorBytes, hasherFactory), records = new Map(snapshots.map(blob => [blob.sha256, blob]));
    return createOwner({ projectId, generation, setDigest, reachable: Object.freeze(reachable), records, totalBytes }, "live");
}

export function bindNativeProjectV2BlobSetOwner(owner: NativeProjectV2BlobSetOwner, expectedProjectId: string,
expectedGeneration: number, expectedReachableDigests: readonly string[], expectedSetDigest: string): NativeProjectV2BlobSetBinding {
    const state = stateOf(owner), expected = denseFrozenArray(expectedReachableDigests, MAX_BLOBS, "expected reachable digests")
        .map((value, index) => sha(value, `expected reachable[${index}]`)).sort();
    if (new Set(expected).size !== expected.length) throw new RangeError("expected reachable digest is duplicated");
    if (state.status !== "live") throw new Error(`BlobSet owner is ${state.status}`);
    if (state.binding !== null) throw new Error("BlobSet owner is already bound");
    if (state.projectId !== expectedProjectId || state.generation !== expectedGeneration || state.setDigest !== sha(expectedSetDigest, "expected set digest")
        || expected.length !== state.reachable.length || expected.some((digest, index) => digest !== state.reachable[index]))
        throw new Error("BlobSet owner binding fence does not match");
    // Preallocate independent transfer ownership before making the binding live.
    const consumedOwner = createOwner({ projectId: state.projectId, generation: state.generation,
        setDigest: state.setDigest, reachable: state.reachable, records: new Map(state.records),
        totalBytes: state.totalBytes }, "consumed-owner") as ConsumedNativeProjectV2BlobSetOwner;
    const binding = Object.freeze({}) as NativeProjectV2BlobSetBinding;
    bindingStates.set(binding, { owner, consumedOwner, emptySourceRecords: new Map(), status: "live" });
    state.binding = binding; return binding;
}

export function abortNativeProjectV2BlobSetBinding(owner: NativeProjectV2BlobSetOwner, binding: NativeProjectV2BlobSetBinding): void {
    const state = stateOf(owner), bound = bindingStates.get(binding as object);
    if (bound === undefined || bound.owner !== owner || bound.status !== "live" || state.binding !== binding)
        throw new TypeError("BlobSet binding is foreign or unavailable");
    const reservedState = stateOf(bound.consumedOwner);
    reservedState.records.clear(); reservedState.status = "destroyed";
    bound.status = "aborted"; state.binding = null;
}

export function assertNativeProjectV2BlobSetBindingReady(owner: NativeProjectV2BlobSetOwner,
binding: NativeProjectV2BlobSetBinding): void {
    const state = stateOf(owner), bound = bindingStates.get(binding as object);
    if (state.status !== "live" || bound === undefined || bound.owner !== owner
        || bound.status !== "live" || state.binding !== binding)
        throw new TypeError("BlobSet binding is foreign, replayed, or unavailable");
}

/** Trusted inter-module preparation primitive; the opaque binding remains the authority. */
export function previewNativeProjectV2BlobSetBindingForBroker(owner: NativeProjectV2BlobSetOwner,
binding: NativeProjectV2BlobSetBinding): ConsumedNativeProjectV2BlobSetOwner {
    assertNativeProjectV2BlobSetBindingReady(owner, binding);
    return bindingStates.get(binding as object)!.consumedOwner;
}

/** Trusted no-throw/no-allocation broker commit primitive. Preflight must already have succeeded. */
export function commitNativeProjectV2BlobSetBindingForBroker(owner: NativeProjectV2BlobSetOwner,
binding: NativeProjectV2BlobSetBinding): ConsumedNativeProjectV2BlobSetOwner {
    const state = ownerStates.get(owner as object)!, bound = bindingStates.get(binding as object)!;
    bound.status = "consumed"; state.binding = null; state.status = "consumed-source";
    state.records = bound.emptySourceRecords;
    return bound.consumedOwner;
}

export function consumeNativeProjectV2BlobSetBinding(owner: NativeProjectV2BlobSetOwner,
binding: NativeProjectV2BlobSetBinding): ConsumedNativeProjectV2BlobSetOwner {
    assertNativeProjectV2BlobSetBindingReady(owner, binding);
    return commitNativeProjectV2BlobSetBindingForBroker(owner, binding);
}

export function copyNativeProjectV2BlobBytes(owner: NativeProjectV2BlobSetOwner, digest: string): Uint8Array | null {
    const state = stateOf(owner);
    if (state.status === "destroyed" || state.status === "consumed-source")
        throw new Error(`BlobSet owner is ${state.status}`);
    const blob = state.records.get(sha(digest, "blob lookup digest")); return blob?.bytes.slice() ?? null;
}

export function destroyNativeProjectV2BlobSetOwner(owner: NativeProjectV2BlobSetOwner): void {
    const state = stateOf(owner);
    if (state.binding !== null) throw new Error("bound BlobSet owner cannot be destroyed");
    if (state.status === "destroyed") return;
    if (state.status !== "consumed-source") state.records.clear();
    state.status = "destroyed";
}
