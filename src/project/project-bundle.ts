import { copyProjectBlob, createProjectBlobStore,
destroyProjectBlobStore, publishProjectBlob, readProjectBlobStoreSnapshot, type ProjectBlobStore } from "./project-blob-store.ts";
import { decodeProjectFile, encodeProjectFile } from "./project-document.ts";
import type { ProjectSha256Adapter } from "./project-digest.ts";
import type { ProjectEnvelopeV1 } from "./project-envelope.ts";
export interface DecodedProjectBundle {
    readonly envelope: ProjectEnvelopeV1;
    readonly blobs: ProjectBlobStore;
}
const MAGIC = new Uint8Array([65, 88, 73, 79, 77, 80, 75, 71]);
const HEADER_BYTES = 32, MAX_BUNDLE_BYTES = 1073741824;
function alignEight(value: number): number { return Math.ceil(value / 8) * 8; }
function sameMagic(bytes: Uint8Array): boolean {
    return bytes.length >= MAGIC.length && MAGIC.every((value, index) => bytes[index] === value);
}
function exactBlobDescriptors(envelope: ProjectEnvelopeV1, store: ProjectBlobStore) {
    const snapshot = readProjectBlobStoreSnapshot(store);
    if (envelope.blobs.length !== snapshot.blobs.length)
        throw new RangeError("project bundle blob set is incomplete");
    for (let index = 0; index < envelope.blobs.length; index += 1) {
        const expected = envelope.blobs[index]!, actual = snapshot.blobs[index]!;
        if (index > 0 && expected.sha256 <= envelope.blobs[index - 1]!.sha256
            || expected.sha256 !== actual.sha256 || expected.byteLength !== actual.byteLength || expected.mime !== actual.mime)
            throw new RangeError("project bundle blob descriptors do not match storage");
    }
    return snapshot;
}
/** AX-PRJ-037 */
export function encodeProjectBundle(envelope: ProjectEnvelopeV1, store: ProjectBlobStore, expectedGeneration: number): Uint8Array {
    if (!Number.isSafeInteger(expectedGeneration) || store.generation !== expectedGeneration)
        throw new RangeError("project bundle generation is stale");
    const manifest = encodeProjectFile(envelope), snapshot = exactBlobDescriptors(envelope, store);
    let total = alignEight(HEADER_BYTES + manifest.length);
    for (const blob of snapshot.blobs)
        total = alignEight(total + blob.byteLength);
    if (total > MAX_BUNDLE_BYTES)
        throw new RangeError("project bundle exceeds 1 GiB");
    const output = new Uint8Array(total), view = new DataView(output.buffer);
    output.set(MAGIC);
    view.setUint32(8, 1, true);
    view.setUint32(12, manifest.length, true);
    view.setUint32(16, snapshot.blobs.length, true);
    view.setUint32(20, 0, true);
    view.setBigUint64(24, BigInt(total), true);
    output.set(manifest, HEADER_BYTES);
    let cursor = alignEight(HEADER_BYTES + manifest.length);
    for (const blob of snapshot.blobs) {
        const bytes = copyProjectBlob(store, blob.sha256);
        output.set(bytes, cursor);
        cursor = alignEight(cursor + bytes.length);
    }
    if (store.generation !== expectedGeneration)
        throw new RangeError("project bundle changed during encoding");
    return output;
}
/** AX-PRJ-038 */
export async function decodeProjectBundle(bytes: Uint8Array, adapter: ProjectSha256Adapter, signal?: AbortSignal): Promise<DecodedProjectBundle> {
    if (!(bytes instanceof Uint8Array) || bytes.length < 2 || bytes.length > MAX_BUNDLE_BYTES
        || typeof adapter !== "function" || signal?.aborted)
        throw new TypeError("project bundle decode input is invalid or aborted");
    if (!sameMagic(bytes)) {
        const envelope = decodeProjectFile(bytes);
        if (envelope.blobs.length !== 0)
            throw new RangeError("legacy project file omits declared blob bytes");
        return Object.freeze({ envelope, blobs: createProjectBlobStore(262144, MAX_BUNDLE_BYTES) });
    }
    if (bytes.length < HEADER_BYTES)
        throw new RangeError("project bundle header is truncated");
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const version = view.getUint32(8, true), manifestLength = view.getUint32(12, true);
    const blobCount = view.getUint32(16, true), flags = view.getUint32(20, true);
    const declaredTotal = view.getBigUint64(24, true);
    if (version !== 1 || flags !== 0 || blobCount > 262144 || manifestLength < 2 || manifestLength > 67108864
        || declaredTotal !== BigInt(bytes.length) || HEADER_BYTES + manifestLength > bytes.length)
        throw new RangeError("project bundle header is invalid");
    const manifest = bytes.slice(HEADER_BYTES, HEADER_BYTES + manifestLength), envelope = decodeProjectFile(manifest);
    const canonical = encodeProjectFile(envelope);
    if (canonical.length !== manifest.length || canonical.some((value, index) => value !== manifest[index]))
        throw new RangeError("project bundle manifest is non-canonical");
    if (envelope.blobs.length !== blobCount)
        throw new RangeError("project bundle blob count is inconsistent");
    const store = createProjectBlobStore(Math.max(1, blobCount), MAX_BUNDLE_BYTES);
    let cursor = HEADER_BYTES + manifestLength;
    try {
        const manifestEnd = alignEight(cursor);
        for (; cursor < manifestEnd; cursor += 1)
            if (bytes[cursor] !== 0)
                throw new RangeError("project bundle padding is nonzero");
        let prior = "";
        for (const descriptor of envelope.blobs) {
            if (signal?.aborted)
                throw new DOMException("project bundle decode aborted", "AbortError");
            if (descriptor.sha256 <= prior || cursor + descriptor.byteLength > bytes.length)
                throw new RangeError("project bundle blob order or length is invalid");
            const candidate = bytes.slice(cursor, cursor + descriptor.byteLength);
            const digest = await publishProjectBlob(store, store.generation, candidate, descriptor.mime, adapter);
            if (digest !== descriptor.sha256)
                throw new Error("project bundle blob digest mismatch");
            cursor += descriptor.byteLength;
            const padded = alignEight(cursor);
            for (; cursor < padded; cursor += 1)
                if (bytes[cursor] !== 0)
                    throw new RangeError("project bundle padding is nonzero");
            prior = descriptor.sha256;
        }
        if (cursor !== bytes.length)
            throw new RangeError("project bundle has trailing bytes");
        return Object.freeze({ envelope, blobs: store });
    }
    catch (error) {
        destroyProjectBlobStore(store);
        throw error;
    }
}
