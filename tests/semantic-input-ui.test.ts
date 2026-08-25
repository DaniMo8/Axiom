import test from "node:test";
import assert from "node:assert/strict";
import { addSemanticInputAlternative, createSemanticPlayControllerFactory,
destroySemanticInputUi, initializeSemanticInputUi, setSemanticInputBinding } from "../src/app/semantic-input-ui.ts";
class Element extends EventTarget {
    isConnected = true;
}
class Input extends Element {
    type = "text";
    value = "";
}
class Button extends Element {
    click() { this.dispatchEvent(new Event("click")); }
}
class Output extends Element {
    textContent: string | null = "";
}
class WindowTarget extends EventTarget {
    setInterval = setInterval;
    clearInterval = clearInterval;
}
Object.assign(globalThis, { HTMLInputElement: Input, HTMLButtonElement: Button, HTMLOutputElement: Output,
    window: new WindowTarget(), document: new EventTarget() });
const key = (type: string, code: string) => {
    const event = new Event(type) as Event & {
        code: string;
    };
    event.code = code;
    return event;
};
test("AX-APP-133 captures physical keys, resolves on its fixed tick, remaps, and releases blur", async () => {
    const input = new Input(), button = new Button(), status = new Output(), ui
    = initializeSemanticInputUi(input as unknown as HTMLInputElement, button as unknown as HTMLButtonElement, status as unknown as HTMLOutputElement);
    window.dispatchEvent(key("keydown", "Space"));
    await new Promise(resolve => setTimeout(resolve, 25));
    assert.match(status.textContent ?? "", /Jump/u);
    setSemanticInputBinding(ui, 0, "Key:KeyK", 1, 0);
    addSemanticInputAlternative(ui, 1, "Key:KeyL", 1, 0);
    window.dispatchEvent(key("keydown", "KeyL"));
    await new Promise(resolve => setTimeout(resolve, 25));
    assert.match(status.textContent ?? "", /Jump/u);
    window.dispatchEvent(key("keyup", "KeyL"));
    assert.throws(() => setSemanticInputBinding(ui, 99, "Key:KeyK", 1, 0), /invalid/u);
    window.dispatchEvent(new Event("blur"));
    await new Promise(resolve => setTimeout(resolve, 25));
    assert.match(status.textContent ?? "", /no actions/u);
    input.value = "KeyJ";
    button.click();
    assert.match(status.textContent ?? "", /KeyJ/u);
    window.dispatchEvent(key("keydown", "Space"));
    await new Promise(resolve => setTimeout(resolve, 25));
    assert.equal(status.textContent, "Jump remapped to KeyJ.");
    window.dispatchEvent(key("keydown", "KeyJ"));
    await new Promise(resolve => setTimeout(resolve, 25));
    assert.match(status.textContent ?? "", /Jump/u);
    const factory = createSemanticPlayControllerFactory(ui), binding = factory(Object.freeze({
        mapping: Object.freeze({ moveOffset: 0, lookOffset: 2, jumpOffset: 4, interactOffset: 5, moveSpeed: 5, lookSensitivity: 2 }),
        yaw: 0, pitch: 0, gravity: 9.81, jumpSpeed: 5, pitchLimit: 1.4
    }));
    assert.throws(() => addSemanticInputAlternative(ui, 1, "Key:KeyM", 1, 0), /invalid/u);
    assert.equal(binding.owner.closed, false);
    binding.destroy();
    binding.destroy();
    assert.equal(binding.owner.closed, true);
    destroySemanticInputUi(ui);
    destroySemanticInputUi(ui);
    assert.equal(ui.closed, true);
});
test("AX-APP-133 validates distinct connected native controls", () => {
    const input = new Input(), button = new Button(), status = new Output();
    status.isConnected = false;
    assert.throws(() => initializeSemanticInputUi(input as unknown as HTMLInputElement,
    button as unknown as HTMLButtonElement, status as unknown as HTMLOutputElement), /invalid/u);
});
