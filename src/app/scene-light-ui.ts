import { compileSceneLightSet, copySceneLightDefinitions, destroySceneLightSet, readSceneLightBudget, writeBoundedSceneLightBinding,
writeSceneLightDebugRecords, type SceneLightDefinition, type SceneLightPlacement } from "../render/scene-light-authority.ts";
export interface SceneLightUi {
    readonly closed: boolean;
}
export interface SceneLightUiPublication {
    readonly points: Float32Array;
    readonly pointCount: number;
    readonly sunIntensity: number;
    readonly sunDirection: readonly [
        number,
        number,
        number
    ];
    readonly emissiveIntensity: number;
    readonly environmentExposure: number;
}
export interface SceneLightCommandReceipt {
    readonly operation: "apply" | "remove" | "replace";
    readonly lightId: string | null;
    readonly lightCount: number;
    readonly pointCount: number;
    readonly droppedCount: number;
    readonly cost: number;
    readonly budget: number;
}
interface State {
    ports: Map<string, HTMLElement>;
    apply: EventListener;
    remove: EventListener;
    select: EventListener;
    lights: ReturnType<typeof compileSceneLightSet> | null;
    definitions: SceneLightDefinition[];
    placements: Map<string, SceneLightPlacement>;
    publish: (value: SceneLightUiPublication) => void;
    closed: boolean;
}
const states = new WeakMap<SceneLightUi, State>();
function publishCandidate(state: State, definitions: readonly SceneLightDefinition[],
placements: readonly SceneLightPlacement[], operation: SceneLightCommandReceipt["operation"], lightId: string | null): SceneLightCommandReceipt {
    const candidate = compileSceneLightSet(Object.freeze([...definitions]), 64), points = new Float32Array(24);
    try {
        const binding = writeBoundedSceneLightBinding(candidate, Object.freeze([...placements]), points);
        state.publish(Object.freeze({ points, pointCount: binding.pointCount, sunIntensity: binding.directionalIntensity,
            sunDirection: binding.direction, emissiveIntensity: binding.emissiveIntensity,
            environmentExposure: binding.environmentExposure }));
        const prior = state.lights;
        state.lights = candidate;
        if (prior !== null)
            destroySceneLightSet(prior);
        const budget = readSceneLightBudget(candidate);
        (state.ports.get("status") as HTMLOutputElement).textContent =
            `${definitions.length} lights · ${budget.cost}/${budget.budget} cost · ${binding.droppedCount} dropped`;
        const rows = new Float32Array(definitions.length * 8);
        writeSceneLightDebugRecords(candidate, rows);
        (state.ports.get("debug") as HTMLPreElement).textContent = definitions.length === 0 ? "No authored lights."
            : definitions.map((light, index) => {
                const offset = index * 8;
                return `${light.id} · ${light.kind} · ${rows[offset + 1]} `
                    + `${light.unit} · ${rows[offset + 4]} K · shadow ${light.shadow} · cost ${rows[offset + 7]}`;
            }).join("\n");
        return Object.freeze({ operation, lightId, lightCount: definitions.length, pointCount: binding.pointCount,
            droppedCount: binding.droppedCount, cost: budget.cost, budget: budget.budget });
    }
    catch (error) {
        destroySceneLightSet(candidate);
        throw error;
    }
}
function renderList(state: State): void {
    const list = state.ports.get("list") as HTMLSelectElement;
    list.replaceChildren();
    for (const light of state.definitions) {
        const option = document.createElement("option");
        option.value = light.id;
        option.textContent = `${light.id} · ${light.kind}`;
        list.append(option);
    }
}
/** AX-APP-217 */
export function initializeSceneLightUi(root: Document, publish: (value: SceneLightUiPublication) => void): SceneLightUi {
    if (typeof publish !== "function")
        throw new TypeError("scene light publisher is invalid");
    const names = ["id", "list", "kind", "intensity", "temperature", "range", "cone", "shadow", "x", "y", "z",
        "apply", "remove", "status", "debug"];
    const ports = new Map(names.map(name => [name, root.getElementById(`scene-light-${name}`)!]));
    if ([...ports.values()].some(port => !(port instanceof HTMLElement)))
        throw new Error("scene light ports are invalid");
    const state = {} as State;
    let ui: SceneLightUi;
    state.ports = ports;
    state.lights = null;
    state.definitions = [];
    state.placements = new Map();
    state.publish = publish;
    state.closed = false;
    const number = (name: string) => (ports.get(name) as HTMLInputElement).valueAsNumber;
    state.apply = (() => {
        try {
            const id = (ports.get("id") as HTMLInputElement).value.trim();
            const kind = (ports.get("kind") as HTMLSelectElement).value as SceneLightDefinition["kind"], unit = kind
                === "directional" ? "lux" as const : kind === "emissive" ? "nit" as const : kind === "environment" ? "ev" as const : "lumen" as const;
            const definition = Object.freeze({ id, kind, intensity: number("intensity"),
                unit, colorTemperatureKelvin: number("temperature"), rangeMetres: kind === "point" || kind === "spot" ? number("range") : 0,
                outerConeDegrees: kind === "spot" ? number("cone") : 0,
                shadow: (ports.get("shadow") as HTMLSelectElement).value as "none" | "static" | "dynamic", enabled: true });
            const placement = Object.freeze({ id, position: Object.freeze([number("x"), number("y"), number("z")] as const),
                direction: Object.freeze([number("x"), number("y"), number("z")] as const) });
            applySceneLightDraft(ui, definition, placement);
        }
        catch (error) {
            (ports.get("status") as HTMLOutputElement).textContent = error instanceof Error ? error.message : "Light failed";
        }
    }) as EventListener;
    state.remove = (() => {
        try {
            const id = (ports.get("list") as HTMLSelectElement).value;
            removeSceneLightDraft(ui, id);
        }
        catch (error) {
            (ports.get("status") as HTMLOutputElement).textContent = error instanceof Error ? error.message : "Remove failed";
        }
    }) as EventListener;
    state.select = (() => {
        const id = (ports.get("list") as HTMLSelectElement).value, light = state.definitions.find(value => value.id === id);
        if (light !== undefined) {
            (ports.get("id") as HTMLInputElement).value = light.id;
            (ports.get("kind") as HTMLSelectElement).value = light.kind;
            (ports.get("intensity") as HTMLInputElement).value = String(light.intensity);
        }
    }) as EventListener;
    ports.get("apply")!.addEventListener("click", state.apply);
    ports.get("remove")!.addEventListener("click", state.remove);
    ports.get("list")!.addEventListener("change", state.select);
    ui = Object.freeze(Object.defineProperties({}, {
        closed: { enumerable: true, get: () => state.closed }
    })) as SceneLightUi;
    states.set(ui, state);
    return ui;
}
/** AX-APP-415 */
export function applySceneLightDraft(ui: SceneLightUi, definition: SceneLightDefinition, placement: SceneLightPlacement): SceneLightCommandReceipt {
    const state = states.get(ui);
    if (state === undefined || state.closed || !Object.isFrozen(ui))
        throw new TypeError("Scene light Apply is unavailable");
    const next = state.definitions.filter(light => light.id !== definition.id);
    next.push(definition);
    const placements = new Map(state.placements);
    placements.set(definition.id, placement);
    const receipt = publishCandidate(state, next, [...placements.values()], "apply", definition.id);
    state.definitions = next;
    state.placements = placements;
    renderList(state);
    return receipt;
}
/** AX-APP-416 */
export function removeSceneLightDraft(ui: SceneLightUi, lightId: string): SceneLightCommandReceipt {
    const state = states.get(ui);
    if (state === undefined || state.closed || !Object.isFrozen(ui))
        throw new TypeError("Scene light Remove is unavailable");
    const next = state.definitions.filter(light => light.id !== lightId), placements = new Map(state.placements);
    placements.delete(lightId);
    const receipt = publishCandidate(state, next, [...placements.values()], "remove", lightId);
    state.definitions = next;
    state.placements = placements;
    renderList(state);
    return receipt;
}
/** AX-APP-218 */
export function destroySceneLightUi(ui: SceneLightUi): void {
    const state = states.get(ui);
    if (state === undefined || !Object.isFrozen(ui))
        throw new TypeError("scene light UI is foreign");
    if (state.closed)
        return;
    state.ports.get("apply")!.removeEventListener("click", state.apply);
    state.ports.get("remove")!.removeEventListener("click", state.remove);
    state.ports.get("list")!.removeEventListener("change", state.select);
    if (state.lights !== null)
        destroySceneLightSet(state.lights);
    state.ports.clear();
    state.definitions.length = 0;
    state.placements.clear();
    state.lights = null;
    state.closed = true;
}
/** AX-APP-219 */
export function readSceneLightUiDefinitions(ui: SceneLightUi): readonly SceneLightDefinition[] {
    const state = states.get(ui);
    if (state === undefined || state.closed)
        throw new TypeError("scene light UI is closed or foreign");
    return state.lights === null ? Object.freeze([]) : copySceneLightDefinitions(state.lights);
}
/** AX-APP-257 */
export function replaceSceneLightUiDefinitions(ui: SceneLightUi, definitions: readonly SceneLightDefinition[]): SceneLightCommandReceipt {
    const state = states.get(ui);
    if (state === undefined || state.closed)
        throw new TypeError("scene light UI is closed or foreign");
    const placements = new Map(definitions.map(light => [light.id,
        Object.freeze({ id: light.id, position: Object.freeze([0, 0, 0] as const), direction: Object.freeze([0, -1, 0] as const) })]));
    const receipt = publishCandidate(state, definitions, [...placements.values()], "replace", null);
    state.definitions = [...definitions];
    state.placements = placements;
    const first = state.definitions[0];
    if (first !== undefined) {
        (state.ports.get("id") as HTMLInputElement).value = first.id;
        (state.ports.get("kind") as HTMLSelectElement).value = first.kind === "directional" ? "directional" : "point";
        (state.ports.get("intensity") as HTMLInputElement).value = String(first.intensity);
        (state.ports.get("temperature") as HTMLInputElement).value = String(first.colorTemperatureKelvin);
        (state.ports.get("range") as HTMLInputElement).value = String(first.rangeMetres);
        (state.ports.get("shadow") as HTMLSelectElement).value = first.shadow;
    }
    renderList(state);
    return receipt;
}
