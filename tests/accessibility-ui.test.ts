import test from "node:test";
import assert from "node:assert/strict";
import { destroyAccessibilityUi, initializeAccessibilityUi } from "../src/app/accessibility-ui.ts";
class Classes {
    values = new Set<string>();
    toggle(name: string, active: boolean) { active ? this.values.add(name) : this.values.delete(name); }
    remove(...names: string[]) {
        for (const name of names)
            this.values.delete(name);
    }
}
class Style {
    values = new Map<string, string>();
    setProperty(name: string, value: string) { this.values.set(name, value); }
    removeProperty(name: string) { this.values.delete(name); return ""; }
}
class Element extends EventTarget {
    isConnected = true;
    ownerDocument!: {
        documentElement: {
            dir: string;
            lang: string;
        };
    };
}
class Html extends Element {
    style = new Style();
    classList = new Classes();
}
class Input extends Element {
    type = "";
    value = "";
    checked = false;
    input() { this.dispatchEvent(new Event("input")); }
    change() { this.dispatchEvent(new Event("change")); }
}
class Select extends Element {
    value = "en";
    change() { this.dispatchEvent(new Event("change")); }
}
class Output extends Element {
    textContent: string | null = "";
}
Object.assign(globalThis, { HTMLElement: Html, HTMLInputElement: Input, HTMLSelectElement: Select, HTMLOutputElement: Output,
    matchMedia: () => ({ matches: false }) });
function fixture() {
    const documentElement = { dir: "ltr", lang: "en" }, ownerDocument = { documentElement },
    root = new Html(), scale = new Input(), contrast = new Input(), reduced = new Input(), locale = new Select(), status = new Output();
    for (const element of [root, scale, contrast, reduced,
        locale, status])
        element.ownerDocument = ownerDocument;
    scale.type = "range";
    scale.value = "1";
    contrast.type = "checkbox";
    reduced.type = "checkbox";
    return { documentElement, root, scale, contrast, reduced, locale, status };
}
test("AX-APP-131 applies scale, contrast, motion, and pseudo RTL as plain status", () => {
    const view = fixture(), ui = initializeAccessibilityUi(view
        .root as unknown as HTMLElement, view.scale as unknown as HTMLInputElement, view.contrast as unknown as HTMLInputElement,
        view.reduced as unknown as HTMLInputElement, view.locale as unknown as HTMLSelectElement, view.status as unknown as HTMLOutputElement);
    assert.match(view.status.textContent ?? "", /100%/u);
    view.scale.value = "1.5";
    view.scale.input();
    view.contrast.checked = true;
    view.contrast.change();
    view.reduced.checked = true;
    view.reduced.change();
    view.locale.value = "pseudo-rtl";
    view.locale.change();
    assert.equal(view.documentElement.dir, "rtl");
    assert.equal(view.root.classList.values.has("axiom-high-contrast"), true);
    assert.equal(view.root.style.values.get("--axiom-ui-scale"), "1.5");
    destroyAccessibilityUi(ui);
    destroyAccessibilityUi(ui);
    assert.equal(ui.closed, true);
    assert.equal(view.documentElement.dir, "ltr");
});
test("AX-APP-131 validates connected distinct native controls before listeners", () => {
    const view = fixture();
    view.status.isConnected = false;
    assert.throws(() => initializeAccessibilityUi(view
        .root as unknown as HTMLElement, view.scale as unknown as HTMLInputElement, view.contrast as unknown as HTMLInputElement, view
        .reduced as unknown as HTMLInputElement, view.locale as unknown as HTMLSelectElement, view.status as unknown as HTMLOutputElement), /invalid/u);
});
