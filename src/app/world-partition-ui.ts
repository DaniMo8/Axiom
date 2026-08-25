import { compileWorldPartition, destroyWorldPartition, queryWorldPartitionCells, type WorldPartition } from "../world/world-partition.ts";
import { composeWorldPartitionPortals, paintWorldPartitionLayer } from "../world/world-partition-authoring.ts";
import type { WorldPartitionDefinition, WorldPartitionQuery } from "../world/world-partition.ts";
export interface WorldPartitionUi {
    readonly closed: boolean;
}
export interface WorldPartitionPreviewReceipt {
    readonly cellCount: number;
    readonly streamingCellIds: readonly string[];
    readonly saturated: boolean;
    readonly runtimeGeneration: number;
}
export interface WorldPartitionRuntimeReceipt {
    readonly generation: number;
    readonly acquiredCellIds: readonly string[];
    readonly releasedCellIds: readonly string[];
    readonly activeCellIds: readonly string[];
}
export interface WorldPartitionPortalReceipt {
    readonly portalId: string;
    readonly fromCellId: string;
    readonly toCellId: string;
    readonly connectedCellCount: number;
    readonly directedEdgeCount: number;
    readonly runtimeGeneration: number;
}
interface State {
    inputs: HTMLInputElement[];
    button: HTMLButtonElement | null;
    paintButton: HTMLButtonElement | null;
    paintLayer: HTMLSelectElement | null;
    portalButton: HTMLButtonElement | null;
    portalFrom: HTMLInputElement | null;
    portalTo: HTMLInputElement | null;
    status: HTMLOutputElement | null;
    canvas: HTMLCanvasElement | null;
    context: CanvasRenderingContext2D | null;
    listener: EventListener;
    portalListener: EventListener;
    definition: WorldPartitionDefinition | null;
    partition: WorldPartition | null;
    activeCells: Set<string>;
    runtimeGeneration: number;
    closed: boolean;
}
const states = new WeakMap<WorldPartitionUi, State>();
function candidateDefinition(inputs: HTMLInputElement[]) {
    const [extent, size] = inputs.map(input => input.valueAsNumber), count = Math.ceil(extent! * 2 / size!);
    if (!Number.isFinite(extent) || !Number.isFinite(size) || extent! < 10 || extent! > 100000 || size! < 1 || size! > 10000
        || count < 1 || count * count > 4096)
        throw new RangeError("Partition grid must contain 1–4096 cells");
    const layers = Object.freeze([Object.freeze({ id: "gameplay", enabled: inputs[6]!.checked }),
        Object.freeze({ id: "visual", enabled: inputs[7]!.checked })]), enabled = layers.filter(layer => layer.enabled);
    if (enabled.length === 0)
        throw new RangeError("Enable at least one data layer");
    const cells = [];
    for (let z = 0; z < count; z += 1)
        for (let x = 0; x < count; x += 1) {
            const minimumX = -extent! + x * size!, minimumZ = -extent! + z * size!;
            cells.push(Object.freeze({ id: `cell.${z}.${x}`, minimumX, minimumZ,
                maximumX: Math.min(extent!, minimumX + size!), maximumZ: Math.min(extent!, minimumZ + size!),
                layerId: enabled[(x + z) % enabled.length]!.id, entityIds: Object.freeze([]) }));
        }
    return Object.freeze({ originX: 0, originZ: 0, bounds: Object.freeze({ minimumX: -extent!, minimumZ: -extent!, maximumX: extent!,
            maximumZ: extent! }), layers, cells: Object.freeze(cells) });
}
/** AX-APP-206 */
export function initializeWorldPartitionUi(root: Document): WorldPartitionUi {
    const ids = ["partition-extent", "partition-cell-size",
        "partition-focus-x", "partition-focus-z", "partition-radius", "partition-cell-budget", "partition-layer-gameplay",
        "partition-layer-visual"], inputs = ids.map(id => root.getElementById(id)), button = root.getElementById("partition-preview"),
        paintButton = root.getElementById("partition-paint"), paintLayer = root.getElementById("partition-paint-layer"),
        portalButton = root.getElementById("partition-portal"), portalFrom = root.getElementById("partition-portal-from"),
        portalTo = root.getElementById("partition-portal-to"), canvas = root.getElementById("partition-portal-preview"),
        context = canvas instanceof HTMLCanvasElement ? canvas.getContext("2d") : null, status = root.getElementById("partition-status");
    if (inputs.some(input => !(input instanceof HTMLInputElement)) || !(button instanceof HTMLButtonElement)
        || !(paintButton instanceof HTMLButtonElement) || !(paintLayer instanceof HTMLSelectElement)
        || !(portalButton instanceof HTMLButtonElement) || !(portalFrom instanceof HTMLInputElement)
        || !(portalTo instanceof HTMLInputElement) || !(canvas instanceof HTMLCanvasElement) || context === null
        || !(status instanceof HTMLOutputElement))
        throw new Error("World partition UI ports are invalid");
    let facade: WorldPartitionUi;
    const state = {} as State;
    state.inputs = inputs as HTMLInputElement[];
    state.button = button;
    state.paintButton = paintButton;
    state.paintLayer = paintLayer;
    state.portalButton = portalButton;
    state.portalFrom = portalFrom;
    state.portalTo = portalTo;
    state.status = status;
    state.canvas = canvas;
    state.context = context;
    state.activeCells = new Set();
    state.runtimeGeneration = 0;
    state.partition = null;
    state.definition = null;
    state.closed = false;
    state.listener = ((event: Event) => {
        try {
            const base = candidateDefinition(state.inputs), definition = event.currentTarget === state.paintButton
                ? paintWorldPartitionLayer(base, state.inputs[2]!.valueAsNumber, state.inputs[3]!.valueAsNumber,
                state.inputs[4]!.valueAsNumber, state.paintLayer!.value) : base, query = Object.freeze({ focusX: state.inputs[2]!.valueAsNumber,
                focusZ: state.inputs[3]!.valueAsNumber, radius: state.inputs[4]!.valueAsNumber,
                layerIds: Object.freeze(state.inputs.slice(6).filter(input => input.checked).map(input => input.id.endsWith("gameplay")
                    ? "gameplay" : "visual")), maximumCells:
                    state.inputs[5]!.valueAsNumber, maximumEntities: 1000000 }), receipt = applyWorldPartitionPreview(facade, definition, query);
            state.status!.textContent = `${receipt.cellCount} cells · ${receipt.streamingCellIds.length} streaming`
                + `${event.currentTarget === state.paintButton ? ` · ${state.paintLayer!.value} footprint painted` : ""}`
                + `${receipt.saturated ? " · budget saturated" : ""}`;
        }
        catch (error) {
            state.status!.textContent = error instanceof Error ? error.message : "Partition preview failed";
        }
    }) as EventListener;
    state.portalListener = (() => {
        try {
            if (state.definition === null)
                throw new Error("Update the partition preview first");
            const receipt = applyWorldPartitionPortalPreview(facade, "portal.preview", state.portalFrom!.value.trim(), state.portalTo!.value.trim());
            state.status!.textContent = `Portal valid · ${receipt.connectedCellCount} connected cells`;
        }
        catch (error) {
            state.status!.textContent = error instanceof Error ? error.message : "Portal validation failed";
        }
    }) as EventListener;
    facade = Object.freeze(Object.defineProperties({}, { closed: { enumerable: true, get: () => state.closed } })) as WorldPartitionUi;
    states.set(facade, state);
    button.addEventListener("click", state.listener);
    paintButton.addEventListener("click", state.listener);
    portalButton.addEventListener("click", state.portalListener);
    button.click();
    return facade;
}
/** AX-APP-414 */
export function applyWorldPartitionPreview(ui:
WorldPartitionUi, definition: WorldPartitionDefinition, query: WorldPartitionQuery): WorldPartitionPreviewReceipt {
    const state = states.get(ui);
    if (state === undefined || state.closed || !Object.isFrozen(ui))
        throw new TypeError("World partition preview is unavailable");
    const candidate = compileWorldPartition(definition), windowValue = queryWorldPartitionCells(candidate, query), old = state.partition;
    state.partition = candidate;
    state.definition = definition;
    if (old !== null) destroyWorldPartition(old);
    const runtime = applyWorldPartitionRuntimeWindow(ui, windowValue.cellIds), context = state.context!,
    canvas = state.canvas!, bounds = definition.bounds, width = bounds.maximumX - bounds.minimumX, height = bounds.maximumZ - bounds.minimumZ;
    context.clearRect(0, 0, canvas.width, canvas.height);
    for (const cell of definition.cells) {
        context.fillStyle = state.activeCells.has(cell.id) ? "#2b8a63" : "#26313b";
        context
            .fillRect((cell.minimumX - bounds.minimumX) / width * canvas.width, (cell.minimumZ - bounds.minimumZ) / height * canvas.height, Math
            .max(1, (cell.maximumX - cell.minimumX) / width * canvas.width - 1), Math.max(1, (cell.maximumZ - cell.minimumZ) / height * canvas.height - 1));
    }
    return Object.freeze({ cellCount: candidate.cellCount, streamingCellIds: Object.freeze([...windowValue.cellIds]),
        saturated: windowValue.saturated, runtimeGeneration: runtime.generation });
}
/** AX-APP-456 */
export function applyWorldPartitionRuntimeWindow(ui: WorldPartitionUi, cellIds: readonly string[]): WorldPartitionRuntimeReceipt {
    const state = states.get(ui);
    if (state === undefined || state.closed || state.definition === null || !Object.isFrozen(cellIds)
        || new Set(cellIds).size !== cellIds.length || cellIds.some(id => !state.definition!.cells.some(cell => cell.id === id)))
        throw new RangeError("World partition runtime window is invalid");
    const desired = new Set(cellIds),
    acquired = [...desired].filter(id => !state.activeCells.has(id)).sort(), released = [...state.activeCells].filter(id => !desired.has(id)).sort();
    state.activeCells = desired;
    state.runtimeGeneration += 1;
    return Object.freeze({ generation: state.runtimeGeneration, acquiredCellIds: Object.freeze(acquired),
        releasedCellIds: Object.freeze(released), activeCellIds: Object.freeze([...desired].sort()) });
}
/** AX-APP-457 */
export function applyWorldPartitionPortalPreview(ui: WorldPartitionUi, portalId: string, fromCellId: string, toCellId: string): WorldPartitionPortalReceipt {
    const state = states.get(ui);
    if (state === undefined || state.closed || state.definition === null)
        throw new TypeError("World partition portal preview is unavailable");
    const adjacency = composeWorldPartitionPortals(state.definition, Object.freeze([Object.freeze({ id: portalId, fromCellId, toCellId })])), from = state
        .definition.cells.find(cell => cell.id === fromCellId)!, to = state.definition.cells.find(cell => cell.id === toCellId)!, bounds = state.definition
        .bounds, width = bounds.maximumX - bounds.minimumX, height = bounds.maximumZ - bounds.minimumZ, context = state.context!, canvas = state.canvas!;
    context.strokeStyle = "#ffcf5a";
    context.lineWidth = 3;
    context.beginPath();
    context.moveTo(((from.minimumX
        + from.maximumX) / 2 - bounds.minimumX) / width * canvas.width, ((from.minimumZ + from.maximumZ) / 2 - bounds.minimumZ) / height * canvas.height);
    context.lineTo(((to.minimumX
        + to.maximumX) / 2 - bounds.minimumX) / width * canvas.width, ((to.minimumZ + to.maximumZ) / 2 - bounds.minimumZ) / height * canvas.height);
    context.stroke();
    return Object.freeze({ portalId, fromCellId, toCellId, connectedCellCount: Object.keys(adjacency).length,
        directedEdgeCount: Object.values(adjacency).reduce((sum, values) => sum + values.length, 0), runtimeGeneration: state.runtimeGeneration });
}
/** AX-APP-207 */
export function destroyWorldPartitionUi(ui: WorldPartitionUi): void {
    const state = states.get(ui);
    if (state === undefined || !Object.isFrozen(ui))
        throw new TypeError("World partition UI is foreign");
    if (state.closed)
        return;
    state.button!.removeEventListener("click", state.listener);
    state.paintButton!.removeEventListener("click", state.listener);
    state.portalButton!.removeEventListener("click", state.portalListener);
    if (state.partition !== null)
        destroyWorldPartition(state.partition);
    state.inputs.length = 0;
    state.button = null;
    state.status = null;
    state.partition = null;
    state.definition = null;
    state.paintButton = null;
    state.paintLayer = null;
    state.activeCells.clear();
    state.runtimeGeneration = 0;
    state.context!.clearRect(0, 0, state.canvas!.width, state.canvas!.height);
    state.portalButton = null;
    state.portalFrom = null;
    state.portalTo = null;
    state.context = null;
    state.canvas = null;
    state.closed = true;
}
