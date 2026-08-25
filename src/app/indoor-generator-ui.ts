export interface IndoorGeneratorSettings {
    readonly seed: number;
    readonly roomCount: number;
    readonly sceneName: string;
    readonly topology: "linear" | "branched";
}
export interface IndoorGeneratorResult {
    readonly roomCount: number;
    readonly elapsedMilliseconds: number;
    readonly message: string;
}
export interface IndoorGeneratorUiCallbacks {
    readonly preview: (settings: IndoorGeneratorSettings) => Promise<IndoorGeneratorResult>;
    readonly save: (settings: IndoorGeneratorSettings) => Promise<IndoorGeneratorResult>;
}
export interface IndoorGeneratorUi {
    readonly busy: boolean;
    readonly previewReady: boolean;
    readonly closed: boolean;
}
interface State {
    readonly inputs: readonly [
        HTMLInputElement,
        HTMLInputElement,
        HTMLInputElement,
        HTMLSelectElement
    ];
    readonly preview: HTMLButtonElement;
    readonly save: HTMLButtonElement;
    readonly status: HTMLOutputElement;
    readonly callbacks: IndoorGeneratorUiCallbacks;
    readonly onInput: EventListener;
    readonly onPreview: EventListener;
    readonly onSave: EventListener;
    busy: boolean;
    previewReady: boolean;
    closed: boolean;
}
const states = new WeakMap<IndoorGeneratorUi, State>();
function indoorGeneratorElement<T extends Element>(root: Document, selector: string, constructor: {
    new (...args: never[]): T;
}): T {
    const element = root.querySelector(selector);
    if (!(element instanceof constructor))
        throw new TypeError(`indoor generator is missing ${selector}`);
    return element;
}
function readIndoorGeneratorSettings(inputs: readonly [
    HTMLInputElement,
    HTMLInputElement,
    HTMLInputElement,
    HTMLSelectElement
]): IndoorGeneratorSettings {
    const seed = inputs[0].valueAsNumber, roomCount = inputs[1].valueAsNumber, sceneName = inputs[2].value.trim();
    const topology = inputs[3].value;
    if (!Number.isInteger(seed) || seed < 0 || seed > 0xffffffff || !Number.isInteger(roomCount) || roomCount < 2 || roomCount > 128
        || sceneName.length < 1 || sceneName.length > 256 || topology !== "linear" && topology !== "branched")
        throw new RangeError("indoor generator settings are invalid");
    for (let index = 0; index < sceneName.length; index += 1) {
        const unit = sceneName.charCodeAt(index);
        if (unit >= 0xd800 && unit <= 0xdbff) {
            const low = sceneName.charCodeAt(index + 1);
            if (!Number.isInteger(low) || low < 0xdc00 || low > 0xdfff)
                throw new RangeError("indoor generator scene name Unicode is invalid");
            index += 1;
        }
        else if (unit >= 0xdc00 && unit <= 0xdfff)
            throw new RangeError("indoor generator scene name Unicode is invalid");
    }
    return Object.freeze({ seed, roomCount, sceneName, topology });
}
function validateIndoorGeneratorResult(value: unknown): IndoorGeneratorResult {
    if (typeof value !== "object" || value === null || Array.isArray(value) || !Object.isFrozen(value)
        || JSON.stringify(Object.keys(value)) !== '["roomCount","elapsedMilliseconds","message"]')
        throw new TypeError("indoor generator callback result is invalid");
    const result = value as Record<string, unknown>;
    if (!Number.isInteger(result["roomCount"]) || (result["roomCount"] as number) < 1 || (result["roomCount"] as number) > 128
        || typeof result["elapsedMilliseconds"] !== "number" || !Number.isFinite(result["elapsedMilliseconds"])
        || result["elapsedMilliseconds"] < 0 || result["elapsedMilliseconds"] > 60000
        || typeof result["message"] !== "string" || result["message"].length < 1 || result["message"].length > 512)
        throw new RangeError("indoor generator callback result is invalid");
    return value as IndoorGeneratorResult;
}
/** AX-APP-064 */
export function initializeIndoorGeneratorUi(root: Document, callbacks: IndoorGeneratorUiCallbacks): IndoorGeneratorUi {
    if (typeof callbacks !== "object" || callbacks === null || typeof callbacks.preview !== "function"
        || typeof callbacks.save !== "function")
        throw new TypeError("indoor generator callbacks are invalid");
    const inputs = Object.freeze([
        indoorGeneratorElement(root, "#indoor-seed", HTMLInputElement),
        indoorGeneratorElement(root, "#indoor-room-count", HTMLInputElement),
        indoorGeneratorElement(root, "#indoor-scene-name", HTMLInputElement),
        indoorGeneratorElement(root, "#indoor-topology", HTMLSelectElement),
    ]) as readonly [
        HTMLInputElement,
        HTMLInputElement,
        HTMLInputElement,
        HTMLSelectElement
    ];
    const preview = indoorGeneratorElement(root, "#indoor-preview", HTMLButtonElement);
    const save = indoorGeneratorElement(root, "#indoor-save", HTMLButtonElement);
    const status = indoorGeneratorElement(root, "#indoor-generator-status", HTMLOutputElement);
    let facade: IndoorGeneratorUi;
    const sync = (state: State): void => {
        preview.disabled = state.busy || state.closed;
        save.disabled = state.busy || state.closed || !state.previewReady;
        for (const input of inputs)
            input.disabled = state.busy || state.closed;
    };
    const errorMessage = (error: unknown): string => {
        const message = error instanceof Error ? error.message : "unknown error";
        return `Scene generation failed: ${message.length > 480 ? `${message.slice(0, 479)}…` : message}`;
    };
    const run = async (kind: "preview" | "save"): Promise<void> => {
        const state = states.get(facade)!;
        if (state.busy || state.closed || kind === "save" && !state.previewReady)
            return;
        let settings: IndoorGeneratorSettings;
        try {
            settings = readIndoorGeneratorSettings(inputs);
        }
        catch (error) {
            status.textContent = errorMessage(error);
            return;
        }
        state.busy = true;
        sync(state);
        status.textContent = kind === "preview" ? "Generating preview…" : "Saving blockout…";
        try {
            const result = validateIndoorGeneratorResult(await state.callbacks[kind](settings));
            if (state.closed)
                return;
            state.previewReady = kind === "preview";
            status.textContent = `${result.message} · ${result.roomCount} rooms · ${result.elapsedMilliseconds.toFixed(1)} ms`;
        }
        catch (error) {
            if (state.closed)
                return;
            if (kind === "preview")
                state.previewReady = false;
            status.textContent = errorMessage(error);
        }
        finally {
            state.busy = false;
            if (!state.closed)
                sync(state);
        }
    };
    const state: State = { inputs, preview, save, status, callbacks,
        onInput: (() => {
            if (state.closed || state.busy)
                return;
            state.previewReady = false;
            save.disabled = true;
            status.textContent = "Settings changed. Generate a new preview before saving.";
        }) as EventListener,
        onPreview: (() => { void run("preview"); }) as EventListener,
        onSave: (() => { void run("save"); }) as EventListener,
        busy: false, previewReady: false, closed: false };
    facade = Object.freeze(Object.defineProperties({}, { busy: { enumerable: true, get: () => state.busy },
        previewReady: { enumerable: true, get: () => state.previewReady }, closed: { enumerable: true, get: () => state.closed } })) as IndoorGeneratorUi;
    states.set(facade, state);
    for (const input of inputs)
        input.addEventListener("input", state.onInput);
    preview.addEventListener("click", state.onPreview);
    save.addEventListener("click", state.onSave);
    sync(state);
    return facade;
}
/** AX-APP-065 */
export function destroyIndoorGeneratorUi(ui: IndoorGeneratorUi): void {
    const state = states.get(ui);
    if (state === undefined || !Object.isFrozen(ui))
        throw new TypeError("indoor generator UI is foreign");
    if (state.closed)
        return;
    for (const input of state.inputs)
        input.removeEventListener("input", state.onInput);
    state.preview.removeEventListener("click", state.onPreview);
    state.save.removeEventListener("click", state.onSave);
    state.closed = true;
    state.previewReady = false;
    state.preview.disabled = true;
    state.save.disabled = true;
    for (const input of state.inputs)
        input.disabled = true;
}
/** AX-APP-070 */
export function invalidateIndoorGeneratorUiPreview(ui: IndoorGeneratorUi, message: string): void {
    const state = states.get(ui);
    if (state === undefined || !Object.isFrozen(ui) || state.closed)
        throw new TypeError("indoor generator UI is closed or foreign");
    if (typeof message !== "string" || message.length < 1 || message.length > 512)
        throw new RangeError("indoor generator invalidation message is invalid");
    for (let index = 0; index < message.length; index += 1) {
        const unit = message.charCodeAt(index);
        if (unit >= 0xd800 && unit <= 0xdbff) {
            const low = message.charCodeAt(index + 1);
            if (!Number.isInteger(low) || low < 0xdc00 || low > 0xdfff)
                throw new RangeError("indoor generator invalidation Unicode is invalid");
            index += 1;
        }
        else if (unit >= 0xdc00 && unit <= 0xdfff)
            throw new RangeError("indoor generator invalidation Unicode is invalid");
    }
    state.previewReady = false;
    state.save.disabled = true;
    state.status.textContent = message;
}
