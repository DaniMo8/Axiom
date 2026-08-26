import { parseGlb, parseGltfScene } from "../assets/glb-scene.ts";
import { copyBlenderRoundtripHistory, createBlenderRoundtripQueue, destroyBlenderRoundtripQueue,
enqueueBlenderRoundtripJobs, inspectBlenderCompatibility, type BlenderAssetOperation,
type BlenderCompatibilityLane, type BlenderRoundtripQueue } from "../assets/blender-roundtrip-jobs.ts";
import { resolveBlenderCompatibility, type BlenderInstallationProbe } from "../assets/blender-compatibility.ts";
import { POOL_CAMERA_BOUNDS, POOL_EXPORT_PROFILE, POOL_MOTION_ROLES, POOL_WORKBENCH_ASSET,
advancePoolRace, createPoolRace, type PoolActor, type PoolRaceSnapshot, validatePoolAssetEvidence } from "../integration/blender-pool-workbench.ts";
export type BlenderPoolWorkbenchUi = Readonly<{
    root: HTMLElement;
    status: HTMLOutputElement;
    destroy: () => void;
}>;
type PoolUiState = {
    publisher: (() => Promise<void>) | null;
    racePublisher: ((value: PoolRaceSnapshot) => void) | null;
    readonly queue: BlenderRoundtripQueue;
    compatibility: BlenderCompatibilityLane;
    readonly compatibilityOutput: HTMLOutputElement;
    readonly history: HTMLOListElement;
};
const states = new WeakMap<BlenderPoolWorkbenchUi, PoolUiState>();
function button(documentValue: Document, label: string): HTMLButtonElement {
    const value = documentValue.createElement("button");
    value.type = "button";
    value.textContent = label;
    return value;
}
/** AX-APP-467 */
export function initializeBlenderPoolWorkbenchUi(documentValue: Document): BlenderPoolWorkbenchUi {
    const host = documentValue.querySelector<HTMLElement>(".asset-library");
    if (host === null)
        throw new Error("Asset Library is unavailable for the Blender pool workbench");
    const root = documentValue.createElement("details");
    root.id = "blender-workbench";
    root.dataset["layoutDisclosure"] = "blender-pool";
    const summary = documentValue.createElement("summary");
    summary.textContent = "Edit Assets in Blender";
    root.append(summary);
    const status = documentValue.createElement("output");
    status.setAttribute("role", "status");
    status.textContent = "Choose an Asset ID, check Blender, then create a review candidate.";
    const actor = documentValue.createElement("select");
    actor.setAttribute("aria-label", "Pool swimmer");
    for (const id of [1, 2, 3]) {
        const option = documentValue.createElement("option");
        option.value = String(id);
        option.textContent = `Swimmer ${id}`;
        actor.append(option);
    }
    const inspect = button(documentValue, "Review candidate"), load = button(documentValue,
    "Publish reviewed candidate"), reject = button(documentValue, "Reject candidate"), advance = button(documentValue, "Advance presentation"),
        exportProfile = button(documentValue, "Copy export profile");
    const copyId = button(documentValue, "Copy Asset ID"), reviewRegion = documentValue.createElement("section"),
        beforePreview = documentValue.createElement("output"), afterPreview = documentValue.createElement("output"),
        problems = documentValue.createElement("ul"), performance = documentValue.createElement("output"), technical = documentValue.createElement("details"),
        technicalSummary = documentValue.createElement("summary");
    const record = documentValue.createElement("pre");
    record.className = "blender-pool-inspector";
    const compatibilityOutput = documentValue.createElement("output"), assetIds = documentValue.createElement("textarea"),
        operation = documentValue.createElement("select"), queueJobs = button(documentValue, "Queue Blender tasks"),
        history = documentValue.createElement("ol");
    compatibilityOutput.setAttribute("role", "status"); assetIds.placeholder = "Asset IDs, one per line";
    inspect.id = "blender-inspect-candidate"; load.id = "blender-publish-candidate"; reject.id = "blender-reject-candidate";
    queueJobs.id = "blender-queue-tasks";
    assetIds.setAttribute("aria-label", "Stable Asset IDs for Blender batch"); history.setAttribute("aria-label", "Blender task history");
    reviewRegion.setAttribute("aria-label", "Blender candidate comparison"); reviewRegion.className = "blender-candidate-comparison";
    beforePreview.setAttribute("aria-label", "Published Asset preview"); beforePreview.textContent = "Published preview appears after selecting an Asset.";
    afterPreview.setAttribute("aria-label", "Candidate Asset preview"); afterPreview.textContent = "Candidate preview appears after verification.";
    problems.setAttribute("aria-label", "Blender candidate Problems"); performance.setAttribute("aria-label", "Blender candidate performance changes");
    performance.textContent = "Performance changes unavailable until a candidate is verified."; technicalSummary.textContent = "Technical details";
    technical.append(technicalSummary); reviewRegion.append(beforePreview, afterPreview, problems, performance, technical);
    for (const value of ["export-mesh", "assemble-scene", "rig", "skin", "animate", "collision", "lod", "bake"] as const) {
        const option = documentValue.createElement("option"); option.value = value; option.textContent = value; operation.append(option);
    }
    const demo = documentValue.createElement("details"), demoSummary = documentValue.createElement("summary");
    demoSummary.textContent = "Pool reference demo"; demo.append(demoSummary, actor, advance, exportProfile, record);
    root.append(status, compatibilityOutput, assetIds, copyId, operation, queueJobs, reviewRegion, inspect, load, reject, history, demo);
    host.append(root);
    let race: PoolRaceSnapshot = createPoolRace(1), destroyed = false;
    function showRace(): void {
        record.textContent = JSON.stringify({ race, cameraBounds: POOL_CAMERA_BOUNDS,
            motionRoles: POOL_MOTION_ROLES }, null, 2);
    }
    function actorChanged(): void {
        race = createPoolRace(Number(actor.value) as PoolActor);
        showRace();
        states.get(facade)?.racePublisher?.(race);
    }
    async function inspectAsset(): Promise<void> {
        try {
            const response = await fetch(POOL_WORKBENCH_ASSET);
            if (!response.ok)
                throw new Error(`HTTP ${response.status}`);
            const source = await response.arrayBuffer(), container = parseGlb(source), scene = parseGltfScene(container.document, container.binary);
            validatePoolAssetEvidence(Object.freeze({ animationNames: Object.freeze(scene.animations.map(value => value.name)),
                skinCount: scene.skins.length, nodeNames: Object.freeze(((container.document["nodes"] ?? []) as {
                    name?: string;
                }[])
                    .map(value => value.name ?? "")) }));
            if (!destroyed)
                status.textContent = `Ready · ${scene.skins.length} authentic skins · ${scene.animations.length} clips`;
        }
        catch (error) {
            if (!destroyed)
                status.textContent = `Pool inspection failed: ${error instanceof Error ? error.message : "unknown error"}`;
        }
    }
    function advanceRace(): void {
        race = advancePoolRace(race, race.elapsedSeconds + 1);
        showRace();
        states.get(facade)?.racePublisher?.(race);
    }
    async function loadPool(): Promise<void> {
        const publisher = states.get(facade)?.publisher;
        if (publisher === null || publisher === undefined) {
            status.textContent = "Pool publication is unavailable.";
            return;
        }
        load.disabled = true;
        try {
            await publisher();
            status.textContent = "Pool loaded into the Axiom viewport and Asset Library.";
        }
        catch (error) {
            status.textContent = `Pool load failed: ${error instanceof Error ? error.message : "unknown error"}`;
        }
        finally {
            load.disabled = false;
        }
    }
    async function copyProfile(): Promise<void> {
        await navigator.clipboard?.writeText(JSON.stringify(POOL_EXPORT_PROFILE, null, 2));
        status.textContent = "Pool export profile copied.";
    }
    function rejectCandidate(): void {
        status.textContent = "Candidate rejected. The published Asset was not changed.";
    }
    async function copyAssetId(): Promise<void> {
        const id = assetIds.value.split(/\s+/u).find(Boolean);
        if (id === undefined) { status.textContent = "Enter or select an Asset ID first."; return; }
        await navigator.clipboard?.writeText(id); status.textContent = `Copied Asset ID ${id}.`;
    }
    function showHistory(): void {
        const value = states.get(facade); if (value === undefined) return;
        history.replaceChildren(...copyBlenderRoundtripHistory(value.queue).map(job => {
            const item = documentValue.createElement("li"); item.textContent = `${job.operation} · ${job.assetId} · ${job.status} · ${job.message}`;
            return item;
        }));
    }
    function enqueue(): void {
        try {
            const value = states.get(facade); if (value === undefined) throw new Error("Blender workbench is unavailable");
            if (!value.compatibility.available) throw new Error(value.compatibility.message);
            const ids = assetIds.value.split(/\s+/u).filter(Boolean), revision = value.queue.revision;
            enqueueBlenderRoundtripJobs(value.queue, revision, Object.freeze(ids.map((assetId, index) => Object.freeze({
                taskId: `task.${revision.toString(36)}.${index.toString(36).padStart(4, "0")}`, assetId,
                expectedGeneration: 0, operation: operation.value as BlenderAssetOperation }))));
            showHistory(); status.textContent = `${ids.length} Blender task(s) queued for reviewed candidate output.`;
        }
        catch (error) { status.textContent = error instanceof Error ? error.message : "Blender batch is invalid"; }
    }
    actor.addEventListener("change", actorChanged);
    inspect.addEventListener("click", inspectAsset);
    load.addEventListener("click", loadPool);
    advance.addEventListener("click", advanceRace);
    exportProfile.addEventListener("click", copyProfile);
    reject.addEventListener("click", rejectCandidate);
    copyId.addEventListener("click", copyAssetId);
    queueJobs.addEventListener("click", enqueue);
    showRace();
    void inspectAsset();
    const facade: BlenderPoolWorkbenchUi = Object.freeze({ root, status, destroy: () => {
            if (destroyed)
                return;
            destroyed = true;
            actor.removeEventListener("change", actorChanged);
            inspect.removeEventListener("click", inspectAsset);
            load.removeEventListener("click", loadPool);
            advance.removeEventListener("click", advanceRace);
            exportProfile.removeEventListener("click", copyProfile);
            reject.removeEventListener("click", rejectCandidate);
            copyId.removeEventListener("click", copyAssetId);
            queueJobs.removeEventListener("click", enqueue);
            const value = states.get(facade); if (value !== undefined) destroyBlenderRoundtripQueue(value.queue);
            states.delete(facade);
            root.remove();
        } });
    const compatibility = inspectBlenderCompatibility(false, null);
    compatibilityOutput.textContent = compatibility.message;
    root.dataset["qualification"] = compatibility.qualification;
    states.set(facade, { publisher: null, racePublisher: null, queue: createBlenderRoundtripQueue(), compatibility,
        compatibilityOutput, history });
    return facade;
}
/** AX-APP-468 */
export function destroyBlenderPoolWorkbenchUi(owner: BlenderPoolWorkbenchUi): void { owner.destroy(); }
/** AX-APP-469 */
export function setBlenderPoolWorkbenchPublisher(owner: BlenderPoolWorkbenchUi, publisher: (() => Promise<void>) | null): void {
    const state = states.get(owner);
    if (state === undefined)
        throw new Error("Blender pool workbench is unavailable");
    state.publisher = publisher;
}
/** AX-APP-470 */
export function setBlenderPoolRacePublisher(owner: BlenderPoolWorkbenchUi, publisher: ((value: PoolRaceSnapshot) => void) | null): void {
    const state = states.get(owner);
    if (state === undefined)
        throw new Error("Blender pool workbench is unavailable");
    state.racePublisher = publisher;
}
/** AX-APP-595 */
export function setBlenderWorkbenchCompatibility(owner: BlenderPoolWorkbenchUi, available: boolean, version: string | null): void {
    const state = states.get(owner); if (state === undefined) throw new Error("Blender pool workbench is unavailable");
    state.compatibility = inspectBlenderCompatibility(available, version);
    state.compatibilityOutput.textContent = state.compatibility.message;
    owner.root.dataset["qualification"] = state.compatibility.qualification;
}
/** AX-APP-596 */
export function copyBlenderWorkbenchTaskHistory(owner: BlenderPoolWorkbenchUi) {
    const state = states.get(owner); if (state === undefined) throw new Error("Blender pool workbench is unavailable");
    return copyBlenderRoundtripHistory(state.queue);
}
/** AX-APP-614 */
export function setBlenderWorkbenchInstallation(owner: BlenderPoolWorkbenchUi, probe: BlenderInstallationProbe): void {
    const state = states.get(owner); if (state === undefined) throw new Error("Blender pool workbench is unavailable");
    state.compatibility = resolveBlenderCompatibility(probe); state.compatibilityOutput.textContent = state.compatibility.message;
    owner.root.dataset["qualification"] = state.compatibility.qualification;
}
/** AX-APP-615 */
export function inspectBlenderWorkbenchCompatibility(owner: BlenderPoolWorkbenchUi): BlenderCompatibilityLane {
    const state = states.get(owner); if (state === undefined) throw new Error("Blender pool workbench is unavailable");
    return Object.freeze({ ...state.compatibility, supportedOperations: Object.freeze([...state.compatibility.supportedOperations]) });
}
