import { applyTerrainChunkBiomeMaterial,
createTerrainChunkCollision, createTerrainChunkScene, destroyTerrainChunkScene, type TerrainChunkScene } from "../terrain/terrain-scene.ts";
import { compileProceduralBiomeGraph,
destroyProceduralBiomeGraph, type ProceduralBiomeGraph, type ProceduralBiomeGraphDefinition } from "../terrain/procedural-biome-graph.ts";
import { allocateTerrainChunk, applyTerrainEdits, createTerrainWorld, destroyTerrainWorld, type TerrainWorld } from "../terrain/terrain-world.ts";
import { destroyStaticTriangleCollision, type StaticTriangleCollision } from "../physics/static-triangle-collision.ts";
import { createTerrainLodSelector,
destroyTerrainLodSelector, updateTerrainLodBlocks, writeActiveTerrainLodBlocks, type TerrainLodSelector } from "../terrain/terrain-lod.ts";
export interface OutdoorTerrainIntegration {
    readonly generation: number;
    readonly closed: boolean;
}
export type OutdoorTerrainPreviewPublisher = (product: TerrainChunkScene) => void | Promise<void>;
interface Authority {
    world: TerrainWorld;
    handle: number;
    collision: StaticTriangleCollision;
}
interface State {
    world: TerrainWorld | null;
    handle: number;
    collision: StaticTriangleCollision | null;
    status: HTMLOutputElement | null;
    buttons: HTMLButtonElement[] | null;
    listeners: EventListener[] | null;
    publisher: OutdoorTerrainPreviewPublisher | null;
    lod: TerrainLodSelector | null;
    lodOutput: Uint32Array | null;
    biomeGraph: ProceduralBiomeGraph | null;
    operation: number;
    pending: boolean;
    generation: number;
    closed: boolean;
}
const states = new WeakMap<OutdoorTerrainIntegration, State>();
function createOutdoorAuthority(): Authority {
    const world = createTerrainWorld(Object.freeze({ seed: 0xa71029, resolution: 33, spacing: 10,
        chunkCapacity: 1, editCapacity: 4096 }));
    try {
        const handle = allocateTerrainChunk(world, 0, 0), collision = createTerrainChunkCollision(world, handle);
        return { world, handle, collision };
    }
    catch (error) {
        destroyTerrainWorld(world);
        throw error;
    }
}
function requireOutdoorIntegration(owner: OutdoorTerrainIntegration): State {
    const state = states.get(owner);
    if (state === undefined || state.closed
        || state.world === null || state.status === null || state.publisher === null || !Object.isFrozen(owner))
        throw new TypeError("outdoor terrain integration is closed or foreign");
    return state;
}
async function publishOutdoorCandidate(state: State): Promise<void> {
    if (state.pending)
        throw new Error("outdoor terrain preview is already pending");
    updateTerrainLodBlocks(state.lod!, Object.freeze([Object.freeze({ block: 0, geometricError: 1, distance: 400 })]));
    if (writeActiveTerrainLodBlocks(state.lod!, state.lodOutput!) !== 1)
        throw new Error("outdoor terrain preview is outside the LOD budget");
    const operation = ++state.operation, product = createTerrainChunkScene(state.world!, state.handle);
    applyTerrainChunkBiomeMaterial(product, state.world!, state.handle, state.biomeGraph!);
    state.pending = true;
    try {
        await state.publisher!(product);
        if (state.closed || operation !== state.operation)
            throw new Error("outdoor terrain preview was superseded");
        state.status!.textContent = `Terrain preview published · ${product.triangleCount.toLocaleString()} triangles · `
            + `${((state.world!.byteLength + state.collision!.byteLength) / 1048576).toFixed(2)} MiB CPU+collision · LOD 1/1`;
        state.generation += 1;
    }
    catch (error) {
        state.status!.textContent = `Terrain preview failed: ${error instanceof Error ? error.message : "unknown error"}`;
        throw error;
    }
    finally {
        destroyTerrainChunkScene(product);
        if (!state.closed && operation === state.operation)
            state.pending = false;
    }
}
/** AX-APP-118 */
export function initializeOutdoorTerrainIntegration(root: Document, publisher: OutdoorTerrainPreviewPublisher): OutdoorTerrainIntegration {
    const status = root.querySelector("#outdoor-terrain-status"), buttons = ["#outdoor-terrain-preview", "#outdoor-terrain-raise",
        "#outdoor-terrain-lower", "#outdoor-terrain-reset"].map(selector => root.querySelector(selector));
    if (!(status instanceof HTMLOutputElement)
        || buttons.some(button => !(button instanceof HTMLButtonElement)) || typeof publisher !== "function")
        throw new TypeError("outdoor terrain integration input is invalid");
    const authority = createOutdoorAuthority();
    let state: State;
    const actions = [() => previewOutdoorTerrain(owner), () => editOutdoorTerrain(owner,
    1000), () => editOutdoorTerrain(owner, -1000), async () => resetOutdoorTerrain(owner)], listeners = actions.map(action => (() => {
        void action().catch(error => {
            status.textContent =
                `Terrain action failed: ${error instanceof Error ? error.message : "unknown error"}`;
        });
    }) as EventListener), facade = Object.freeze(Object.defineProperties({}, { generation: { enumerable: true, get: () => state.generation },
        closed: { enumerable: true, get: () => state.closed } })) as OutdoorTerrainIntegration, owner = facade;
    let lod: TerrainLodSelector;
    try {
        lod = createTerrainLodSelector(Object.freeze({ capacity: 1, viewportScale: 800, thresholdPixels: 1,
            hysteresisRatio: .1 }));
    }
    catch (error) {
        destroyStaticTriangleCollision(authority.collision);
        destroyTerrainWorld(authority.world);
        throw error;
    }
    const biomeGraph = compileProceduralBiomeGraph(Object.freeze({ seed: 23, layers: Object.freeze([
            Object.freeze({ id: "sand", minHeightMillimetres: -10000000, maxHeightMillimetres: 1000,
                fadeMillimetres: 2000, maxSlopePermille: 700, tint: Object.freeze([176, 150, 91] as const) }),
            Object.freeze({ id: "grass", minHeightMillimetres: -1000, maxHeightMillimetres: 9000,
                fadeMillimetres: 2500, maxSlopePermille: 550, tint: Object.freeze([48, 112, 61] as const) }),
            Object.freeze({ id: "rock", minHeightMillimetres: 4000, maxHeightMillimetres: 10000000,
                fadeMillimetres: 3000, maxSlopePermille: 4000, tint: Object.freeze([110, 116, 121] as const) })
        ]) }));
    state = { ...authority,
        status, buttons: buttons as HTMLButtonElement[], listeners, publisher, lod, lodOutput: new Uint32Array(1), operation: 0, pending: false,
        biomeGraph, generation: 0, closed: false };
    states.set(owner, state);
    for (let index = 0; index < buttons.length; index += 1)
        buttons[index]!.addEventListener("click", listeners[index]!);
    status.textContent = "Outdoor terrain ready.";
    return owner;
}
/** AX-APP-119 */
export async function previewOutdoorTerrain(owner:
OutdoorTerrainIntegration): Promise<void> { await publishOutdoorCandidate(requireOutdoorIntegration(owner)); }
/** AX-APP-120 */
export async function editOutdoorTerrain(owner: OutdoorTerrainIntegration, deltaMillimetres: number): Promise<void> {
    const state = requireOutdoorIntegration(owner);
    if (!Number.isInteger(deltaMillimetres) || deltaMillimetres === 0 || deltaMillimetres < -10000 || deltaMillimetres > 10000)
        throw new RangeError("outdoor terrain edit delta is invalid");
    applyTerrainEdits(state.world!, Object.freeze([
        Object.freeze({ globalX: 16, globalZ: 16, deltaMillimetres })
    ]));
    const collision = createTerrainChunkCollision(state.world!, state.handle), prior = state.collision!;
    state.collision = collision;
    destroyStaticTriangleCollision(prior);
    state.generation += 1;
    await publishOutdoorCandidate(state);
}
/** AX-APP-210 */
export async function applyOutdoorTerrainStroke(owner:
OutdoorTerrainIntegration, edits: readonly Readonly<import("../terrain/terrain-world.ts").TerrainEdit>[]): Promise<void> {
    const state = requireOutdoorIntegration(owner);
    if (!Array.isArray(edits) || !Object.isFrozen(edits) || edits.length < 1 || edits.length > 65536)
        throw new RangeError("outdoor terrain stroke is invalid");
    applyTerrainEdits(state.world!, edits);
    const collision = createTerrainChunkCollision(state.world!, state.handle), prior = state.collision!;
    state.collision = collision;
    destroyStaticTriangleCollision(prior);
    state.generation += 1;
    await publishOutdoorCandidate(state);
}
/** AX-APP-385 */
export function replaceOutdoorTerrainBiomeGraph(owner: OutdoorTerrainIntegration, definition: ProceduralBiomeGraphDefinition): void {
    const state = requireOutdoorIntegration(owner), candidate = compileProceduralBiomeGraph(definition), prior = state.biomeGraph!;
    state.biomeGraph = candidate;
    destroyProceduralBiomeGraph(prior);
    state.generation += 1;
    state.status!.textContent = "Terrain biome material updated; preview to publish.";
}
/** AX-APP-121 */
export function resetOutdoorTerrain(owner: OutdoorTerrainIntegration): void {
    const state = requireOutdoorIntegration(owner), candidate = createOutdoorAuthority(), prior = state.world!, priorCollision = state.collision!;
    state.operation += 1;
    state.world = candidate.world;
    state.handle = candidate.handle;
    state.collision = candidate.collision;
    state.pending = false;
    state.generation += 1;
    state.status!.textContent = "Outdoor terrain reset.";
    destroyStaticTriangleCollision(priorCollision);
    destroyTerrainWorld(prior);
}
/** AX-APP-122 */
export function destroyOutdoorTerrainIntegration(owner: OutdoorTerrainIntegration): void {
    const state = states.get(owner);
    if (state === undefined || !Object.isFrozen(owner))
        throw new TypeError("outdoor terrain integration is foreign");
    if (state.closed)
        return;
    state.operation += 1;
    for (let index = 0; index < state.buttons!.length; index += 1)
        state.buttons![index]!.removeEventListener("click", state.listeners![index]!);
    destroyTerrainLodSelector(state.lod!);
    destroyProceduralBiomeGraph(state.biomeGraph!);
    destroyStaticTriangleCollision(state.collision!);
    destroyTerrainWorld(state.world!);
    state.world = null;
    state.collision = null;
    state.lod = null;
    state.biomeGraph = null;
    state.lodOutput = null;
    state.status = null;
    state.buttons = null;
    state.listeners = null;
    state.publisher = null;
    state.pending = false;
    state.closed = true;
}
