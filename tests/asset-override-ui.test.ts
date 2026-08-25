import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { parseGlb, parseGltfScene, type DecodedGltfScene } from "../src/assets/glb-scene.ts";
import { bindAssetOverrideScene, clearAssetOverrideScene,
destroyAssetOverrideUi, initializeAssetOverrideUi, readAssetOverrideSnapshot, setAssetOverridePublisher } from "../src/app/asset-override-ui.ts";
class FakeElement extends EventTarget {
    value = "";
    textContent: string | null = "";
    disabled = false;
    checked = false;
    children: FakeElement[] = [];
    readonly ownerDocument: FakeDocument;
    constructor(owner: FakeDocument) { super(); this.ownerDocument = owner; }
    replaceChildren(): void { this.children.length = 0; this.value = ""; }
    append(child: FakeElement): void {
        this.children.push(child);
        if (this.value === "")
            this.value = child.value;
    }
    click(): void { this.dispatchEvent(new Event("click")); }
}
class FakeDocument {
    readonly elements = new Map<string, FakeElement>();
    createElement(): FakeElement { return new FakeElement(this); }
    querySelector<T>(selector: string): T | null { return (this.elements.get(selector) ?? null) as T | null; }
}
const selectors = ["#override-joint", "#override-joint-name", "#override-translation", "#override-rotation",
    "#override-scale", "#override-apply-joint", "#override-clip", "#override-trim-start", "#override-trim-end",
    "#override-loop", "#override-root-axes", "#override-apply-clip", "#override-mask-joint",
    "#override-mask-weight", "#override-apply-mask", "#override-event-name", "#override-event-time",
    "#override-add-event", "#override-events", "#override-remove-event", "#override-export", "#override-status",
    "#rig-profile-slot", "#rig-profile-joint", "#rig-profile-map", "#rig-profile-orientation", "#rig-profile-minimum",
    "#rig-profile-maximum", "#rig-profile-limit", "#rig-profile-height", "#rig-profile-scale", "#rig-profile-retarget",
    "#rig-profile-export"];
function fixture(): FakeDocument {
    const document = new FakeDocument();
    for (const selector of selectors)
        document.elements.set(selector, new FakeElement(document));
    document.elements.get("#override-translation")!.value = "0 0 0";
    document.elements.get("#override-rotation")!.value = "0 0 0 1";
    document.elements.get("#override-scale")!.value = "1 1 1";
    document.elements.get("#override-root-axes")!.value = "0";
    document.elements.get("#override-mask-weight")!.value = "1";
    document.elements.get("#rig-profile-slot")!.value = "hips";
    document.elements.get("#rig-profile-orientation")!.value = "0 0 0 1";
    document.elements.get("#rig-profile-minimum")!.value = "-1";
    document.elements.get("#rig-profile-maximum")!.value = "1";
    document.elements.get("#rig-profile-height")!.value = "1.8";
    document.elements.get("#rig-profile-scale")!.value = "uniform";
    return document;
}
async function scene(): Promise<DecodedGltfScene> {
    const source = await readFile("assets/workbench/axiom_pool_workbench.glb");
    const container = parseGlb(source.buffer.slice(source.byteOffset, source.byteOffset + source.byteLength) as ArrayBuffer);
    return { ...parseGltfScene(container.document, container.binary), decodedImages: [] };
}
const digest = async (bytes: Uint8Array): Promise<ArrayBuffer> => crypto.subtle.digest("SHA-256", bytes.slice().buffer as ArrayBuffer);
Object.assign(globalThis, { HTMLSelectElement: FakeElement, HTMLInputElement: FakeElement,
    HTMLButtonElement: FakeElement, HTMLOutputElement: FakeElement });
test("APP-052/053 bind the real immutable rig and project bounded native controls", async () => {
    const document = fixture(), loaded = await scene(), matrix = loaded.nodes[0]!.localMatrix.slice();
    const ui = initializeAssetOverrideUi(document as unknown as Document, digest);
    await bindAssetOverrideScene(ui, loaded, "1".repeat(32), 0);
    assert.deepEqual([ui.bound, document.elements.get("#override-joint")!.children.length,
        document.elements.get("#override-clip")!.children.length], [true, 65, 15]);
    assert.deepEqual(loaded.nodes[0]!.localMatrix, matrix);
    destroyAssetOverrideUi(ui);
});
test("APP-052 edits joints, clip policy, masks, and events without touching source", async () => {
    const document = fixture(), ui = initializeAssetOverrideUi(document as unknown as Document, digest);
    await bindAssetOverrideScene(ui, await scene(), "2".repeat(32), 0);
    document.elements.get("#override-joint-name")!.value = "Root";
    document.elements.get("#override-translation")!.value = "1 2 3";
    document.elements.get("#override-apply-joint")!.click();
    document.elements.get("#override-trim-end")!.value = "0.5";
    document.elements.get("#override-loop")!.checked = true;
    document.elements.get("#override-root-axes")!.value = "5";
    document.elements.get("#override-apply-clip")!.click();
    document.elements.get("#override-mask-weight")!.value = "0.25";
    document.elements.get("#override-apply-mask")!.click();
    document.elements.get("#override-event-name")!.value = "Footstep";
    document.elements.get("#override-event-time")!.value = "0.25";
    document.elements.get("#override-add-event")!.click();
    const snapshot = readAssetOverrideSnapshot(ui);
    assert.deepEqual([snapshot.joints[0]!.name, snapshot.clips[0]!.loop, snapshot.clips[0]!.rootMotionAxes,
        snapshot.masks[0]!.weight, snapshot.events[0]!.name], ["Root", true, 5, .25, "Footstep"]);
    document.elements.get("#override-remove-event")!.click();
    assert.equal(readAssetOverrideSnapshot(ui).events.length, 0);
    destroyAssetOverrideUi(ui);
});
test("APP-052 contains invalid edits and APP-055 tears down listeners and ownership", async () => {
    const document = fixture(), ui = initializeAssetOverrideUi(document as unknown as Document, digest);
    await bindAssetOverrideScene(ui, await scene(), "3".repeat(32), 0);
    const generation = ui.generation;
    document.elements.get("#override-rotation")!.value = "0 0 0 0";
    document.elements.get("#override-apply-joint")!.click();
    assert.equal(ui.generation, generation);
    assert.match(document.elements.get("#override-status")!.textContent ?? "", /quaternion/i);
    destroyAssetOverrideUi(ui);
    destroyAssetOverrideUi(ui);
    assert.equal(ui.closed, true);
    assert.throws(() => readAssetOverrideSnapshot(ui), TypeError);
    assert.throws(() => destroyAssetOverrideUi(Object.freeze({}) as typeof ui), TypeError);
});
test("APP-056 clears an animated owner before a static asset replaces it", async () => {
    const document = fixture(), ui = initializeAssetOverrideUi(document as unknown as Document, digest);
    await bindAssetOverrideScene(ui, await scene(), "6".repeat(32), 0);
    clearAssetOverrideScene(ui, "Static asset selected.");
    assert.deepEqual([ui.bound, ui.generation, document.elements.get("#override-joint")!.children.length], [false, 0, 0]);
    assert.equal(document.elements.get("#override-status")!.textContent, "Static asset selected.");
    assert.throws(() => clearAssetOverrideScene(ui, ""), RangeError);
    destroyAssetOverrideUi(ui);
});
test("APP-057 publishes bind, edit, clear, replacement failure, and retained authoring state", async () => {
    const document = fixture(), ui = initializeAssetOverrideUi(document as unknown as Document, digest), generations: (number | null)[] = [];
    setAssetOverridePublisher(ui, value => generations.push(value?.generation ?? null));
    await bindAssetOverrideScene(ui, await scene(), "7".repeat(32), 0);
    document.elements.get("#override-joint-name")!.value = "Published";
    document.elements.get("#override-apply-joint")!.click();
    clearAssetOverrideScene(ui, "Static.");
    assert.deepEqual(generations, [null, 0, 1, null]);
    await bindAssetOverrideScene(ui, await scene(), "8".repeat(32), 0);
    assert.throws(() => setAssetOverridePublisher(ui, () => { throw new Error("preview full"); }), /preview full/);
    let fail = false;
    setAssetOverridePublisher(ui, () => {
        if (fail)
            throw new Error("preview full");
    });
    fail = true;
    document.elements.get("#override-joint-name")!.value = "Retained";
    document.elements.get("#override-apply-joint")!.click();
    assert.equal(readAssetOverrideSnapshot(ui).generation, 1);
    assert.match(document.elements.get("#override-status")!.textContent ?? "", /preview full/);
    destroyAssetOverrideUi(ui);
});
test("APP-053 destroys partial ownership when hashing fails or close supersedes binding", async () => {
    const document = fixture(), loaded = await scene();
    const failed = initializeAssetOverrideUi(document as unknown as Document, async () => { throw new Error("digest failed"); });
    await assert.rejects(bindAssetOverrideScene(failed, loaded, "4".repeat(32), 0), /digest failed/);
    assert.equal(failed.bound, false);
    destroyAssetOverrideUi(failed);
    let resume: ((value: ArrayBuffer) => void) | undefined, calls = 0;
    const pendingUi = initializeAssetOverrideUi(fixture() as unknown as Document,
    bytes => ++calls === 1 ? new Promise(resolve => { resume = resolve; }) : digest(bytes));
    const pending = bindAssetOverrideScene(pendingUi, loaded, "5".repeat(32), 0);
    for (let turn = 0; turn < 20 && resume === undefined; turn += 1)
        await Promise.resolve();
    assert.notEqual(resume, undefined);
    destroyAssetOverrideUi(pendingUi);
    resume?.(new ArrayBuffer(32));
    await assert.rejects(pending);
    assert.equal(pendingUi.closed, true);
});
