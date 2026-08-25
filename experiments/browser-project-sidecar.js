import { createProjectIdGenerator } from "../dist/src/project/project-identity.js";
import { closeIndexedDbProjectStore, openIndexedDbProjectStore } from "../dist/src/platform/indexeddb-project-store.js";
import { closeProjectWorkspace, commitWorkspaceProjectAssetImport, copyWorkspaceProjectBlob,
    createProjectWorkspace, exportWorkspaceProject } from "../dist/src/project/project-workspace.js";

const result = document.querySelector("#result");
const databaseName = `axiom-sidecar-${crypto.randomUUID()}`;
const digest = async bytes => new Uint8Array(await crypto.subtle.digest("SHA-256", bytes.slice().buffer));
const hex = bytes => Array.from(bytes, value => value.toString(16).padStart(2, "0")).join("");
const entropy = bytes => crypto.getRandomValues(bytes);
const source = new Uint8Array(8 * 1024 * 1024);
for (let index = 0; index < source.length; index += 1) source[index] = index * 31 + (index >>> 8) & 255;
let firstStore, secondStore, first, second;
try {
    const hash = hex(await digest(source)), started = performance.now();
    firstStore = await openIndexedDbProjectStore(indexedDB, databaseName, 1);
    first = await createProjectWorkspace(firstStore, null, "11".repeat(16), Date.now(), 1000, digest,
        createProjectIdGenerator(), entropy, "Sidecar Browser");
    await commitWorkspaceProjectAssetImport(first, Object.freeze({ assetId: "1".repeat(32), displayName: "Eight MiB",
        kind: "model", sourceHash: hash, recipeHash: "2".repeat(64), artifactKey: "3".repeat(64),
        dependencyIds: Object.freeze([]) }), source, "model/gltf-binary",
        "01890f70-7b2c-7cc8-98c4-dc0c0c07398f", "01890f71-7b2c-7cc8-98c4-dc0c0c07398f");
    const projectId = first.projectId, writeMs = performance.now() - started;
    closeProjectWorkspace(first); first = undefined; closeIndexedDbProjectStore(firstStore); firstStore = undefined;
    const restoreStarted = performance.now();
    secondStore = await openIndexedDbProjectStore(indexedDB, databaseName, 1);
    second = await createProjectWorkspace(secondStore, projectId, "22".repeat(16), Date.now() + 2000, 1000, digest,
        createProjectIdGenerator(), entropy, "Unused");
    const restored = copyWorkspaceProjectBlob(second, hash), restoreMs = performance.now() - restoreStarted;
    const portable = exportWorkspaceProject(second);
    result.textContent = JSON.stringify({ ok: restored.length === source.length
        && restored.every((value, index) => value === source[index]), byteLength: restored.length,
        writeMs, restoreMs, portableBytes: portable.bytes.length, strictDurability: secondStore.strictDurability });
} catch (error) {
    result.textContent = JSON.stringify({ ok: false, error: error instanceof Error ? `${error.name}: ${error.message}` : String(error) });
} finally {
    if (first) closeProjectWorkspace(first); if (second) closeProjectWorkspace(second);
    if (firstStore) closeIndexedDbProjectStore(firstStore); if (secondStore) closeIndexedDbProjectStore(secondStore);
    indexedDB.deleteDatabase(databaseName);
}
