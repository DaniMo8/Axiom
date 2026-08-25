import { coordinateAssetProjectImport, createProjectAssetImportManager }
    from "../dist/src/app/asset-project-import.js";
import { createAssetImportManager, destroyAssetImportManager, readAssetImportSnapshot }
    from "../dist/src/assets/asset-import-manager.js";
import { validateGlbAssetBytes } from "../dist/src/assets/glb-validation.js";
import { createProjectIdGenerator } from "../dist/src/project/project-identity.js";
import { closeProjectWorkspace, createProjectWorkspace, exportWorkspaceProject, openWorkspaceProject }
    from "../dist/src/project/project-workspace.js";

const output = document.querySelector("#result"), digest = async bytes => crypto.subtle.digest("SHA-256", bytes.slice().buffer);
const entropy = bytes => crypto.getRandomValues(bytes);
let manager, rebuilt, first, reopened;
try {
    const source = new Uint8Array(await (await fetch("../assets/animation.glb")).arrayBuffer()), started = performance.now();
    first = await createProjectWorkspace(null, null, "11".repeat(16), Date.now(), 1000, digest,
        createProjectIdGenerator(), entropy, "Animation Import");
    manager = createAssetImportManager(128, 1024, 129, 536870912);
    const request = Object.freeze({ assetId: "a".repeat(32), displayName: "animation", kind: "model",
        recipeHash: "bd8244e4a2c09227539ab170ff7b56c20b8790b24627fe82326a08b480186da3",
        dependencyIds: Object.freeze([]) });
    const imported = await coordinateAssetProjectImport(manager, first, 0, request, source, "model/gltf-binary",
        "01890f78-7b2c-7cc8-98c4-dc0c0c07398f", "01890f79-7b2c-7cc8-98c4-dc0c0c07398f", digest,
        async bytes => { validateGlbAssetBytes(bytes); });
    const portable = exportWorkspaceProject(first), importMs = performance.now() - started;
    reopened = await createProjectWorkspace(null, null, "22".repeat(16), Date.now() + 1, 1000, digest,
        createProjectIdGenerator(), entropy, "Unused");
    await openWorkspaceProject(reopened, portable.bytes, Date.now() + 2);
    const rebuildStarted = performance.now();
    rebuilt = await createProjectAssetImportManager(reopened, 128, 1024, 129, 536870912, digest,
        async bytes => { validateGlbAssetBytes(bytes); });
    const snapshot = readAssetImportSnapshot(rebuilt), rebuildMs = performance.now() - rebuildStarted;
    output.textContent = JSON.stringify({ ok: snapshot.records.length === 1
        && snapshot.records[0].sourceHash === imported.sourceHash, sourceBytes: source.length,
        portableBytes: portable.bytes.length, importMs, rebuildMs, projectRevision: reopened.project.revision });
} catch (error) {
    output.textContent = JSON.stringify({ ok: false, error: error instanceof Error ? `${error.name}: ${error.message}` : String(error) });
} finally {
    if (manager) destroyAssetImportManager(manager); if (rebuilt) destroyAssetImportManager(rebuilt);
    if (first) closeProjectWorkspace(first); if (reopened) closeProjectWorkspace(reopened);
}
