export interface ProjectRuntimeModule { readonly id: string; readonly source: string; }
export interface ProjectRuntimeBlob { readonly id: string; readonly mime: string; readonly bytes: Uint8Array; }
export interface ProjectRuntimeBundle { readonly format: "AXRUNTIMEBUNDLE1"; readonly projectId: string;
    readonly entryModuleId: string; readonly modules: readonly ProjectRuntimeModule[]; readonly blobs: readonly ProjectRuntimeBlob[]; }
const ID = /^[a-z0-9][a-z0-9./_-]{0,255}$/u, SHA = /^[a-f0-9]{64}$/u;
/** AX-PRJ-192 */
export function validateProjectRuntimeBundle(value: ProjectRuntimeBundle): ProjectRuntimeBundle {
    if (!Object.isFrozen(value) || value.format !== "AXRUNTIMEBUNDLE1" || !Object.isFrozen(value.modules)
        || !Object.isFrozen(value.blobs) || typeof value.projectId !== "string" || value.projectId.length < 1
        || !ID.test(value.entryModuleId) || value.modules.length < 1 || value.modules.length > 512 || value.blobs.length > 65535)
        throw new TypeError("project runtime bundle is invalid");
    let priorModule = "", priorBlob = "";
    const modules = value.modules.map(module => {
        if (!Object.isFrozen(module) || !ID.test(module.id) || module.id <= priorModule || typeof module.source !== "string"
            || module.source.length < 1 || module.source.length > 16777216 || /(?:src\/app\/main|indexeddb-project-store)/u.test(module.source))
            throw new TypeError("project runtime module closure is invalid, unsorted, or editor-bound");
        priorModule = module.id; return Object.freeze({ id: module.id, source: module.source });
    });
    if (!modules.some(module => module.id === value.entryModuleId)) throw new Error("project runtime entry module is absent");
    const blobs = value.blobs.map(blob => {
        if (!Object.isFrozen(blob) || !SHA.test(blob.id) || blob.id <= priorBlob || typeof blob.mime !== "string"
            || blob.mime.length < 3 || !(blob.bytes instanceof Uint8Array))
            throw new TypeError("project runtime blob closure is invalid or unsorted");
        priorBlob = blob.id; return Object.freeze({ id: blob.id, mime: blob.mime, bytes: blob.bytes.slice() });
    });
    return Object.freeze({ format: "AXRUNTIMEBUNDLE1", projectId: value.projectId, entryModuleId: value.entryModuleId,
        modules: Object.freeze(modules), blobs: Object.freeze(blobs) });
}
