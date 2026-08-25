import assert from "node:assert/strict";
import test from "node:test";
import { destroyProjectUi, initializeProjectUi, requestProjectUiOpen, setProjectUiChangePublisher, type ProjectUiChange } from "../src/app/project-ui.ts";
import { exportWorkspaceProject } from "../src/project/project-workspace.ts";
class FakeInput extends EventTarget {
    value = "";
    disabled = false;
    files: readonly {
        size: number;
        arrayBuffer: () => Promise<ArrayBuffer>;
    }[] | null = null;
    click(): void { this.dispatchEvent(new Event("click")); }
    change(): void { this.dispatchEvent(new Event("change")); }
    replaceChildren(..._values: unknown[]): void { }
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
class MemoryStorage {
    readonly values = new Map<string, string>();
    getItem(key: string): string | null { return this.values.get(key) ?? null; }
    setItem(key: string, value: string): void { this.values.set(key, value); }
}
Object.assign(globalThis, { HTMLInputElement: FakeInput, HTMLSelectElement: FakeInput, HTMLButtonElement: FakeButton,
    HTMLOutputElement: FakeOutput, Option: class { constructor(_text: string, _value: string) { } },
    localStorage: new MemoryStorage(), sessionStorage: new MemoryStorage() });
function fixture() {
    const document = new FakeDocument(), name = new FakeInput(), file = new FakeInput(), status = new FakeOutput();
    const newButton = new FakeButton(), openButton = new FakeButton(), saveButton = new FakeButton(), saveAsButton = new FakeButton();
    const recent = new FakeInput(), openRecent = new FakeButton();
    name.value = "Publisher Project";
    for (const [selector, value] of [["#project-name", name], ["#new-project", newButton], ["#open-project", openButton],
        ["#save-project", saveButton], ["#save-project-as", saveAsButton], ["#recent-project", recent],
        ["#open-recent-project", openRecent], ["#project-open-input", file], ["#project-status", status]] as const)
        document.elements.set(selector, value);
    return { document, name, file, status, newButton, openButton, saveButton };
}
async function settle(button: FakeButton): Promise<void> {
    for (let attempt = 0; attempt < 200 && button.disabled; attempt += 1)
        await new Promise<void>(resolve => setTimeout(resolve, 2));
}
test("AX-APP-069 publishes exact successful New/Open changes and removal suppresses publication", async () => {
    const view = fixture(), ui = await initializeProjectUi(view.document as unknown as Document);
    const original = exportWorkspaceProject(ui.workspace).bytes, changes: ProjectUiChange[] = [];
    setProjectUiChangePublisher(ui, async (change) => { changes.push(change); });
    view.newButton.click();
    await settle(view.newButton);
    assert.equal(changes.length, 1);
    assert.equal(changes[0]!.kind, "new");
    assert.equal(changes[0]!.revision, 0);
    assert.equal(changes[0]!.projectId, ui.workspace.projectId);
    assert.equal(Object.isFrozen(changes[0]), true);
    view.file.files = [{ size: original.byteLength, arrayBuffer: async () => original.slice().buffer as ArrayBuffer }];
    view.file.change();
    await settle(view.newButton);
    assert.equal(changes.length, 2);
    assert.equal(changes[1]!.kind, "open");
    assert.equal(changes[1]!.projectId, ui.workspace.projectId);
    setProjectUiChangePublisher(ui, null);
    view.newButton.click();
    await settle(view.newButton);
    assert.equal(changes.length, 2);
    destroyProjectUi(ui);
    assert.throws(() => setProjectUiChangePublisher(ui, null), /closed/u);
    assert.throws(() => setProjectUiChangePublisher(Object.freeze({}) as typeof ui, null), /foreign/u);
});
test("AX-APP-023 keeps the current project and offers safe choices for unreadable or newer files", async () => {
    const view = fixture(), ui = await initializeProjectUi(view.document as unknown as Document), before = ui.workspace.projectId;
    const receipt = await requestProjectUiOpen(ui, new Uint8Array([1, 2, 3]));
    assert.equal(receipt.outcome, "failed");
    assert.equal(ui.workspace.projectId, before);
    assert.match(view.status.textContent ?? "", /current project was kept; choose another file or create a new project/u);
    destroyProjectUi(ui);
});
test("AX-APP-069 retains the busy fence and restores project/runtime publication after rejection", async () => {
    const view = fixture(), ui = await initializeProjectUi(view.document as unknown as Document);
    let resume!: () => void, calls = 0;
    const pending = new Promise<void>(resolve => { resume = resolve; });
    setProjectUiChangePublisher(ui, async () => {
        calls += 1;
        if (calls === 1) {
            await pending;
            throw new Error("viewport denied");
        }
    });
    const before = ui.workspace.projectId;
    view.newButton.click();
    for (let attempt = 0; attempt < 100 && calls === 0; attempt += 1)
        await new Promise<void>(resolve => setTimeout(resolve, 0));
    assert.equal(calls, 1);
    assert.notEqual(ui.workspace.projectId, before);
    assert.equal(view.newButton.disabled, true);
    assert.throws(() => setProjectUiChangePublisher(ui, null), /in progress/u);
    resume();
    await settle(view.newButton);
    assert.equal(calls, 2);
    assert.equal(ui.workspace.projectId, before);
    assert.match(view.status.textContent ?? "", /synchronization failed and was rolled back: viewport denied/u);
    assert.equal(view.newButton.disabled, false);
    destroyProjectUi(ui);
});
