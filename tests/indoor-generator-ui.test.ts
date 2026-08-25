import assert from "node:assert/strict";
import test from "node:test";
import { destroyIndoorGeneratorUi, initializeIndoorGeneratorUi, invalidateIndoorGeneratorUiPreview } from "../src/app/indoor-generator-ui.ts";
class FakeInput extends EventTarget {
    value = "";
    disabled = false;
    get valueAsNumber(): number { return Number(this.value); }
    input(): void { this.dispatchEvent(new Event("input")); }
}
class FakeSelect extends FakeInput {
}
class FakeButton extends EventTarget {
    disabled = false;
    click(): void { this.dispatchEvent(new Event("click")); }
}
class FakeOutput extends EventTarget {
    textContent: string | null = "";
}
class FakeDocument {
    readonly elements = new Map<string, EventTarget>();
    querySelector<T>(selector: string): T | null { return (this.elements.get(selector) ?? null) as T | null; }
}
Object.assign(globalThis, { HTMLInputElement: FakeInput, HTMLSelectElement: FakeSelect,
    HTMLButtonElement: FakeButton, HTMLOutputElement: FakeOutput });
function fixture(): {
    document: FakeDocument;
    seed: FakeInput;
    rooms: FakeInput;
    name: FakeInput;
    topology: FakeSelect;
    preview: FakeButton;
    save: FakeButton;
    status: FakeOutput;
} {
    const document = new FakeDocument(), seed = new FakeInput(), rooms = new FakeInput(), name = new FakeInput();
    const topology = new FakeSelect(), preview = new FakeButton(), save = new FakeButton(), status = new FakeOutput();
    const editRoom = new FakeInput(), editX = new FakeInput(), editY = new FakeInput(), editZ = new FakeInput(), editApply = new FakeButton();
    seed.value = "7";
    rooms.value = "16";
    name.value = "Generated";
    topology.value = "linear";
    editRoom.value = editX.value = editY.value = editZ.value = "0";
    for (const [selector, value] of [["#indoor-seed", seed], ["#indoor-room-count", rooms], ["#indoor-scene-name", name],
        ["#indoor-topology", topology], ["#indoor-preview", preview], ["#indoor-save", save],
        ["#indoor-edit-room", editRoom], ["#indoor-edit-x", editX], ["#indoor-edit-y", editY], ["#indoor-edit-z", editZ],
        ["#indoor-edit-apply", editApply],
        ["#indoor-generator-status", status]] as const)
        document.elements.set(selector, value);
    return { document, seed, rooms, name, topology, preview, save, status };
}
const settle = async (): Promise<void> => {
    for (let index = 0; index < 8; index += 1)
        await Promise.resolve();
};
test("AX-APP-064 previews, invalidates changed settings, and saves exact validated settings", async () => {
    const view = fixture(), calls: Array<readonly [
        string,
        number,
        number,
        string,
        string
    ]> = [];
    const ui = initializeIndoorGeneratorUi(view.document as unknown as Document, {
        preview: async (settings) => {
            calls.push(["preview", settings.seed, settings.roomCount, settings.sceneName, settings.topology]);
            return Object.freeze({ roomCount: settings.roomCount, elapsedMilliseconds: 2.5, message: "Preview ready" });
        },
        save: async (settings) => {
            calls.push(["save", settings.seed, settings.roomCount, settings.sceneName, settings.topology]);
            return Object.freeze({ roomCount: settings.roomCount, elapsedMilliseconds: 4, message: "Saved" });
        },
    });
    assert.equal(view.save.disabled, true);
    view.preview.click();
    await settle();
    assert.equal(ui.previewReady, true);
    assert.equal(view.save.disabled, false);
    assert.match(view.status.textContent ?? "", /Preview ready/u);
    view.rooms.value = "24";
    view.rooms.input();
    assert.equal(ui.previewReady, false);
    assert.equal(view.save.disabled, true);
    view.preview.click();
    await settle();
    view.save.click();
    await settle();
    assert.deepEqual(calls, [["preview", 7, 16, "Generated", "linear"],
        ["preview", 7, 24, "Generated", "linear"], ["save", 7, 24, "Generated", "linear"]]);
    assert.equal(ui.previewReady, false);
    assert.match(view.status.textContent ?? "", /Saved/u);
    destroyIndoorGeneratorUi(ui);
    destroyIndoorGeneratorUi(ui);
    assert.equal(ui.closed, true);
    assert.throws(() => destroyIndoorGeneratorUi(Object.freeze({}) as typeof ui), /foreign/u);
});
test("AX-APP-070 invalidates preview authority atomically and validates lifecycle", async () => {
    const view = fixture(), ui = initializeIndoorGeneratorUi(view.document as unknown as Document, {
        preview: async (settings) => Object.freeze({ roomCount: settings.roomCount, elapsedMilliseconds: 1, message: "Ready" }),
        save: async (settings) => Object.freeze({ roomCount: settings.roomCount, elapsedMilliseconds: 1, message: "Saved" }),
    });
    view.preview.click();
    await settle();
    assert.equal(ui.previewReady, true);
    assert.equal(view.save.disabled, false);
    invalidateIndoorGeneratorUiPreview(ui, "Scene changed");
    invalidateIndoorGeneratorUiPreview(ui, "Scene changed again");
    assert.equal(ui.previewReady, false);
    assert.equal(view.save.disabled, true);
    assert.equal(view.status.textContent, "Scene changed again");
    assert.throws(() => invalidateIndoorGeneratorUiPreview(ui, "\ud800"), /Unicode/u);
    destroyIndoorGeneratorUi(ui);
    assert.throws(() => invalidateIndoorGeneratorUiPreview(ui, "closed"), /closed/u);
});
test("AX-APP-064 contains validation/failure, rejects reentrancy, and stays closed after await", async () => {
    const view = fixture();
    let calls = 0, resume!: (value: Readonly<{
        roomCount: number;
        elapsedMilliseconds: number;
        message: string;
    }>) => void;
    const pendingResult = new Promise<Readonly<{
        roomCount: number;
        elapsedMilliseconds: number;
        message: string;
    }>>(resolve => { resume = resolve; });
    const ui = initializeIndoorGeneratorUi(view.document as unknown as Document, {
        preview: async () => { calls += 1; return pendingResult; },
        save: async () => { throw new Error("save denied"); },
    });
    view.seed.value = "4294967296";
    view.preview.click();
    await settle();
    assert.equal(calls, 0);
    assert.match(view.status.textContent ?? "", /invalid/u);
    view.seed.value = "1";
    view.preview.click();
    view.preview.click();
    await settle();
    assert.equal(calls, 1);
    assert.equal(ui.busy, true);
    destroyIndoorGeneratorUi(ui);
    resume(Object.freeze({ roomCount: 16, elapsedMilliseconds: 1, message: "Too late" }));
    await settle();
    assert.equal(ui.closed, true);
    assert.equal(view.preview.disabled, true);
    assert.equal(view.save.disabled, true);
});
