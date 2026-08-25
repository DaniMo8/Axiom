import assert from "node:assert/strict";
import test from "node:test";
import { destroyProjectUi, initializeProjectUi } from "../src/app/project-ui.ts";
class FakeInput extends EventTarget {
    value = "Save Location";
    disabled = false;
    files = null;
    click(): void { this.dispatchEvent(new Event("click")); }
    replaceChildren(..._values: unknown[]): void { }
}
class FakeButton extends EventTarget {
    disabled = false;
    click(): void { this.dispatchEvent(new Event("click")); }
}
class FakeOutput extends EventTarget {
    textContent: string | null = "";
}
class FakeAnchor {
    href = "";
    download = "";
    hidden = false;
    click(): void { }
    remove(): void { }
}
class FakeDocument {
    readonly elements = new Map<string, EventTarget>();
    readonly body = { append: (_anchor: FakeAnchor): void => { } };
    createElement(): FakeAnchor { return new FakeAnchor(); }
    querySelector<T>(selector: string): T | null { return (this.elements.get(selector) ?? null) as T | null; }
}
class MemoryStorage {
    readonly values = new Map<string, string>();
    getItem(key: string): string | null { return this.values.get(key) ?? null; }
    setItem(key: string, value: string): void { this.values.set(key, value); }
}
Object.assign(globalThis, { HTMLInputElement: FakeInput, HTMLButtonElement: FakeButton, HTMLOutputElement: FakeOutput,
    HTMLSelectElement: FakeInput, Option: class { constructor(_text: string, _value: string) { } },
    localStorage: new MemoryStorage(), sessionStorage: new MemoryStorage() });
function fixture() {
    const document = new FakeDocument(), name = new FakeInput(),
    file = new FakeInput(), status = new FakeOutput(), newButton = new FakeButton(), openButton = new FakeButton(), saveButton = new FakeButton(),
    saveAsButton = new FakeButton();
    const recent = new FakeInput(), openRecent = new FakeButton();
    for (const [selector, value] of [["#project-name", name], ["#new-project", newButton], ["#open-project", openButton],
        ["#save-project", saveButton], ["#save-project-as", saveAsButton], ["#recent-project", recent],
        ["#open-recent-project", openRecent], ["#project-open-input", file], ["#project-status", status]] as const)
        document.elements.set(selector, value);
    return { document, status, saveButton, saveAsButton };
}
async function settle(button: FakeButton): Promise<void> {
    for (let attempt = 0; attempt < 200 && button.disabled; attempt += 1)
        await new Promise<void>(resolve => setTimeout(resolve, 2));
}
test("AX-APP-023 writes portable Save through explicit chosen-location authority", async () => {
    const view = fixture();
    let written: Blob | null = null, closed = 0, options: Readonly<Record<string, unknown>> | null = null;
    Object.assign(globalThis, { showSaveFilePicker: async (value: Readonly<Record<string, unknown>>) => {
            options = value;
            return { createWritable: async () => ({ write: async (blob: Blob) => { written = blob; }, close: async () => { closed += 1; } }) };
        } });
    const ui = await initializeProjectUi(view.document as unknown as Document);
    try {
        view.saveButton.click();
        await settle(view.saveButton);
        const savedBlob = written as unknown as Blob, pickerOptions = options as unknown as Readonly<Record<string, unknown>>;
        assert.equal(closed, 1);
        assert.ok(savedBlob instanceof Blob && savedBlob.size > 2);
        assert.equal(savedBlob.type, "application/vnd.axiom.project-v2");
        assert.equal(pickerOptions["id"], "axiom-project");
        assert.match(String(pickerOptions["suggestedName"]), /\.axiom2$/u);
        assert.deepEqual(new Uint8Array(await savedBlob.arrayBuffer()).slice(0, 8), new TextEncoder().encode("AXIOMPK2"));
        assert.match(view.status.textContent ?? "", /saved to chosen location/u);
    }
    finally {
        destroyProjectUi(ui);
        Reflect.deleteProperty(globalThis, "showSaveFilePicker");
    }
});
test("AX-APP-023 keeps Save on the chosen file and Save As chooses a new file", async () => {
    const view = fixture();
    let pickerCalls = 0, writes = 0;
    Object.assign(globalThis, { showSaveFilePicker: async () => {
            pickerCalls += 1;
            return { createWritable: async () => ({ write: async () => { writes += 1; }, close: async () => { } }) };
        } });
    const ui = await initializeProjectUi(view.document as unknown as Document);
    try {
        view.saveButton.click();
        await settle(view.saveButton);
        view.saveButton.click();
        await settle(view.saveButton);
        assert.equal(pickerCalls, 1);
        view.saveAsButton.click();
        await settle(view.saveAsButton);
        assert.equal(pickerCalls, 2);
        assert.equal(writes, 3);
    }
    finally {
        destroyProjectUi(ui);
        Reflect.deleteProperty(globalThis, "showSaveFilePicker");
    }
});
test("AX-APP-023 contains picker cancellation without a download fallback", async () => {
    const view = fixture();
    let anchors = 0;
    view.document.createElement = () => { anchors += 1; return new FakeAnchor(); };
    Object.assign(globalThis, { showSaveFilePicker: async () => { const error = new Error("cancelled"); error.name = "AbortError"; throw error; } });
    const ui = await initializeProjectUi(view.document as unknown as Document);
    try {
        view.saveButton.click();
        await settle(view.saveButton);
        assert.equal(anchors, 0);
        assert.match(view.status.textContent ?? "", /Save failed: cancelled/u);
    }
    finally {
        destroyProjectUi(ui);
        Reflect.deleteProperty(globalThis, "showSaveFilePicker");
    }
});
