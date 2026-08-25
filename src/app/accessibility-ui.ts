import { createLocalePack, destroyLocalePack, formatLocalizedMessage, pseudoLocalizeText, type LocalePack } from "../localization/locale-pack.ts";
export interface AccessibilityUi {
    readonly closed: boolean;
}
interface State {
    root: HTMLElement;
    scale: HTMLInputElement;
    contrast: HTMLInputElement;
    reducedMotion: HTMLInputElement;
    locale: HTMLSelectElement;
    status: HTMLOutputElement;
    english: LocalePack;
    pseudo: LocalePack;
    pseudoRtl: LocalePack;
    listener: () => void;
    closed: boolean;
}
const states = new WeakMap<AccessibilityUi, State>();
function accessibilityElement<T extends Element>(value: T, constructor: {
    new (...args: never[]): T;
}, seen: Set<Element>): T {
    if (!(value instanceof constructor) || !value.isConnected || seen.has(value))
        throw new TypeError("accessibility UI element is invalid");
    seen.add(value);
    return value;
}
function applyAccessibility(state: State): void {
    const scale = Number(state.scale.value), locale = state.locale.value;
    if (!Number.isFinite(scale) || scale < 1 || scale > 1.5 || state.contrast.type !== "checkbox" || state.reducedMotion.type !== "checkbox"
        || locale !== "en" && locale !== "pseudo" && locale !== "pseudo-rtl")
        throw new RangeError("accessibility setting is invalid");
    state.root.style.setProperty("--axiom-ui-scale", String(scale));
    state.root.classList.toggle("axiom-high-contrast", state.contrast.checked);
    state.root.classList.toggle("axiom-reduced-motion", state.reducedMotion.checked);
    const pack = locale === "en" ? state.english
        : locale === "pseudo" ? state.pseudo : state.pseudoRtl;
    state.root.ownerDocument.documentElement.dir = pack.direction;
    state.root.ownerDocument.documentElement.lang = pack.locale;
    state.status.textContent = formatLocalizedMessage(pack, "ui.accessibility.status",
    Object.freeze({ scale: Math.round(scale * 100), contrast: state.contrast.checked ? "high contrast" : "standard contrast",
        motion: state.reducedMotion.checked ? "reduced motion" : "full motion" }));
}
/** AX-APP-131 */
export function initializeAccessibilityUi(root: HTMLElement, scale:
HTMLInputElement, contrast: HTMLInputElement, reducedMotion: HTMLInputElement, locale: HTMLSelectElement, status: HTMLOutputElement): AccessibilityUi {
    const seen = new Set<Element>();
    accessibilityElement(root, HTMLElement, seen);
    accessibilityElement(scale, HTMLInputElement, seen);
    accessibilityElement(contrast, HTMLInputElement, seen);
    accessibilityElement(reducedMotion, HTMLInputElement, seen);
    accessibilityElement(locale, HTMLSelectElement, seen);
    accessibilityElement(status, HTMLOutputElement, seen);
    if (scale.type !== "range" || contrast.type !== "checkbox"
        || reducedMotion.type !== "checkbox")
        throw new TypeError("accessibility UI control type is invalid");
    const englishMessage = "Accessibility: {scale}% UI, {contrast}, {motion}", english = createLocalePack("en", "ltr", Object.freeze([
        Object.freeze({ id: "ui.accessibility.status", value: englishMessage })
    ])), pseudo = createLocalePack("en-XA", "ltr", Object.freeze([
        Object.freeze({ id: "ui.accessibility.status", value: pseudoLocalizeText(englishMessage, "ltr") })
    ])), pseudoRtl = createLocalePack("ar-XB", "rtl", Object.freeze([
        Object.freeze({ id: "ui.accessibility.status", value: pseudoLocalizeText(englishMessage, "rtl") })
    ]));
    let state: State;
    const owner = Object.freeze(Object.defineProperty({}, "closed", { enumerable: true, get: () => state.closed })) as AccessibilityUi;
    const listener = () => {
        try {
            applyAccessibility(state);
        }
        catch (error) {
            state.status.textContent = `Accessibility failed: `
                + `${error instanceof Error ? error.message : "unknown error"}`;
        }
    };
    state = { root, scale, contrast, reducedMotion, locale, status,
        english, pseudo, pseudoRtl, listener, closed: false };
    states.set(owner, state);
    if (matchMedia("(prefers-reduced-motion: reduce)").matches)
        reducedMotion.checked = true;
    scale.addEventListener("input", listener);
    contrast.addEventListener("change", listener);
    reducedMotion.addEventListener("change", listener);
    locale.addEventListener("change", listener);
    applyAccessibility(state);
    return owner;
}
/** AX-APP-132 */
export function destroyAccessibilityUi(owner: AccessibilityUi): void {
    const state = states.get(owner);
    if (state === undefined || !Object.isFrozen(owner))
        throw new TypeError("accessibility UI is foreign");
    if (state.closed)
        return;
    state.closed = true;
    state.scale.removeEventListener("input", state.listener);
    state.contrast.removeEventListener("change", state.listener);
    state.reducedMotion.removeEventListener("change", state.listener);
    state.locale.removeEventListener("change", state.listener);
    state.root.style.removeProperty("--axiom-ui-scale");
    state.root.classList.remove("axiom-high-contrast", "axiom-reduced-motion");
    state.root.ownerDocument.documentElement.dir = "ltr";
    destroyLocalePack(state.english);
    destroyLocalePack(state.pseudo);
    destroyLocalePack(state.pseudoRtl);
}
