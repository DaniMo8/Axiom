import assert from "node:assert/strict";
import test from "node:test";
import { copyNavigationGridRuntimeSnapshot,
destroyNavigationGridUi, initializeNavigationGridUi, rebuildNavigationGridDirtyCells } from "../src/app/navigation-grid-ui.ts";
import { refreshNavigationGridBakeStatus } from "../src/app/navigation-grid-ui.ts";
class Input extends EventTarget {
    isConnected = true;
    type: string;
    value = "";
    valueAsNumber = 0;
    constructor(type: string, value: number | string) {
        super();
        this.type = type;
        if (typeof value === "number")
            this.valueAsNumber = value;
        else
            this.value = value;
    }
    checkValidity() { return true; }
}
class Button extends EventTarget {
    isConnected = true;
    click() { this.dispatchEvent(new Event("click")); }
}
class Output {
    isConnected = true;
    textContent = "";
}
class Canvas {
    isConnected = true;
    width = 256;
    height = 256;
    context = { fillStyle: "", clearRect() { }, fillRect() { } };
    getContext() { return this.context; }
}
test("AX-APP-230/231 build, replace, reject without displacement, and destroy navigation previews", () => {
    const columns = new Input("number", 3), rows = new Input("number", 2), size = new Input("number", 2), blocked
    = new Input("text", "1"), costs = new Input("text", ""), links = new Input("text", ""), dirty = new Input("text", ""), button = new Button(),
    rebuild = new Button(), canvas = new Canvas(), status = new Output(), values = new Map<string, unknown>([["navigation-grid-columns", columns],
        ["navigation-grid-rows", rows], ["navigation-grid-cell-size", size], ["navigation-grid-blocked", blocked],
        ["navigation-grid-costs", costs], ["navigation-grid-links", links], ["navigation-grid-dirty", dirty],
        ["navigation-grid-preview", button], ["navigation-grid-rebuild", rebuild], ["navigation-grid-debug", canvas],
        ["navigation-grid-status", status]]), priorInput = globalThis.HTMLInputElement,
        priorButton = globalThis.HTMLButtonElement, priorOutput = globalThis.HTMLOutputElement, priorCanvas = globalThis.HTMLCanvasElement;
    Object.assign(globalThis, { HTMLInputElement: Input, HTMLButtonElement: Button, HTMLOutputElement: Output, HTMLCanvasElement: Canvas });
    try {
        const stored = new Map<string, string>(), storage = { get length() { return stored.size; }, getItem: (key: string) => stored.get(key) ?? null,
            setItem: (key: string, value: string) => { stored.set(key, value); }, key: (index: number) => [...stored.keys()][index] ?? null };
        let revision = 4;
        const ui = initializeNavigationGridUi({ getElementById: (id: string) => values.get(id) ?? null } as unknown as Document,
        Object.freeze({ projectId: () => "project", sceneId: () => "scene", sceneRevision: () => revision, storage }));
        assert.match(status.textContent, /not baked/u);
        button.click();
        assert.equal(ui.nodeCount, 5);
        assert.match(status.textContent, /5 nodes/u);
        assert.equal(stored.size, 1);
        revision = 5;
        refreshNavigationGridBakeStatus(ui);
        assert.match(status.textContent, /stale[\s\S]*rebuild required/u);
        blocked.value = "1, 1";
        button.click();
        assert.equal(ui.nodeCount, 5);
        assert.match(status.textContent, /failed/u);
        blocked.value = "";
        button.click();
        assert.equal(ui.nodeCount, 6);
        const generation = copyNavigationGridRuntimeSnapshot(ui).generation;
        const receipt = rebuildNavigationGridDirtyCells(ui, Object.freeze([Object.freeze({ rank: 2, cost: 0 })]));
        assert.equal(receipt.dirtyCellCount, 1);
        assert.equal(receipt.runtimeGeneration, generation + 1);
        assert.equal(ui.nodeCount, 5);
        destroyNavigationGridUi(ui);
        destroyNavigationGridUi(ui);
        assert.equal(ui.closed, true);
        assert.equal(ui.nodeCount, 0);
    }
    finally {
        Object.assign(globalThis, { HTMLInputElement: priorInput, HTMLButtonElement: priorButton,
            HTMLOutputElement: priorOutput, HTMLCanvasElement: priorCanvas });
    }
});
