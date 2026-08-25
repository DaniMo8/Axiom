import assert from "node:assert/strict";
import test from "node:test";
import { destroyHudBindingUi, initializeHudBindingUi } from "../src/app/hud-binding-ui.ts";
class Element {
    value = "";
    valueAsNumber = 0;
    textContent = "";
    type = "";
    dataset: Record<string, string> = {};
    style: Record<string, string> = {};
    setAttribute(): void { }
    replaceChildren(): void { }
}
class Input extends Element {
}
class Select extends Element {
    override value = "progress";
}
class Button extends EventTarget {
    value = "";
    textContent = "";
    type = "";
    dataset: Record<string, string> = {};
    style: Record<string, string> = {};
    click() { this.dispatchEvent(new Event("click")); }
    setAttribute(): void { }
    replaceChildren(): void { }
}
class Output {
    textContent = "";
}
test("AX-APP-243/244 validate, retain on failure, replace and destroy HUD drafts", () => {
    const keys = ["hud-binding-id", "hud-owner-id",
        "hud-definition-id", "hud-widget-id"], controls = new Map<string, unknown>(), ids = ["1", "2", "3", "4"].map(value => value.repeat(32));
    keys.forEach((key, index) => { const input = new Input(); input.value = ids[index]!; controls.set(key, input); });
    const minimum = new Input(), maximum = new Input(), presentation = new Select(), button = new Button(), status = new Output();
    minimum.valueAsNumber = 0;
    maximum.valueAsNumber = 100;
    controls.set("hud-minimum", minimum);
    controls.set("hud-maximum", maximum);
    controls.set("hud-presentation", presentation);
    controls.set("hud-binding-apply", button);
    controls.set("hud-binding-status", status);
    for (const key of ["hud-layout-anchor-x", "hud-layout-anchor-y", "hud-layout-width", "hud-layout-height",
        "hud-layout-focus", "hud-layout-locale-key", "hud-layout-label"])
        controls.set(key, new Input());
    controls.set("hud-layout-role", new Select());
    controls.set("hud-layout-canvas", new Element());
    controls.set("hud-layout-apply", new Button());
    const prior = [globalThis.HTMLInputElement, globalThis.HTMLSelectElement, globalThis.HTMLButtonElement,
        globalThis.HTMLOutputElement, globalThis.HTMLElement, globalThis.document];
    Object.assign(globalThis, { HTMLInputElement: Input, HTMLSelectElement: Select, HTMLButtonElement: Button,
        HTMLOutputElement: Output, HTMLElement: Element, document: { createElement: () => new Button() } });
    try {
        const ui = initializeHudBindingUi({ getElementById: (id: string) => controls.get(id) ?? null } as unknown as Document);
        button.click();
        assert.equal(ui.bindingCount, 1);
        maximum.valueAsNumber = 0;
        button.click();
        assert.equal(ui.bindingCount, 1);
        assert.match(status.textContent, /rejected/u);
        destroyHudBindingUi(ui);
        destroyHudBindingUi(ui);
        assert.equal(ui.bindingCount, 0);
    }
    finally {
        Object.assign(globalThis, { HTMLInputElement: prior[0], HTMLSelectElement: prior[1], HTMLButtonElement: prior[2],
            HTMLOutputElement: prior[3], HTMLElement: prior[4], document: prior[5] });
    }
});
