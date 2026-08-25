import { createCostedNavigationGrid, type AuthoredNavigationLink } from "../ai/navigation-grid-authoring.ts";
import { createNavigationWorld, destroyNavigationMesh, destroyNavigationWorld,
publishNavigationWorldMesh, readNavigationWorldSnapshot, type NavigationMesh, type NavigationWorld } from "../ai/navigation-mesh.ts";
export interface NavigationGridUi {
    readonly nodeCount: number;
    readonly closed: boolean;
}
export interface NavigationGridReceipt {
    readonly nodeCount: number;
    readonly edgeCount: number;
    readonly columns: number;
    readonly rows: number;
    readonly authoredLinkCount: number;
    readonly dirtyCellCount: number;
    readonly runtimeGeneration: number;
}
export interface NavigationGridDebugCell {
    readonly rank: number;
    readonly walkable: boolean;
    readonly traversalCost: number;
}
export interface NavigationGridBakeContext {
    readonly projectId: () => string;
    readonly sceneId: () => string;
    readonly sceneRevision: () => number;
    readonly storage: Pick<Storage, "getItem" | "setItem" | "key" | "length">;
}
interface State {
    columns: HTMLInputElement;
    rows: HTMLInputElement;
    cellSize: HTMLInputElement;
    blocked: HTMLInputElement;
    costs: HTMLInputElement;
    links: HTMLInputElement;
    dirty: HTMLInputElement;
    build: HTMLButtonElement;
    status: HTMLOutputElement;
    canvas: HTMLCanvasElement;
    context: CanvasRenderingContext2D;
    rebuild: HTMLButtonElement;
    traversalCosts: Float64Array;
    authoredLinks: readonly AuthoredNavigationLink[];
    debugCells: readonly NavigationGridDebugCell[];
    mesh: NavigationMesh | null;
    world: NavigationWorld | null;
    click: () => void;
    rebuildClick: () => void;
    bake: NavigationGridBakeContext | null;
    closed: boolean;
}
const BAKE_PREFIX = "axiom.navigation-bake.v1:";
function bakeKey(context: NavigationGridBakeContext): string {
    return `${BAKE_PREFIX}${context.projectId()}:${context.sceneId()}:${context.sceneRevision()}`;
}
function persistBake(state: State): void {
    if (state.bake === null) return;
    state.bake.storage.setItem(bakeKey(state.bake), JSON.stringify({ columns: state.columns.valueAsNumber, rows: state.rows.valueAsNumber,
        cellSize: state.cellSize.valueAsNumber, traversalCosts: [...state.traversalCosts], links: state.authoredLinks }));
}
function bakeStatus(state: State): "missing" | "ready" | "stale" {
    if (state.bake === null) return "missing";
    if (state.bake.storage.getItem(bakeKey(state.bake)) !== null) return "ready";
    const prefix = `${BAKE_PREFIX}${state.bake.projectId()}:${state.bake.sceneId()}:`;
    for (let index = 0; index < state.bake.storage.length; index += 1)
        if (state.bake.storage.key(index)?.startsWith(prefix)) return "stale";
    return "missing";
}
const states = new WeakMap<NavigationGridUi, State>();
function input(root: Document, id: string, type: string): HTMLInputElement {
    const value = root.getElementById(id);
    if (!(value instanceof HTMLInputElement) || !value.isConnected || value.type !== type)
        throw new TypeError(`navigation grid control is invalid: ${id}`);
    return value;
}
function compile(state: State, ui: NavigationGridUi): void {
    try {
        const columns = state.columns.valueAsNumber, rows = state.rows.valueAsNumber, cellSize = state.cellSize.valueAsNumber;
        if (!state.columns.checkValidity() || !state.rows.checkValidity() || !state.cellSize.checkValidity())
            throw new RangeError("settings are invalid");
        const traversalCosts = new Float64Array(columns * rows);
        traversalCosts.fill(1);
        const source = state.blocked.value.trim();
        if (source.length > 0)
            for (const token of source.split(",")) {
                const rank = Number(token.trim());
                if (!Number.isInteger(rank) || rank < 0 || rank >= traversalCosts.length || traversalCosts[rank] === 0)
                    throw new RangeError("blocked cell ranks must be unique integers inside the grid");
                traversalCosts[rank] = 0;
            }
        if (state.costs.value.trim() !== "")
            for (const token of state.costs.value.split(",")) {
                const [rankText, costText] = token.split(":"), rank = Number(rankText?.trim()), cost = Number(costText?.trim());
                if (!Number.isInteger(rank) || rank < 0 || rank >= traversalCosts.length || traversalCosts[rank] === 0
                    || !Number.isFinite(cost) || cost <= 0 || cost > 1000000)
                    throw new RangeError("area costs must use walkable rank:positive-multiplier records");
                traversalCosts[rank] = cost;
            }
        const links: AuthoredNavigationLink[] = [];
        if (state.links.value.trim() !== "")
            for (const token of state.links.value.split(",")) {
                const match = /^\s*(\d+)\s*(<>|>)\s*(\d+)\s*:\s*([0-9]+(?:\.[0-9]+)?)\s*$/u.exec(token);
                if (match === null)
                    throw new RangeError("off-mesh links must use from>to:cost or from<>to:cost");
                links.push(Object.freeze({ sourceCell: Number(match[1]), targetCell: Number(match[3]), cost: Number(match[4]),
                    bidirectional: match[2] === "<>" }));
            }
        const receipt = applyNavigationGridPreview(ui, columns, rows, cellSize, traversalCosts, Object.freeze(links));
        persistBake(state);
        state.status.textContent = `Navigation ready · ${receipt.nodeCount.toLocaleString()} nodes · ${receipt.edgeCount.toLocaleString()} directed links`;
    }
    catch (error) {
        state.status.textContent = `Navigation failed: ${error instanceof Error ? error.message : "unknown error"}`;
    }
}
/** AX-APP-230 */
export function initializeNavigationGridUi(root: Document, bake: NavigationGridBakeContext | null = null): NavigationGridUi {
    const columns = input(root,
    "navigation-grid-columns", "number"), rows = input(root, "navigation-grid-rows", "number"), cellSize = input(root, "navigation-grid-cell-size",
    "number"), blocked = input(root, "navigation-grid-blocked", "text"), costs = input(root, "navigation-grid-costs", "text"), links = input(root,
    "navigation-grid-links", "text"), dirty = input(root, "navigation-grid-dirty", "text"), build = root.getElementById("navigation-grid-preview"),
    status = root.getElementById("navigation-grid-status"), rebuild = root.getElementById("navigation-grid-rebuild"),
    canvas = root.getElementById("navigation-grid-debug"), context = canvas instanceof HTMLCanvasElement ? canvas.getContext("2d") : null;
    if (!(build instanceof HTMLButtonElement) || !(rebuild instanceof HTMLButtonElement) || !(status instanceof HTMLOutputElement)
        || !(canvas instanceof HTMLCanvasElement)
        || context === null || !build.isConnected || !status.isConnected)
        throw new TypeError("navigation grid action ports are invalid");
    let state: State;
    const facade = Object.freeze(Object.defineProperties({}, { nodeCount: { enumerable: true, get: () => state.mesh?.nodeCount ?? 0 },
        closed: { enumerable: true, get: () => state.closed } })) as NavigationGridUi, click = () => compile(state, facade), rebuildClick = () => {
        try {
            const changes = dirty.value.trim() === "" ? [] : dirty.value.split(",").map(token => {
                const [rank, cost] = token.split(":").map(value => Number(value.trim()));
                return Object.freeze({ rank: rank!, cost: cost! });
            });
            const receipt = rebuildNavigationGridDirtyCells(facade, Object.freeze(changes));
            status.textContent = `Navigation runtime ${receipt.runtimeGeneration} · ${receipt.dirtyCellCount} dirty cell(s) rebuilt`;
        }
        catch (error) {
            status.textContent = `Dirty rebuild failed: ${error instanceof Error ? error.message : "unknown error"}`;
        }
    };
    state = { columns, rows, cellSize, blocked, costs, links, dirty, build, rebuild, status, canvas, context,
        traversalCosts: new Float64Array(0), authoredLinks: Object.freeze([]), debugCells: Object.freeze([]), mesh: null, world: null,
        click, rebuildClick, bake, closed: false };
    states.set(facade, state);
    build.addEventListener("click", click);
    rebuild.addEventListener("click", rebuildClick);
    refreshNavigationGridBakeStatus(facade);
    return facade;
}
/** AX-APP-585 */
export function refreshNavigationGridBakeStatus(ui: NavigationGridUi): void {
    const state = states.get(ui);
    if (state === undefined || state.closed) throw new TypeError("Navigation bake status is unavailable");
    const current = bakeStatus(state);
    if (current === "stale") state.status.textContent = "Navigation bake is stale for this Scene revision · rebuild required";
    else if (current === "ready" && state.mesh === null) state.status.textContent = "Navigation bake is current for this Scene revision";
    else if (current === "missing" && state.bake !== null && state.mesh === null) state.status.textContent = "Navigation is not baked for this Scene revision";
}
/** AX-APP-430 */
export function applyNavigationGridPreview(ui: NavigationGridUi,
columns: number, rows: number, cellSize: number, traversalCosts: Float64Array, links: readonly AuthoredNavigationLink[]): NavigationGridReceipt {
    const state = states.get(ui);
    if (state === undefined || state.closed || !Object.isFrozen(ui))
        throw new TypeError("Navigation preview is unavailable");
    const candidate = createCostedNavigationGrid(0, 0, 0, columns, rows, cellSize, traversalCosts, links, 0xa71040), prior = state.mesh;
    state.mesh = candidate;
    if (prior !== null) destroyNavigationMesh(prior);
    if (state.world === null)
        state.world = createNavigationWorld(candidate);
    else
        publishNavigationWorldMesh(state.world, state.world.generation, candidate);
    state.traversalCosts = traversalCosts.slice();
    state.authoredLinks = Object.freeze([...links]);
    state.debugCells = Object.freeze(Array.from(traversalCosts, (traversalCost, rank) => Object.freeze({ rank,
        walkable: traversalCost > 0, traversalCost })));
    const width = state.canvas.width / columns, height = state.canvas.height / rows;
    state.context.clearRect(0, 0, state.canvas.width, state.canvas.height);
    for (const cell of state.debugCells) {
        const x = cell.rank % columns, y = Math.floor(cell.rank / columns);
        state.context.fillStyle = !cell.walkable ? "#311" : cell.traversalCost > 1 ? "#a76b28" : "#245d43";
        state.context.fillRect(x * width, y * height, Math.max(1, width - 1), Math.max(1, height - 1));
    }
    return Object.freeze({ nodeCount: candidate.nodeCount, edgeCount: candidate.edgeCount, columns, rows,
        authoredLinkCount: links.length, dirtyCellCount: traversalCosts.length, runtimeGeneration: state.world.generation });
}
/** AX-APP-450 */
export function rebuildNavigationGridDirtyCells(ui: NavigationGridUi, changes: readonly Readonly<{
    readonly rank: number;
    readonly cost: number;
}>[]): NavigationGridReceipt {
    const state = states.get(ui);
    if (state === undefined || state.closed || state.mesh === null || !Object.isFrozen(changes)
        || changes.length < 1 || changes.length > 4096)
        throw new TypeError("Navigation dirty rebuild is unavailable");
    const costs = state.traversalCosts.slice(), ranks = new Set<number>();
    for (const change of changes) {
        if (!Object.isFrozen(change) || !Number.isInteger(change.rank) || change.rank < 0
            || change.rank >= costs.length || ranks.has(change.rank) || !Number.isFinite(change.cost) || change.cost < 0
            || change.cost > 1000000)
            throw new RangeError("Navigation dirty cell is invalid");
        ranks.add(change.rank);
        costs[change.rank] = change.cost;
    }
    const receipt
    = applyNavigationGridPreview(ui, state.columns.valueAsNumber, state.rows.valueAsNumber, state.cellSize.valueAsNumber, costs, state.authoredLinks);
    persistBake(state);
    return Object.freeze({ ...receipt, dirtyCellCount: changes.length });
}
/** AX-APP-451 */
export function copyNavigationGridRuntimeSnapshot(ui: NavigationGridUi): ReturnType<typeof readNavigationWorldSnapshot> {
    const state = states.get(ui);
    if (state === undefined || state.closed || state.world === null)
        throw new TypeError("Navigation runtime is unavailable");
    return readNavigationWorldSnapshot(state.world);
}
/** AX-APP-448 */
export function copyNavigationGridDebugCells(ui: NavigationGridUi): readonly NavigationGridDebugCell[] {
    const state = states.get(ui);
    if (state === undefined || state.closed || !Object.isFrozen(ui))
        throw new TypeError("Navigation debug cells are unavailable");
    return Object.freeze(state.debugCells.map(cell => Object.freeze({ ...cell })));
}
/** AX-APP-231 */
export function destroyNavigationGridUi(ui: NavigationGridUi): void {
    const state = states.get(ui);
    if (state === undefined || !Object.isFrozen(ui))
        throw new TypeError("navigation grid UI is foreign");
    if (state.closed)
        return;
    state.build.removeEventListener("click", state.click);
    state.rebuild.removeEventListener("click", state.rebuildClick);
    if (state.mesh !== null)
        destroyNavigationMesh(state.mesh);
    if (state.world !== null)
        destroyNavigationWorld(state.world);
    state.world = null;
    state.debugCells = Object.freeze([]);
    state.context.clearRect(0, 0, state.canvas.width, state.canvas.height);
    state.mesh = null;
    state.closed = true;
}
