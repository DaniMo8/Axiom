import { parseGlb, parseGltfScene } from "../assets/glb-scene.ts";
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
    root.dataset["layoutDisclosure"] = "blender-pool";
    const summary = documentValue.createElement("summary");
    summary.textContent = "Blender pool workbench";
    root.append(summary);
    const status = documentValue.createElement("output");
    status.setAttribute("role", "status");
    status.textContent = "Inspecting pool asset…";
    const actor = documentValue.createElement("select");
    actor.setAttribute("aria-label", "Pool swimmer");
    for (const id of [1, 2, 3]) {
        const option = documentValue.createElement("option");
        option.value = String(id);
        option.textContent = `Swimmer ${id}`;
        actor.append(option);
    }
    const inspect = button(documentValue, "Inspect GLB"), load = button(documentValue,
    "Load pool in Axiom"), advance = button(documentValue, "Advance presentation"), exportProfile = button(documentValue, "Copy export profile");
    const record = documentValue.createElement("pre");
    record.className = "blender-pool-inspector";
    root.append(status, actor, inspect, load, advance, exportProfile, record);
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
    actor.addEventListener("change", actorChanged);
    inspect.addEventListener("click", inspectAsset);
    load.addEventListener("click", loadPool);
    advance.addEventListener("click", advanceRace);
    exportProfile.addEventListener("click", copyProfile);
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
            states.delete(facade);
            root.remove();
        } });
    states.set(facade, { publisher: null, racePublisher: null });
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
