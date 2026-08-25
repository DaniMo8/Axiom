import { performance } from "node:perf_hooks";
import { candidateCreateAssetImportTaskBroker } from "./asset-import-task-broker-candidate.ts";
import { candidateCreateAssetImportTask, candidateCreateAssetImportTaskAuthority, candidateObserveAssetImportTask,
    candidatePreviewAssetImportCancellation, candidateRunAssetImportTask } from "./asset-import-task-authority-candidate.ts";
const frozen = <T extends object>(value: T): Readonly<T> => Object.freeze(value);
const projectId = frozen({ kind: "project" as const, value: "01890f72-7b2c-7cc8-98c4-dc0c0c07398f" });
function percentile(values: number[], ratio: number): number { return [...values].sort((a, b) => a - b)[Math.ceil(values.length * ratio) - 1]!; }
export function measureAssetImportTaskAuthority(count = 4096) {
    const registrations = frozen(Array.from({ length: count }, (_, index) => frozen({ taskId: `import:${index}`,
        adapter: frozen({ readSource: () => new Promise<never>(() => {}),
            checkDuplicate: async () => {}, prepareManager: async () => {}, awaitProjectCommitPermission: async () => {},
            abortPrepared: () => true, commitProject: async () => frozen({ projectResultRevision: 1,
                checkpointReceiptId: "01890f72-7b2c-7cc8-98c4-dc0c0c073991", blobDigest: "a".repeat(64) }),
            observeProject: () => "not-published" as const, commitManager: () => frozen({ managerResultGeneration: 1,
                sourceKeyAssetId: "b".repeat(32), sourceHash: "a".repeat(64), artifactKey: "c".repeat(64), replaced: false }),
            activate: async () => frozen({ productCount: 1 }) }) })));
    const broker = candidateCreateAssetImportTaskBroker(registrations), authority = candidateCreateAssetImportTaskAuthority(projectId, broker);
    for (let index = 0; index < count; index++) candidateCreateAssetImportTask(authority, frozen({ projectId, projectRevision: 0,
        taskId: `import:${index}`, taskIncarnation: index + 1, importIntentId: `01890f72-7b2c-7cc8-98c4-${(index + 1).toString(16).padStart(12, "0")}`,
        sourceGeneration: 0, recipeId: "asset.glb", recipeRevision: 1, managerGeneration: 0,
        projectAssetId: `01890f72-7b2c-7cc8-98c4-${(index + 5000).toString(16).padStart(12, "0")}`,
        projectCommandId: `01890f72-7b2c-7cc8-98c4-${(index + 10000).toString(16).padStart(12, "0")}`,
        targetAssetId: null, displayName: `Asset ${index}`, kind: "model", mime: "model/gltf-binary", declaredByteLength: 1 }));
    for (let index = 0; index < count; index++) void candidateRunAssetImportTask(authority, `import:${index}`, index + 1);
    const observe: number[] = [], preview: number[] = [];
    for (let index = 0; index < count; index++) { let start = performance.now();
        candidateObserveAssetImportTask(authority, `import:${index}`, index + 1); observe.push(performance.now() - start);
        if (index < 1024) { start = performance.now(); candidatePreviewAssetImportCancellation(authority, `import:${index}`, index + 1);
            preview.push(performance.now() - start); } }
    return Object.freeze({ count, observeP95Milliseconds: percentile(observe, 0.95),
        acceptedPreviewCount: preview.length, acceptedPreviewP95Milliseconds: percentile(preview, 0.95), provisionalBudgetMilliseconds: 5 });
}
