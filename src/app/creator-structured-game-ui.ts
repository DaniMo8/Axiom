interface EditorDefinition { readonly id: string; readonly title: string; readonly columns: readonly string[]; }
interface EditorState {
    readonly textarea: HTMLTextAreaElement;
    readonly host: HTMLElement;
    readonly listeners: Array<readonly [EventTarget, string, EventListener]>;
    last: string;
}
export interface CreatorStructuredGameUi { readonly closed: boolean; readonly editorCount: number; }
const definitions = Object.freeze([
    Object.freeze({ id: "game-input-actions", title: "Input actions", columns: Object.freeze(["Action ID", "Name", "Bindings"]) }),
    Object.freeze({ id: "game-objectives", title: "Objectives", columns: Object.freeze(["Objective ID", "Description"]) }),
    Object.freeze({ id: "game-lose-conditions", title: "Lose conditions", columns: Object.freeze(["Condition ID", "Description"]) }),
    Object.freeze({ id: "game-scene-transitions", title: "Scene transitions", columns: Object.freeze(["Transition ID", "From Scene", "Event", "To Scene"]) }),
    Object.freeze({ id: "game-input-contexts", title: "Input profiles", columns: Object.freeze(["Profile ID", "Priority", "Devices", "Accessibility"]) })
] satisfies readonly EditorDefinition[]);
const owners = new WeakMap<CreatorStructuredGameUi, { readonly editors: readonly EditorState[]; closed: boolean }>();
function rows(text: string, count: number): string[][] {
    return text.split(/\r?\n/u).map(line => line.trim()).filter(Boolean).map(line => {
        const values = line.split("|").map(value => value.trim()).slice(0, count); while (values.length < count) values.push(""); return values;
    });
}
function serialize(host: HTMLElement): string {
    return [...host.querySelectorAll<HTMLElement>("[data-structured-row]")].map(row => [...row.querySelectorAll<HTMLInputElement>("input")]
        .map(input => input.value.trim()).join(" | ")).filter(line => line.replaceAll("|", "").trim().length > 0).join("\n");
}
function render(definition: EditorDefinition, state: EditorState): void {
    state.host.replaceChildren();
    const heading = document.createElement("div"); heading.className = "structured-editor-heading";
    const title = document.createElement("h3"); title.textContent = definition.title;
    const add = document.createElement("button"); add.type = "button"; add.textContent = `Add ${definition.title.replace(/s$/u, "")}`;
    heading.append(title, add); state.host.append(heading);
    const publish = () => {
        state.last = serialize(state.host); state.textarea.value = state.last;
        state.textarea.dispatchEvent(new Event("input", { bubbles: true }));
    };
    const addRow = (values: readonly string[]) => {
        const row = document.createElement("div"); row.dataset["structuredRow"] = "true"; row.className = "structured-editor-row";
        for (let index = 0; index < definition.columns.length; index += 1) {
            const label = document.createElement("label"); label.textContent = definition.columns[index]!;
            const input = document.createElement("input"); input.type = index === 1 && definition.id === "game-input-contexts" ? "number" : "text";
            input.value = values[index] ?? ""; input.setAttribute("aria-label", `${definition.title} ${definition.columns[index]}`);
            input.addEventListener("input", publish); label.append(input); row.append(label);
        }
        const remove = document.createElement("button"); remove.type = "button"; remove.textContent = "Remove";
        remove.addEventListener("click", () => { row.remove(); publish(); }); row.append(remove); state.host.append(row);
    };
    const values = rows(state.textarea.value, definition.columns.length); for (const value of values) addRow(value);
    add.addEventListener("click", () => {
        addRow(Object.freeze([])); publish();
        state.host.querySelector<HTMLInputElement>("[data-structured-row]:last-child input")?.focus();
    });
    state.last = state.textarea.value;
}
/** AX-APP-611 */
export function initializeCreatorStructuredGameUi(documentValue: Document): CreatorStructuredGameUi {
    if (documentValue === null || typeof documentValue.querySelector !== "function") throw new TypeError("structured Game document is invalid");
    const editors = definitions.map(definition => {
        const textarea = documentValue.querySelector<HTMLTextAreaElement>(`#${definition.id}`);
        if (textarea === null || !textarea.isConnected) throw new Error(`structured Game editor is missing ${definition.id}`);
        textarea.classList.add("developer-source");
        const host = documentValue.createElement("section"); host.className = "structured-editor"; host.setAttribute("aria-label", definition.title);
        textarea.before(host); const state: EditorState = { textarea, host, listeners: [], last: "" }; render(definition, state);
        const refresh = (() => { if (textarea.value !== state.last) render(definition, state); }) as EventListener;
        host.addEventListener("focusin", refresh); state.listeners.push([host, "focusin", refresh]); return state;
    });
    const state = { editors: Object.freeze(editors), closed: false }, facade = Object.freeze(Object.defineProperties({}, {
        closed: { enumerable: true, get: () => state.closed }, editorCount: { enumerable: true, value: editors.length }
    })) as CreatorStructuredGameUi; owners.set(facade, state); return facade;
}
/** AX-APP-612 */
export function destroyCreatorStructuredGameUi(facade: CreatorStructuredGameUi): void {
    const state = owners.get(facade); if (state === undefined || !Object.isFrozen(facade)) throw new TypeError("structured Game editor is foreign");
    if (state.closed) return; state.closed = true;
    for (const editor of state.editors) { for (const [target, type, listener] of editor.listeners) target.removeEventListener(type, listener);
        editor.host.remove(); editor.textarea.classList.remove("developer-source"); }
}
