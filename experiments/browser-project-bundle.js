import { createProjectBlobStore, destroyProjectBlobStore, publishProjectBlob,
    readProjectBlobStoreSnapshot } from "../dist/src/project/project-blob-store.js";
import { decodeProjectBundle, encodeProjectBundle } from "../dist/src/project/project-bundle.js";
import { createNewProjectEnvelope } from "../dist/src/project/project-document.js";
import { validateProjectEnvelope } from "../dist/src/project/project-envelope.js";
const output = document.querySelector("#result");
try {
    const digest = bytes => crypto.subtle.digest("SHA-256", bytes.slice().buffer);
    const bytes = new Uint8Array(8 * 1024 * 1024);
    for (let index = 0; index < bytes.length; index += 1) bytes[index] = index * 31 + index >>> 3 & 255;
    const store = createProjectBlobStore(4, 32 * 1024 * 1024), publishStart = performance.now();
    const hash = await publishProjectBlob(store, 0, bytes, "model/gltf-binary", digest);
    const publishMs = performance.now() - publishStart;
    const base = createNewProjectEnvelope("01890f3e-7b2c-7cc8-98c4-dc0c0c07398f",
        "01890f3f-7b2c-7cc8-98c4-dc0c0c07398f", "Bundle Browser");
    const envelope = validateProjectEnvelope({ ...base, blobs: readProjectBlobStoreSnapshot(store).blobs });
    const encodeStart = performance.now(), bundle = encodeProjectBundle(envelope, store, store.generation);
    const encodeMs = performance.now() - encodeStart, decodeStart = performance.now();
    const decoded = await decodeProjectBundle(bundle, digest), decodeMs = performance.now() - decodeStart;
    const snapshot = readProjectBlobStoreSnapshot(decoded.blobs);
    const pass = snapshot.blobs.length === 1 && snapshot.blobs[0].sha256 === hash
        && snapshot.byteLength === bytes.length && bundle.length > bytes.length;
    destroyProjectBlobStore(decoded.blobs); destroyProjectBlobStore(store);
    output.textContent = JSON.stringify({ pass, sourceBytes: bytes.length, bundleBytes: bundle.length,
        publishMs, encodeMs, decodeMs, hash });
} catch (error) { output.textContent = JSON.stringify({ pass: false, error: String(error), stack: error.stack }); }
