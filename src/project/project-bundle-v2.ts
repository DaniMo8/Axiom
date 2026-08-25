import { copyProjectBlob, createProjectBlobStore,
destroyProjectBlobStore, publishProjectBlob, readProjectBlobStoreSnapshot, type ProjectBlobStore } from "./project-blob-store.ts";
import type { ProjectSha256Adapter } from "./project-digest.ts";
import { decodeProjectPackageV2, encodeProjectPackageV2, type ProjectPackageV2 } from "./project-package-v2.ts";
export interface DecodedProjectBundleV2 {
    readonly packageV2: ProjectPackageV2;
    readonly blobs: ProjectBlobStore;
}
const MAGIC = new Uint8Array([65, 88, 73, 79, 77, 80, 75, 50]);
const HEADER_BYTES = 32, MAX_BUNDLE_BYTES = 1073741824;
function alignEight(value: number): number { return Math.ceil(value / 8) * 8; }
/** AX-PRJ-150 */
export function hasProjectBundleV2Magic(bytes: Uint8Array): boolean {
    return bytes instanceof Uint8Array && bytes.length >= MAGIC.length
        && MAGIC.every((value, index) => bytes[index] === value);
}
function exactSnapshot(packageV2: ProjectPackageV2, store: ProjectBlobStore, expectedGeneration: number) {
    if (!Number.isSafeInteger(expectedGeneration) || store.generation !== expectedGeneration)
        throw new RangeError("project v2 bundle generation is stale");
    const snapshot = readProjectBlobStoreSnapshot(store), expected = packageV2.migrationPlan.blobs;
    if (snapshot.blobs.length !== expected.length)
        throw new Error("project v2 bundle blob set is incomplete");
    for (let index = 0; index < expected.length; index += 1) {
        const left = expected[index]!, right = snapshot.blobs[index]!;
        if (left.sha256 !== right.sha256 || left.byteLength !== right.byteLength || left.mime !== right.mime)
            throw new Error("project v2 bundle blob descriptors do not match storage");
    }
    return snapshot;
}
/** AX-PRJ-151 */
export async function encodeProjectBundleV2(packageV2:
ProjectPackageV2, store: ProjectBlobStore, expectedGeneration: number, adapter: ProjectSha256Adapter): Promise<Uint8Array> {
    const packageBytes = await encodeProjectPackageV2(packageV2, adapter), snapshot = exactSnapshot(packageV2, store, expectedGeneration);
    let total = alignEight(HEADER_BYTES + packageBytes.length);
    for (const blob of snapshot.blobs)
        total = alignEight(total + blob.byteLength);
    if (total > MAX_BUNDLE_BYTES)
        throw new RangeError("project v2 bundle exceeds 1 GiB");
    const output = new Uint8Array(total), view = new DataView(output.buffer);
    output.set(MAGIC);
    view.setUint32(8, 2, true);
    view.setUint32(12, packageBytes.length, true);
    view.setUint32(16, snapshot.blobs.length, true);
    view.setUint32(20, 0, true);
    view.setBigUint64(24, BigInt(total), true);
    output.set(packageBytes, HEADER_BYTES);
    let cursor = alignEight(HEADER_BYTES + packageBytes.length);
    for (const blob of snapshot.blobs) {
        const bytes = copyProjectBlob(store, blob.sha256);
        output.set(bytes, cursor);
        cursor = alignEight(cursor + bytes.length);
    }
    if (store.generation !== expectedGeneration)
        throw new RangeError("project v2 bundle changed during encoding");
    return output;
}
/** AX-PRJ-152 */
export async function decodeProjectBundleV2(bytes: Uint8Array, adapter: ProjectSha256Adapter, signal?: AbortSignal): Promise<DecodedProjectBundleV2> {
    if (!(bytes instanceof Uint8Array) || bytes.length < HEADER_BYTES || bytes.length > MAX_BUNDLE_BYTES
        || !hasProjectBundleV2Magic(bytes) || typeof adapter !== "function" || signal?.aborted)
        throw new TypeError("project v2 bundle decode input is invalid or aborted");
    const owned = bytes.slice(), view = new DataView(owned.buffer), version = view.getUint32(8, true), packageLength
    = view.getUint32(12, true), blobCount = view.getUint32(16, true), flags = view.getUint32(20, true), total = view.getBigUint64(24, true);
    if (version !== 2 || flags !== 0 || blobCount > 262144 || packageLength < 2 || packageLength > 67108864
        || total !== BigInt(owned.length) || HEADER_BYTES + packageLength > owned.length)
        throw new RangeError("project v2 bundle header is invalid");
    const packageV2
    = await decodeProjectPackageV2(owned.slice(HEADER_BYTES, HEADER_BYTES + packageLength), adapter), descriptors = packageV2.migrationPlan.blobs;
    if (descriptors.length !== blobCount)
        throw new Error("project v2 bundle blob count is inconsistent");
    const store = createProjectBlobStore(Math.max(1, blobCount), MAX_BUNDLE_BYTES);
    let cursor = HEADER_BYTES + packageLength;
    try {
        const packageEnd = alignEight(cursor);
        for (; cursor < packageEnd; cursor += 1)
            if (owned[cursor] !== 0)
                throw new Error("project v2 bundle padding is nonzero");
        for (const descriptor of descriptors) {
            if (signal?.aborted)
                throw new DOMException("project v2 bundle decode aborted", "AbortError");
            if (cursor + descriptor.byteLength > owned.length)
                throw new Error("project v2 bundle blob is truncated");
            const digest = await publishProjectBlob(store, store.generation, owned.slice(cursor, cursor + descriptor.byteLength), descriptor.mime, adapter);
            if (digest !== descriptor.sha256)
                throw new Error("project v2 bundle blob digest mismatch");
            cursor += descriptor.byteLength;
            const padded = alignEight(cursor);
            for (; cursor < padded; cursor += 1)
                if (owned[cursor] !== 0)
                    throw new Error("project v2 bundle padding is nonzero");
        }
        if (cursor !== owned.length)
            throw new Error("project v2 bundle has trailing bytes");
        return Object.freeze({ packageV2, blobs: store });
    }
    catch (error) {
        destroyProjectBlobStore(store);
        throw error;
    }
}
