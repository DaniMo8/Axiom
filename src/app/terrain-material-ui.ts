import { bakeProceduralTerrainMaterial, compileProceduralTerrainMaterial, destroyProceduralTerrainMaterial,
type ProceduralTerrainMaterialBakeReceipt, type ProceduralTerrainMaterialDefinition } from "../terrain/procedural-terrain-material.ts";
export interface TerrainMaterialUi {
    readonly closed: boolean;
}
export type TerrainMaterialPublisher = (definition: ProceduralTerrainMaterialDefinition,
receipt: ProceduralTerrainMaterialBakeReceipt, baseColor: Uint8Array, orm: Uint8Array, normal: Uint8Array) => void | Promise<void>;
interface State {
    inputs: readonly [
        HTMLInputElement,
        HTMLInputElement,
        HTMLInputElement,
        HTMLInputElement
    ];
    resolution: HTMLSelectElement;
    lod: HTMLSelectElement;
    canvas: HTMLCanvasElement;
    context: CanvasRenderingContext2D;
    button: HTMLButtonElement;
    status: HTMLOutputElement;
    publisher: TerrainMaterialPublisher | null;
    click: () => void;
    closed: boolean;
    busy: boolean;
}
const states = new WeakMap<TerrainMaterialUi, State>();
/** AX-APP-458 */
export function initializeTerrainMaterialUi(root: Document): TerrainMaterialUi {
    const ids
    = ["terrain-material-roughness", "terrain-material-metallic", "terrain-material-normal", "terrain-material-tint"], inputs = ids.map(id =>
    root.getElementById(id)), resolution = root.getElementById("terrain-material-resolution"), lod = root.getElementById("terrain-material-lod"),
    canvas = root.getElementById("terrain-material-graph"), button = root.getElementById("terrain-material-bake"),
    status = root.getElementById("terrain-brush-status"), context = canvas instanceof HTMLCanvasElement ? canvas.getContext("2d") : null;
    if (inputs.some(input => !(input instanceof HTMLInputElement)) || !(resolution instanceof HTMLSelectElement)
        || !(lod instanceof HTMLSelectElement) || !(canvas instanceof HTMLCanvasElement) || context === null
        || !(button instanceof HTMLButtonElement) || !(status instanceof HTMLOutputElement))
        throw new Error("Terrain material UI ports are invalid");
    let state: State, facade: TerrainMaterialUi;
    const click = () => {
        void requestTerrainMaterialBake(facade).then(receipt => {
            status.textContent = `Terrain PBR saved · LOD ${receipt.lod} · ${receipt.resolution}² · ${receipt.byteLength} bytes`;
        }, error => { status.textContent = `Terrain material failed: ${error instanceof Error ? error.message : "unknown error"}`; });
    };
    state = { inputs: inputs as unknown as State["inputs"], resolution, lod, canvas, context, button, status, publisher: null, click,
        closed: false, busy: false };
    facade = Object.freeze(Object.defineProperty({}, "closed", { enumerable: true, get: () => state.closed })) as TerrainMaterialUi;
    states.set(facade, state);
    button.addEventListener("click", click);
    return facade;
}
/** AX-APP-459 */
export function setTerrainMaterialPublisher(ui: TerrainMaterialUi, publisher: TerrainMaterialPublisher | null): void {
    const state = states.get(ui);
    if (state === undefined || state.closed || publisher !== null && typeof publisher !== "function")
        throw new TypeError("Terrain material publisher is invalid");
    state.publisher = publisher;
}
/** AX-APP-465 */
export async function requestTerrainMaterialBake(ui: TerrainMaterialUi): Promise<ProceduralTerrainMaterialBakeReceipt> {
    const state = states.get(ui);
    if (state === undefined || state.closed)
        throw new TypeError("Terrain material bake is unavailable");
    if (state.busy)
        throw new Error("Terrain material bake is already running");
    state.busy = true;
    state.button.disabled = true;
    const tint = state.inputs[3].value.trim().split(/\s+/u).map(Number), definition = Object.freeze({
        roughness: state.inputs[0].valueAsNumber, metallic: state.inputs[1].valueAsNumber,
        normalStrength: state.inputs[2].valueAsNumber, tint: Object.freeze(tint) as readonly [
            number,
            number,
            number
        ]
    }), baseResolution = Number(state.resolution
        .value), lod = Number(state.lod.value), resolution = Math.max(16, baseResolution >> lod), owner = compileProceduralTerrainMaterial(definition),
        length = resolution * resolution * 4, baseColor = new Uint8Array(length), orm = new Uint8Array(length), normal = new Uint8Array(length);
    try {
        const receipt = bakeProceduralTerrainMaterial(owner, resolution, lod, baseColor, orm, normal), context = state.context;
        context.clearRect(0, 0, state.canvas.width, state.canvas.height);
        context.strokeStyle = "#67d9ff";
        context.lineWidth = 2;
        context.beginPath();
        context.moveTo(55, 80);
        context.lineTo(150, 80);
        context.lineTo(260, 80);
        context.stroke();
        for (const [x, label] of [[15, "Biome"], [115, "PBR"], [225, `LOD ${lod}`]] as const) {
            context.fillStyle = "#172a38";
            context.fillRect(x, 55, 80, 50);
            context.fillStyle = "#e8f4ff";
            context.fillText(label, x + 12, 84);
        }
        if (state.publisher !== null)
            await state.publisher(definition, receipt, baseColor, orm, normal);
        return receipt;
    }
    finally {
        destroyProceduralTerrainMaterial(owner);
        state.busy = false;
        state.button.disabled = false;
    }
}
/** AX-APP-466 */
export function destroyTerrainMaterialUi(ui: TerrainMaterialUi): void {
    const state = states.get(ui);
    if (state === undefined || !Object.isFrozen(ui))
        throw new TypeError("Terrain material UI is foreign");
    if (state.closed)
        return;
    state.button.removeEventListener("click", state.click);
    state.publisher = null;
    state.context.clearRect(0, 0, state.canvas.width, state.canvas.height);
    state.closed = true;
}
