import { composeTerrainBrushEdits } from "../terrain/terrain-brush.ts";
import { commitTerrainAuthoringStroke,
createTerrainAuthoringSession, destroyTerrainAuthoringSession, undoTerrainAuthoringStroke } from "../terrain/terrain-authoring-session.ts";
import type { TerrainEdit } from "../terrain/terrain-world.ts";
import { compileProceduralTerrainGraph, destroyProceduralTerrainGraph, evaluateProceduralTerrainGraph, copyProceduralTerrainGraphDefinition,
type ProceduralTerrainGraph, type ProceduralTerrainGraphDefinition } from "../terrain/procedural-terrain-graph.ts";
import { compileProceduralBiomeGraph, destroyProceduralBiomeGraph, writeProceduralBiomePixel,
copyProceduralBiomeGraphDefinition, type ProceduralBiomeGraph, type ProceduralBiomeGraphDefinition } from "../terrain/procedural-biome-graph.ts";
export interface TerrainBrushUi {
    readonly closed: boolean;
}
export type TerrainBrushPublisher = (edits: readonly Readonly<TerrainEdit>[]) => Promise<void>;
export type TerrainGraphPublisher = (terrain: ProceduralTerrainGraphDefinition, biome: ProceduralBiomeGraphDefinition) => Promise<void>;
export type TerrainBrushCommand = Readonly<{
    readonly mode: "sculpt" | "flatten" | "smooth";
    readonly x: number;
    readonly z: number;
    readonly radius: number;
    readonly strength: number;
}> | Readonly<{
    readonly mode: "biome";
    readonly biomeId: string;
    readonly x: number;
    readonly z: number;
    readonly weight: number;
}>;
export interface TerrainBrushCommandReceipt {
    readonly kind: "height" | "biome";
    readonly generation: number;
    readonly dirtyChunks: readonly string[];
    readonly sampleCount: number;
    readonly previewPublished: boolean;
}
export interface TerrainGraphCommandReceipt {
    readonly generation: number;
    readonly terrainNodeCount: number;
    readonly biomeLayerCount: number;
    readonly projectPublished: boolean;
}
interface State {
    ports: Map<string, HTMLElement>;
    apply: EventListener;
    undo: EventListener;
    previewGraph: EventListener;
    applyDocument: EventListener;
    bake: EventListener;
    session: ReturnType<typeof createTerrainAuthoringSession>;
    graph: ProceduralTerrainGraph;
    biomeGraph: ProceduralBiomeGraph;
    biomePixel: Uint8Array;
    publisher: TerrainBrushPublisher | null;
    graphPublisher: TerrainGraphPublisher | null;
    closed: boolean;
}
const states = new WeakMap<TerrainBrushUi, State>();
function render(state: State, generation: number, dirty: readonly string[]): void {
    const canvas = state.ports.get("preview") as HTMLCanvasElement;
    const context = canvas.getContext("2d")!;
    context.fillStyle = "#03070b";
    context.fillRect(0, 0, 256, 256);
    for (let previewZ = 0; previewZ < 32; previewZ += 1) {
        for (let previewX = 0; previewX < 32; previewX += 1) {
            const height = evaluateProceduralTerrainGraph(state.graph, previewX * 4 - 64, previewZ * 4 - 64);
            const east = evaluateProceduralTerrainGraph(state.graph, previewX * 4 - 60, previewZ * 4 - 64);
            const south = evaluateProceduralTerrainGraph(state.graph, previewX * 4 - 64, previewZ * 4 - 60);
            const slope = Math.min(16000, Math.round(Math.hypot(east - height, south - height) / 4));
            writeProceduralBiomePixel(state.biomeGraph, previewX, previewZ, height, slope, state.biomePixel, 0);
            context.fillStyle = `rgb(${state.biomePixel[0]},${state.biomePixel[1]},${state.biomePixel[2]})`;
            context.fillRect(previewX * 8, previewZ * 8, 8, 8);
        }
    }
    context.strokeStyle = "#67d9ff";
    context.lineWidth = 2;
    const x = Number((state.ports.get("x") as HTMLInputElement).value);
    const z = Number((state.ports.get("z") as HTMLInputElement).value);
    const radius = Number((state.ports.get("radius") as HTMLInputElement).value);
    context.beginPath();
    context.arc(128 + x % 96, 128 + z % 96, Math.max(3, Math.min(96, radius)), 0, Math.PI * 2);
    context.stroke();
    (state.ports.get("status") as HTMLOutputElement).textContent =
        `Generation ${generation} · ${dirty.length} dirty chunk(s)`;
}
/** AX-APP-208 */
export function initializeTerrainBrushUi(root: Document): TerrainBrushUi {
    const names = ["preview", "mode", "biome", "x", "z", "radius", "strength", "seed", "period", "amplitude",
        "graph-document", "biome-document", "preview-graph", "apply-document", "bake", "apply", "undo", "status"];
    const ports = new Map(names.map(name => [name, root.getElementById(`terrain-brush-${name}`)!]));
    if ([...ports.values()].some(port => !(port instanceof HTMLElement)))
        throw new Error("terrain brush UI ports are invalid");
    const session = createTerrainAuthoringSession(16, 256);
    const state = {} as State;
    let facade: TerrainBrushUi;
    state.ports = ports;
    state.session = session;
    state.graph = compileProceduralTerrainGraph(Object.freeze({
        seed: 17,
        output: "sum",
        nodes: Object.freeze([
            Object.freeze({ id: "base", kind: "noise", period: 32, amplitudeMillimetres: 12000 }),
            Object.freeze({ id: "detail", kind: "noise", period: 4, amplitudeMillimetres: 800 }),
            Object.freeze({ id: "sum", kind: "add", a: "base", b: "detail" })
        ])
    }));
    state.biomeGraph = compileProceduralBiomeGraph(Object.freeze({ seed: 23, layers: Object.freeze([
            Object.freeze({ id: "sand", minHeightMillimetres: -10000000, maxHeightMillimetres: 1000,
                fadeMillimetres: 2000, maxSlopePermille: 700, tint: Object.freeze([176, 150, 91] as const) }),
            Object.freeze({ id: "grass", minHeightMillimetres: -1000, maxHeightMillimetres: 9000,
                fadeMillimetres: 2500, maxSlopePermille: 550, tint: Object.freeze([48, 112, 61] as const) }),
            Object.freeze({ id: "rock", minHeightMillimetres: 4000, maxHeightMillimetres: 10000000,
                fadeMillimetres: 3000, maxSlopePermille: 4000, tint: Object.freeze([110, 116, 121] as const) })
        ]) }));
    state.biomePixel = new Uint8Array(4);
    state.publisher = null;
    state.graphPublisher = null;
    state.closed = false;
    (ports.get("graph-document") as HTMLTextAreaElement).value = JSON.stringify(copyProceduralTerrainGraphDefinition(state.graph), null, 2);
    (ports.get("biome-document") as HTMLTextAreaElement).value = JSON.stringify(copyProceduralBiomeGraphDefinition(state.biomeGraph), null, 2);
    state.apply = (() => {
        try {
            const mode = (ports.get("mode") as HTMLSelectElement).value;
            const x = (ports.get("x") as HTMLInputElement).valueAsNumber;
            const z = (ports.get("z") as HTMLInputElement).valueAsNumber;
            const radius = (ports.get("radius") as HTMLInputElement).valueAsNumber;
            const strength = (ports.get("strength") as HTMLInputElement).valueAsNumber;
            const command: TerrainBrushCommand = mode === "biome" ? Object.freeze({ mode, x, z,
                biomeId: (ports.get("biome") as HTMLInputElement).value,
                weight: Math.max(0, Math.min(255, Math.round(strength))) }) : Object.freeze({
                mode: mode as "sculpt" | "flatten" | "smooth", x, z, radius, strength
            });
            void applyTerrainBrushCommand(facade, command).catch(error => {
                (ports.get("status") as HTMLOutputElement).textContent = error instanceof Error
                    ? `Stroke failed: ${error.message}` : "Stroke failed";
            });
        }
        catch (error) {
            (ports.get("status") as HTMLOutputElement).textContent = error instanceof Error
                ? error.message : "Stroke failed";
        }
    }) as EventListener;
    state.undo = (() => {
        const receipt = undoTerrainAuthoringStroke(session);
        if (receipt !== null)
            render(state, receipt.generation, receipt.dirtyChunks);
    }) as EventListener;
    state.previewGraph = (() => {
        try {
            const candidate = compileProceduralTerrainGraph(Object.freeze({
                seed: (ports.get("seed") as HTMLInputElement).valueAsNumber,
                output: "height",
                nodes: Object.freeze([Object.freeze({
                        id: "height",
                        kind: "noise",
                        period: (ports.get("period") as HTMLInputElement).valueAsNumber,
                        amplitudeMillimetres: (ports.get("amplitude") as HTMLInputElement).valueAsNumber
                    })])
            }));
            const prior = state.graph;
            state.graph = candidate;
            destroyProceduralTerrainGraph(prior);
            (ports.get("graph-document") as HTMLTextAreaElement).value = JSON.stringify(copyProceduralTerrainGraphDefinition(state.graph), null, 2);
            render(state, session.generation, Object.freeze([]));
            (ports.get("status") as HTMLOutputElement).textContent = "Procedural preview updated; terrain unchanged.";
            if (state.graphPublisher !== null)
                void state.graphPublisher(copyProceduralTerrainGraphDefinition(state.graph), copyProceduralBiomeGraphDefinition(state.biomeGraph)).then(() => {
                    (ports.get("status") as HTMLOutputElement).textContent = "Procedural graph saved to project.";
                }, error => {
                    (ports.get("status") as HTMLOutputElement).textContent = error instanceof Error
                        ? `Procedural preview active; save failed: ${error.message}` : "Procedural preview active; save failed";
                });
        }
        catch (error) {
            (ports.get("status") as HTMLOutputElement).textContent = error instanceof Error
                ? error.message : "Procedural preview failed";
        }
    }) as EventListener;
    state.applyDocument = (() => {
        try {
            const terrain = JSON.parse((ports.get("graph-document") as HTMLTextAreaElement).value) as ProceduralTerrainGraphDefinition,
            biome = JSON.parse((ports.get("biome-document") as HTMLTextAreaElement).value) as ProceduralBiomeGraphDefinition;
            void publishTerrainGraphCommand(facade, terrain, biome).then(receipt => {
                (ports.get("status") as HTMLOutputElement).textContent = receipt.projectPublished
                    ? "Graph documents applied and saved." : "Graph documents applied to preview.";
            }, error => {
                (ports.get("status") as HTMLOutputElement).textContent = error instanceof Error
                    ? `Graph documents rejected: ${error.message}` : "Graph documents rejected";
            });
        }
        catch (error) {
            (ports.get("status") as HTMLOutputElement).textContent = error instanceof Error
                ? `Graph documents rejected: ${error.message}` : "Graph documents rejected";
        }
    }) as EventListener;
    state.bake = (() => {
        try {
            const edits: TerrainEdit[] = [];
            for (let globalZ = -64; globalZ <= 64; globalZ += 4) {
                for (let globalX = -64; globalX <= 64; globalX += 4) {
                    const deltaMillimetres = evaluateProceduralTerrainGraph(state.graph, globalX, globalZ);
                    if (deltaMillimetres !== 0)
                        edits.push(Object.freeze({ globalX, globalZ, deltaMillimetres }));
                }
            }
            const frozenEdits = Object.freeze(edits);
            const receipt = commitTerrainAuthoringStroke(session, Object.freeze({ kind: "height", edits: frozenEdits }));
            render(state, receipt.generation, receipt.dirtyChunks);
            if (state.publisher !== null) {
                void state.publisher(frozenEdits).catch(error => {
                    (ports.get("status") as HTMLOutputElement).textContent = error instanceof Error
                        ? `Bake committed; 3D preview failed: ${error.message}` : "Bake committed; 3D preview failed";
                });
            }
        }
        catch (error) {
            (ports.get("status") as HTMLOutputElement).textContent = error instanceof Error
                ? error.message : "Procedural bake failed";
        }
    }) as EventListener;
    ports.get("apply")!.addEventListener("click", state.apply);
    ports.get("undo")!.addEventListener("click", state.undo);
    ports.get("preview-graph")!.addEventListener("click", state.previewGraph);
    ports.get("apply-document")!.addEventListener("click", state.applyDocument);
    ports.get("bake")!.addEventListener("click", state.bake);
    facade = Object.freeze(Object.defineProperties({}, {
        closed: { enumerable: true, get: () => state.closed }
    })) as TerrainBrushUi;
    states.set(facade, state);
    render(state, 0, Object.freeze([]));
    return facade;
}
/** AX-APP-211 */
export function setTerrainBrushPublisher(ui: TerrainBrushUi, publisher: TerrainBrushPublisher | null): void {
    const state = states.get(ui);
    if (state === undefined || !Object.isFrozen(ui))
        throw new TypeError("terrain brush UI is foreign");
    if (state.closed)
        throw new Error("terrain brush UI is closed");
    if (publisher !== null && typeof publisher !== "function")
        throw new TypeError("terrain publisher is invalid");
    state.publisher = publisher;
}
/** AX-APP-383 */
export function setTerrainGraphPublisher(ui: TerrainBrushUi, publisher: TerrainGraphPublisher | null): void {
    const state = states.get(ui);
    if (state === undefined || !Object.isFrozen(ui) || state.closed)
        throw new TypeError("terrain graph UI is unavailable");
    if (publisher !== null && typeof publisher !== "function")
        throw new TypeError("terrain graph publisher is invalid");
    state.graphPublisher = publisher;
}
/** AX-APP-432 */
export async function applyTerrainBrushCommand(ui: TerrainBrushUi, command: TerrainBrushCommand): Promise<TerrainBrushCommandReceipt> {
    const state = states.get(ui);
    if (state === undefined || !Object.isFrozen(ui) || state.closed || !Object.isFrozen(command))
        throw new TypeError("terrain brush command is unavailable");
    let edits: readonly Readonly<TerrainEdit>[] | null = null;
    const receipt = command.mode === "biome" ? commitTerrainAuthoringStroke(state.session, Object.freeze({ kind: "biome",
        biomeId: command.biomeId, samples: Object.freeze([Object.freeze({ globalX: command.x, globalZ: command.z,
                weight: command.weight })]) })) : commitTerrainAuthoringStroke(state.session, Object.freeze({ kind: "height",
        edits: edits = composeTerrainBrushEdits(Object.freeze({ mode: command.mode, centerX: command.x, centerZ: command.z,
            radius: command.radius, strength: command.strength, targetMillimetres: Math.round(command.strength) }), () => 0) }));
    render(state, receipt.generation, receipt.dirtyChunks);
    const previewPublished = edits !== null && state.publisher !== null;
    if (previewPublished)
        await state.publisher!(edits!);
    return Object.freeze({ kind: receipt.kind, generation: receipt.generation, dirtyChunks: receipt.dirtyChunks,
        sampleCount: command.mode === "biome" ? 1 : edits!.length, previewPublished });
}
/** AX-APP-433 */
export async function publishTerrainGraphCommand(ui:
TerrainBrushUi, terrain: ProceduralTerrainGraphDefinition, biome: ProceduralBiomeGraphDefinition): Promise<TerrainGraphCommandReceipt> {
    replaceTerrainBrushGraphs(ui, terrain, biome);
    const state = states.get(ui)!;
    const terrainCopy = copyProceduralTerrainGraphDefinition(state
        .graph), biomeCopy = copyProceduralBiomeGraphDefinition(state.biomeGraph), projectPublished = state.graphPublisher !== null;
    if (projectPublished)
        await state.graphPublisher!(terrainCopy, biomeCopy);
    return Object.freeze({ generation: state.session.generation, terrainNodeCount: terrainCopy.nodes.length,
        biomeLayerCount: biomeCopy.layers.length, projectPublished });
}
/** AX-APP-384 */
export function replaceTerrainBrushGraphs(ui: TerrainBrushUi, terrain: ProceduralTerrainGraphDefinition, biome: ProceduralBiomeGraphDefinition): void {
    const state = states.get(ui);
    if (state === undefined || !Object.isFrozen(ui) || state.closed)
        throw new TypeError("terrain graph UI is unavailable");
    const terrainCandidate = compileProceduralTerrainGraph(terrain);
    let biomeCandidate: ProceduralBiomeGraph;
    try {
        biomeCandidate = compileProceduralBiomeGraph(biome);
    }
    catch (error) {
        destroyProceduralTerrainGraph(terrainCandidate);
        throw error;
    }
    const priorTerrain = state.graph, priorBiome = state.biomeGraph;
    state.graph = terrainCandidate;
    state.biomeGraph = biomeCandidate;
    destroyProceduralTerrainGraph(priorTerrain);
    destroyProceduralBiomeGraph(priorBiome);
    (state.ports.get("graph-document") as HTMLTextAreaElement).value = JSON.stringify(copyProceduralTerrainGraphDefinition(state.graph), null, 2);
    (state.ports.get("biome-document") as HTMLTextAreaElement).value = JSON.stringify(copyProceduralBiomeGraphDefinition(state.biomeGraph), null, 2);
    render(state, state.session.generation, Object.freeze([]));
}
/** AX-APP-209 */
export function destroyTerrainBrushUi(ui: TerrainBrushUi): void {
    const state = states.get(ui);
    if (state === undefined || !Object.isFrozen(ui))
        throw new TypeError("terrain brush UI is foreign");
    if (state.closed)
        return;
    state.ports.get("apply")!.removeEventListener("click", state.apply);
    state.ports.get("undo")!.removeEventListener("click", state.undo);
    state.ports.get("preview-graph")!.removeEventListener("click", state.previewGraph);
    state.ports.get("apply-document")!.removeEventListener("click", state.applyDocument);
    state.ports.get("bake")!.removeEventListener("click", state.bake);
    state.publisher = null;
    state.graphPublisher = null;
    destroyProceduralTerrainGraph(state.graph);
    destroyProceduralBiomeGraph(state.biomeGraph);
    destroyTerrainAuthoringSession(state.session);
    state.ports.clear();
    state.closed = true;
}
