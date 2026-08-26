import { compileLocalizationCatalog, destroyLocalizationCatalog, type LocalizationCatalogDefinition } from "../game-data/localization-catalog.ts";
import { compileLocalizedCaptionTrack, copyLocalizedCaptionCues, decodeLocalizedCaptionTrack, destroyLocalizedCaptionTrack, encodeLocalizedCaptionTrack,
resolveLocalizedCaptions, type LocalizedCaptionCue, type LocalizedCaptionTrack } from "../audio/localized-caption-track.ts";
export interface LocalizedCaptionEditorUi {
    readonly closed: boolean;
}
interface State {
    editor: HTMLTextAreaElement;
    locale: HTMLInputElement;
    time: HTMLInputElement;
    validate: HTMLButtonElement;
    preview: HTMLButtonElement;
    status: HTMLOutputElement;
    track: LocalizedCaptionTrack | null;
    catalog: LocalizationCatalogDefinition;
    publish: ((cues: readonly LocalizedCaptionCue[]) => void) | null;
    listeners: readonly [
        () => void,
        () => void
    ];
    closed: boolean;
}
const states = new WeakMap<LocalizedCaptionEditorUi, State>();
function requireUi(owner: LocalizedCaptionEditorUi): State {
    const state = states.get(owner);
    if (state === undefined || state.closed || state.track === null || !Object.isFrozen(owner))
        throw new TypeError("caption editor is closed or foreign");
    return state;
}
function candidate(text: string): LocalizedCaptionTrack {
    if (text.length < 2 || text.length > 16777216)
        throw new RangeError("caption editor text is invalid");
    return decodeLocalizedCaptionTrack(new TextEncoder().encode(text));
}
/** AX-CPE-001 */
export function initializeLocalizedCaptionEditorUi(root: HTMLElement, cues: readonly LocalizedCaptionCue[],
catalog: LocalizationCatalogDefinition, publish?: (cues: readonly LocalizedCaptionCue[]) => void): LocalizedCaptionEditorUi {
    const track = compileLocalizedCaptionTrack(cues),
    editor = document.createElement("textarea"), locale = document.createElement("input"), time = document.createElement("input"), validate
    = document.createElement("button"), preview = document.createElement("button"), status = document.createElement("output"), state = {} as State;
    editor.value = new TextDecoder().decode(encodeLocalizedCaptionTrack(track));
    editor.setAttribute("aria-label", "Subtitle cues");
    locale.setAttribute("aria-label", "Subtitle preview locale");
    locale.value = catalog.defaultLocale;
    time.type = "number";
    time.min = "0";
    time.step = "0.01";
    time.value = "0";
    time.setAttribute("aria-label", "Subtitle preview time");
    validate.textContent = "Validate subtitles";
    preview.textContent = "Preview at time";
    status.setAttribute("role", "status"); status.setAttribute("aria-live", "polite");
    root.replaceChildren(editor, locale, time, validate, preview, status);
    const validateListener = () => {
        try {
            const next = candidate(editor.value), previous = state.track!;
            state.track = next;
            state.publish?.(copyLocalizedCaptionCues(next));
            destroyLocalizedCaptionTrack(previous);
            status.textContent = `${next.cueCount} subtitle cues valid`;
        }
        catch (error) {
            status.textContent = error instanceof Error ? error.message : "Subtitles are invalid";
        }
    };
    const previewListener = () => {
        try {
            const activeCatalog = compileLocalizationCatalog(state.catalog);
            try {
                const captions = resolveLocalizedCaptions(state.track!, activeCatalog, locale.value, Number(time.value));
                status.textContent = captions.map(cue => cue.speaker === null ? cue.text : `${cue.speaker}: ${cue.text}`).join(" · ") || "No active subtitle";
            }
            finally {
                destroyLocalizationCatalog(activeCatalog);
            }
        }
        catch (error) {
            status.textContent = error instanceof Error ? error.message : "Subtitle preview is invalid";
        }
    };
    const listeners = [validateListener, previewListener] as const;
    Object.assign(state, { editor, locale, time, validate, preview, status,
        track, catalog, publish: publish ?? null, listeners, closed: false });
    validate.addEventListener("click", validateListener);
    preview.addEventListener("click", previewListener);
    const facade = Object.freeze(Object.defineProperties({}, {
        closed: { enumerable: true, get: () => state.closed },
    })) as LocalizedCaptionEditorUi;
    states.set(facade, state);
    return facade;
}
/** AX-CPE-002 */
export function replaceLocalizedCaptionEditorCues(owner: LocalizedCaptionEditorUi, cues: readonly LocalizedCaptionCue[]): void {
    const state = requireUi(owner), next = compileLocalizedCaptionTrack(cues), previous = state.track!;
    state.track = next;
    state.editor.value = new TextDecoder().decode(encodeLocalizedCaptionTrack(next));
    destroyLocalizedCaptionTrack(previous);
}
/** AX-CPE-003 */
export function replaceLocalizedCaptionEditorCatalog(owner: LocalizedCaptionEditorUi, catalog: LocalizationCatalogDefinition): void {
    const compiled = compileLocalizationCatalog(catalog);
    destroyLocalizationCatalog(compiled);
    requireUi(owner).catalog = catalog;
}
/** AX-CPE-004 */
export function readLocalizedCaptionEditorCues(owner: LocalizedCaptionEditorUi): readonly LocalizedCaptionCue[] {
    return copyLocalizedCaptionCues(requireUi(owner).track!);
}
/** AX-CPE-005 */
export function focusLocalizedCaptionCue(owner: LocalizedCaptionEditorUi, cueId: string): void {
    const state = requireUi(owner), cue = copyLocalizedCaptionCues(state.track!).find(value => value.id === cueId);
    if (cue === undefined)
        throw new RangeError("caption cue does not exist");
    state.time.value = String(cue.startSeconds);
    state.editor.focus();
    state.status.textContent = `Selected ${cue.id}`;
}
/** AX-CPE-006 */
export function destroyLocalizedCaptionEditorUi(owner: LocalizedCaptionEditorUi): void {
    const state = states.get(owner);
    if (state === undefined || !Object.isFrozen(owner))
        throw new TypeError("caption editor is foreign");
    if (state.closed)
        return;
    state.validate.removeEventListener("click", state.listeners[0]);
    state.preview.removeEventListener("click", state.listeners[1]);
    destroyLocalizedCaptionTrack(state.track!);
    state.track = null;
    state.publish = null;
    state.closed = true;
}
