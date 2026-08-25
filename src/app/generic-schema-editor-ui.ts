import { compileGenericSchema,
copyGenericSchemaDefinition, destroyGenericSchema, type GenericSchema, type GenericSchemaDefinition } from "../game-data/generic-schema.ts";
import { decodeGenericSchemaDefinition, encodeGenericSchemaDefinition } from "../game-data/generic-schema-persistence.ts";
export interface GenericSchemaEditorUi {
    readonly closed: boolean;
}
interface State {
    editor: HTMLTextAreaElement;
    save: HTMLButtonElement;
    status: HTMLOutputElement;
    schema: GenericSchema | null;
    publish: ((definition: GenericSchemaDefinition) => void) | null;
    listener: () => void;
    closed: boolean;
}
const states = new WeakMap<GenericSchemaEditorUi, State>();
function requireUi(owner: GenericSchemaEditorUi): State {
    const state = states.get(owner);
    if (state === undefined || state.closed || state.schema === null
        || !Object.isFrozen(owner)) {
        throw new TypeError("generic schema editor is closed or foreign");
    }
    return state;
}
function candidate(text: string): {
    schema: GenericSchema;
    definition: GenericSchemaDefinition;
} {
    if (text.length < 2 || text.length > 1048576)
        throw new RangeError("schema editor text is invalid");
    const definition = decodeGenericSchemaDefinition(new TextEncoder().encode(text));
    return { schema: compileGenericSchema(definition), definition };
}
/** AX-GSE-001 */
export function initializeGenericSchemaEditorUi(root:
HTMLElement, definition: GenericSchemaDefinition, publish?: (definition: GenericSchemaDefinition) => void): GenericSchemaEditorUi {
    if (publish !== undefined && typeof publish !== "function")
        throw new TypeError("schema editor publisher is invalid");
    const schema = compileGenericSchema(definition),
    editor = document.createElement("textarea"), save = document.createElement("button"), status = document.createElement("output");
    editor.value = new TextDecoder().decode(encodeGenericSchemaDefinition(definition));
    save.type = "button";
    save.textContent = "Validate and save schema";
    root.replaceChildren(editor, save, status);
    const state = {} as State;
    const listener = () => {
        try {
            const next = candidate(editor.value), previous = state.schema!;
            state.schema = next.schema;
            state.publish?.(next.definition);
            destroyGenericSchema(previous);
            status.textContent = `Schema ${next.definition.id} is valid`;
        }
        catch (error) {
            status.textContent = error instanceof Error ? error.message : "Schema is invalid";
        }
    };
    Object.assign(state, { editor, save, status, schema, publish: publish ?? null, listener, closed: false });
    save.addEventListener("click", listener);
    const facade = Object.freeze(Object.defineProperties({}, { closed: { enumerable: true, get: () => state.closed } })) as GenericSchemaEditorUi;
    states.set(facade, state);
    return facade;
}
/** AX-GSE-002 */
export function replaceGenericSchemaEditorDefinition(owner: GenericSchemaEditorUi, definition: GenericSchemaDefinition): void {
    const state = requireUi(owner), next = compileGenericSchema(definition), previous = state.schema!;
    state.editor.value = new TextDecoder().decode(encodeGenericSchemaDefinition(definition));
    state.schema = next;
    destroyGenericSchema(previous);
}
/** AX-GSE-003 */
export function readGenericSchemaEditorDefinition(owner: GenericSchemaEditorUi): GenericSchemaDefinition {
    return copyGenericSchemaDefinition(requireUi(owner).schema!);
}
/** AX-GSE-004 */
export function destroyGenericSchemaEditorUi(owner: GenericSchemaEditorUi): void {
    const state = states.get(owner);
    if (state === undefined || !Object.isFrozen(owner))
        throw new TypeError("generic schema editor is foreign");
    if (state.closed)
        return;
    state.save.removeEventListener("click", state.listener);
    destroyGenericSchema(state.schema!);
    state.schema = null;
    state.publish = null;
    state.closed = true;
}
