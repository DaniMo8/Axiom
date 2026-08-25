import { compileLocalizationCatalog, copyLocalizationCatalog, decodeLocalizationCatalog, destroyLocalizationCatalog, encodeLocalizationCatalog,
formatCatalogMessage, type LocalizationCatalog, type LocalizationCatalogDefinition } from "../game-data/localization-catalog.ts";
export interface LocalizationCatalogEditorUi {
    readonly closed: boolean;
}
interface State {
    editor: HTMLTextAreaElement;
    locale: HTMLInputElement;
    key: HTMLInputElement;
    args: HTMLTextAreaElement;
    save: HTMLButtonElement;
    preview: HTMLButtonElement;
    status: HTMLOutputElement;
    catalog: LocalizationCatalog | null;
    publish: ((definition: LocalizationCatalogDefinition) => void) | null;
    listeners: readonly [
        () => void,
        () => void
    ];
    closed: boolean;
}
const states = new WeakMap<LocalizationCatalogEditorUi, State>();
function requireUi(owner: LocalizationCatalogEditorUi): State {
    const state = states.get(owner);
    if (state === undefined || state.closed || state.catalog === null
        || !Object.isFrozen(owner)) {
        throw new TypeError("localization editor is closed or foreign");
    }
    return state;
}
function candidate(text: string): LocalizationCatalog {
    if (text.length < 2 || text.length > 1048576) {
        throw new RangeError("localization editor text is invalid");
    }
    return decodeLocalizationCatalog(new TextEncoder().encode(text));
}
/** AX-LCE-001 */
export function initializeLocalizationCatalogEditorUi(root:
HTMLElement, definition: LocalizationCatalogDefinition, publish?: (definition: LocalizationCatalogDefinition) => void): LocalizationCatalogEditorUi {
    const catalog = compileLocalizationCatalog(definition), editor = document.createElement("textarea"),
    locale = document.createElement("input"), key = document.createElement("input"), args = document.createElement("textarea"),
    save = document.createElement("button"), preview = document.createElement("button"), status = document.createElement("output");
    editor.value = new TextDecoder().decode(encodeLocalizationCatalog(catalog));
    locale.value = definition.defaultLocale;
    key.placeholder = "Message key";
    args.value = "{}";
    save.textContent = "Validate catalog";
    preview.textContent = "Preview message";
    root.replaceChildren(editor, locale, key, args, save, preview, status);
    const state = {} as State;
    const saveListener = () => {
        try {
            const next = candidate(editor.value), previous = state.catalog!;
            state.catalog = next;
            state.publish?.(copyLocalizationCatalog(next));
            destroyLocalizationCatalog(previous);
            status.textContent = `${next.messageCount} messages valid`;
        }
        catch (error) {
            status.textContent = error instanceof Error ? error.message : "Catalog is invalid";
        }
    };
    const previewListener = () => {
        try {
            const parsed: unknown = JSON.parse(args.value);
            if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed))
                throw new TypeError("Preview arguments must be an object");
            status.textContent = formatCatalogMessage(state
                .catalog!, locale.value, key.value, Object.freeze(parsed) as Readonly<Record<string, boolean | number | string>>);
        }
        catch (error) {
            status.textContent = error instanceof Error ? error.message : "Preview is invalid";
        }
    };
    const listeners = [saveListener, previewListener] as const;
    Object.assign(state, { editor, locale, key, args, save, preview, status, catalog,
        publish: publish ?? null, listeners, closed: false,
    });
    save.addEventListener("click", saveListener);
    preview.addEventListener("click", previewListener);
    const facade = Object.freeze(Object.defineProperties({}, { closed: { enumerable: true, get: () => state.closed } })) as LocalizationCatalogEditorUi;
    states.set(facade, state);
    return facade;
}
/** AX-LCE-002 */
export function replaceLocalizationCatalogEditorDefinition(owner: LocalizationCatalogEditorUi, definition: LocalizationCatalogDefinition): void {
    const state = requireUi(owner), next = compileLocalizationCatalog(definition), previous = state.catalog!;
    state.editor.value = new TextDecoder().decode(encodeLocalizationCatalog(next));
    state.locale.value = definition.defaultLocale;
    state.catalog = next;
    destroyLocalizationCatalog(previous);
}
/** AX-LCE-003 */
export function readLocalizationCatalogEditorDefinition(owner: LocalizationCatalogEditorUi): LocalizationCatalogDefinition {
    return copyLocalizationCatalog(requireUi(owner).catalog!);
}
/** AX-LCE-004 */
export function destroyLocalizationCatalogEditorUi(owner: LocalizationCatalogEditorUi): void {
    const state = states.get(owner);
    if (state === undefined || !Object.isFrozen(owner))
        throw new TypeError("localization editor is foreign");
    if (state.closed)
        return;
    state.save.removeEventListener("click", state.listeners[0]);
    state.preview.removeEventListener("click", state.listeners[1]);
    destroyLocalizationCatalog(state.catalog!);
    state.catalog = null;
    state.publish = null;
    state.closed = true;
}
