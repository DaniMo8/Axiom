import { assessGameFlowRouteCompleteness, createGameFlowRouteCatalog, destroyGameFlowRouteCatalog, readGameFlowRouteCatalogSnapshot,
replaceGameFlowRouteCatalog, type GameFlowRouteCatalog, type GameFlowRouteDefinition } from "../scene-flow/game-flow-routes.ts";
import type { GameFlowIntent } from "../scene-flow/game-flow-inbox.ts";
export interface GameFlowRouteEditorUi {
    readonly closed: boolean;
}
interface State {
    root: HTMLElement;
    source: HTMLTextAreaElement;
    slot: HTMLInputElement;
    save: HTMLButtonElement;
    status: HTMLOutputElement;
    catalog: GameFlowRouteCatalog;
    scenes: () => readonly string[];
    publish: (definitions: readonly Readonly<GameFlowRouteDefinition>[], saveSlot: string | null) => void | Promise<void>;
    click: () => void;
    closed: boolean;
}
const states = new WeakMap<GameFlowRouteEditorUi, State>();
/** AX-APP-381 */
export function initializeGameFlowRouteEditorUi(root: HTMLElement, catalog: GameFlowRouteCatalog, scenes: () => readonly string[],
publish: (definitions: readonly Readonly<GameFlowRouteDefinition>[], saveSlot: string | null) => void | Promise<void>): GameFlowRouteEditorUi {
    if (catalog.closed || typeof scenes !== "function" || typeof publish !== "function")
        throw new TypeError("flow route editor input is invalid");
    const source = document.createElement("textarea"),
    slot = document.createElement("input"), save = document.createElement("button"), status = document.createElement("output");
    source.setAttribute("aria-label", "Campaign flow routes JSON");
    source.rows = 9;
    save.type = "button";
    save.textContent = "Validate & save routes";
    slot.setAttribute("aria-label", "Optional savegame slot after route publication");
    slot.placeholder = "Optional save slot";
    slot.maxLength = 64;
    status.setAttribute("role", "status");
    status.setAttribute("aria-live", "polite");
    root.replaceChildren(source, slot, save, status);
    source.value = JSON.stringify(readGameFlowRouteCatalogSnapshot(catalog).definitions, null, 2);
    let state: State;
    const click = async () => {
        try {
            const parsed = JSON.parse(source.value) as unknown;
            if (!Array.isArray(parsed))
                throw new TypeError("Routes must be an array");
            const definitions = Object.freeze(parsed.map(value => {
                if (typeof value !== "object" || value === null)
                    throw new TypeError("Route is invalid");
                const route = value as GameFlowRouteDefinition;
                return Object.freeze({ ...route, flags: Object.freeze([...route.flags]
                        .map(flag => Object.freeze({ ...flag }))) });
            }));
            const candidate = createGameFlowRouteCatalog(definitions);
            const intents = Object.freeze(definitions.map(route => Object.freeze({ kind: route.kind, id: route.intentId, value: 0 } as GameFlowIntent)));
            const report = assessGameFlowRouteCompleteness(candidate, intents, scenes(), true, false);
            destroyGameFlowRouteCatalog(candidate);
            if (!report.complete)
                throw new Error(`Incomplete routes: ${[...report.missingIntentIds, ...report.missingSceneIds].join(", ")}`);
            replaceGameFlowRouteCatalog(catalog, definitions);
            const saveSlot = slot.value.trim() || null;
            await publish(definitions, saveSlot);
            status.textContent = `${definitions.length} campaign routes saved · ending route complete${saveSlot === null ? "" : ` · save ${saveSlot}`}`;
        }
        catch (error) {
            status.textContent = `Routes rejected: ${error instanceof Error ? error.message : "invalid input"}`;
        }
    };
    state = { root, source, slot, save, status, catalog, scenes, publish, click, closed: false };
    save.addEventListener("click", click);
    const owner = Object.freeze(Object.defineProperty({}, "closed", { enumerable: true, get: () => state.closed })) as GameFlowRouteEditorUi;
    states.set(owner, state);
    return owner;
}
/** AX-APP-382 */
export function destroyGameFlowRouteEditorUi(owner: GameFlowRouteEditorUi): void {
    const state = states.get(owner);
    if (state === undefined || !Object.isFrozen(owner))
        throw new TypeError("flow route editor is foreign");
    if (state.closed)
        return;
    state.save.removeEventListener("click", state.click);
    state.root.replaceChildren();
    state.closed = true;
}
