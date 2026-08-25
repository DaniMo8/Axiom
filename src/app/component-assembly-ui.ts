import { resolveComponentSchema, type ComponentSchemaRegistry } from "../world/component-schema-registry.ts";
import { addWorldEntityComponent, removeWorldEntityComponent, type WorldSceneSession } from "../world/world-scene-session.ts";
export interface ComponentAssemblyUi {
    readonly closed: boolean;
}
export interface ComponentAssemblyReceipt {
    readonly operation: "add" | "remove";
    readonly entityId: string;
    readonly kind: string;
    readonly version: number | null;
    readonly revision: number;
}
interface State {
    registry: ComponentSchemaRegistry;
    session: WorldSceneSession;
    entity: HTMLInputElement;
    kind: HTMLInputElement;
    version: HTMLInputElement;
    add: HTMLButtonElement;
    remove: HTMLButtonElement;
    status: HTMLOutputElement;
    addClick: () => void;
    removeClick: () => void;
    closed: boolean;
}
const states = new WeakMap<ComponentAssemblyUi, State>();
/** AX-APP-236 */
export function initializeComponentAssemblyUi(root: Document, registry: ComponentSchemaRegistry, session: WorldSceneSession): ComponentAssemblyUi {
    const entity = root
        .getElementById("component-entity-id"), kind = root.getElementById("component-kind"), version = root.getElementById("component-version"), add = root
        .getElementById("component-add"), removeButton = root.getElementById("component-remove"), status = root.getElementById("component-assembly-status");
    if (registry.closed || session.closed || !(entity instanceof HTMLInputElement) || !(kind instanceof HTMLInputElement)
        || !(version instanceof HTMLInputElement) || !(add instanceof HTMLButtonElement) || !(removeButton instanceof HTMLButtonElement)
        || !(status instanceof HTMLOutputElement))
        throw new TypeError("component assembly UI ports are invalid");
    let state: State;
    const owner = Object.freeze(Object.defineProperty({}, "closed", { enumerable: true, get: () => state.closed })) as ComponentAssemblyUi, addClick = () => {
        try {
            const receipt = requestComponentAssemblyAdd(owner, entity.value.trim(), kind.value.trim(), version.valueAsNumber);
            status.textContent = `Added ${receipt.kind}`;
        }
        catch (error) {
            status.textContent = `Add failed: ${error instanceof Error ? error.message : "unknown error"}`;
        }
    }, removeClick = () => {
        try {
            const receipt = requestComponentAssemblyRemove(owner, entity.value.trim(), kind.value.trim());
            status.textContent = `Removed ${receipt.kind}`;
        }
        catch (error) {
            status.textContent = `Remove failed: ${error instanceof Error ? error.message : "unknown error"}`;
        }
    };
    state = { registry, session, entity, kind, version, add, remove: removeButton, status, addClick, removeClick, closed: false };
    states.set(owner, state);
    add.addEventListener("click", addClick);
    removeButton.addEventListener("click", removeClick);
    return owner;
}
/** AX-APP-400 */
export function requestComponentAssemblyAdd(ui: ComponentAssemblyUi, entityId: string, kind: string, version: number): ComponentAssemblyReceipt {
    const state = states.get(ui);
    if (state === undefined || state.closed || !Object.isFrozen(ui))
        throw new TypeError("Component assembly Add is unavailable");
    const schema = resolveComponentSchema(state.registry, kind, version);
    if (schema === null)
        throw new RangeError("component schema is not registered");
    const payload = Object.freeze(Object.fromEntries(schema.fields.map(field => [field.name, field.defaultValue])));
    addWorldEntityComponent(state.session, state.session.revision, entityId, Object.freeze({ kind: schema.kind, version: schema.version, payload }));
    return Object.freeze({ operation: "add", entityId, kind: schema.kind, version: schema.version, revision: state.session.revision });
}
/** AX-APP-401 */
export function requestComponentAssemblyRemove(ui: ComponentAssemblyUi, entityId: string, kind: string): ComponentAssemblyReceipt {
    const state = states.get(ui);
    if (state === undefined || state.closed || !Object.isFrozen(ui))
        throw new TypeError("Component assembly Remove is unavailable");
    removeWorldEntityComponent(state.session, state.session.revision, entityId, kind);
    return Object.freeze({ operation: "remove", entityId, kind, version: null, revision: state.session.revision });
}
/** AX-APP-237 */
export function destroyComponentAssemblyUi(ui: ComponentAssemblyUi): void {
    const state = states.get(ui);
    if (state === undefined || !Object.isFrozen(ui))
        throw new TypeError("component assembly UI is foreign");
    if (!state.closed) {
        state.add.removeEventListener("click", state.addClick);
        state.remove.removeEventListener("click", state.removeClick);
        state.closed = true;
    }
}
