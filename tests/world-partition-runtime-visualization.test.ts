import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { applyWorldPartitionPortalPreview,
applyWorldPartitionRuntimeWindow, destroyWorldPartitionUi, initializeWorldPartitionUi } from "../src/app/world-partition-ui.ts";
class Input extends EventTarget {
    value = "";
    valueAsNumber = 0;
    checked = false;
    id = "";
}
class Select extends EventTarget {
    value = "gameplay";
}
class Button extends EventTarget {
    click() { this.dispatchEvent(new Event("click")); }
}
class Output {
    textContent = "";
}
class Canvas {
    width = 320;
    height = 220;
    context = { fillStyle: "", strokeStyle: "", lineWidth: 0,
        clearRect() { }, fillRect() { }, beginPath() { }, moveTo() { }, lineTo() { }, stroke() { } };
    getContext() { return this.context; }
}
test("partition runtime consumes windows and portal preview correlates adjacency", () => {
    const numeric = (value: number) => { const input = new Input(); input.valueAsNumber = value; return input; }, gameplay = new Input(), visual = new Input();
    gameplay.checked = visual.checked = true;
    gameplay.id = "partition-layer-gameplay";
    visual.id = "partition-layer-visual";
    const from = new Input(), to = new Input();
    from.value = "cell.0.0";
    to.value = "cell.0.1";
    const preview = new Button(), paint = new Button(), portal = new Button(), canvas = new Canvas(), values = new Map<string, unknown>([
        ["partition-extent", numeric(100)], ["partition-cell-size", numeric(100)], ["partition-focus-x", numeric(0)],
        ["partition-focus-z", numeric(0)], ["partition-radius", numeric(200)], ["partition-cell-budget", numeric(4)],
        ["partition-layer-gameplay", gameplay], ["partition-layer-visual", visual], ["partition-preview", preview],
        ["partition-paint", paint], ["partition-paint-layer", new Select()], ["partition-portal", portal],
        ["partition-portal-from", from], ["partition-portal-to", to], ["partition-portal-preview", canvas],
        ["partition-status", new Output()]
    ]), prior = Object.freeze({ input: globalThis.HTMLInputElement,
        select: globalThis.HTMLSelectElement, button: globalThis.HTMLButtonElement, output: globalThis.HTMLOutputElement,
        canvas: globalThis.HTMLCanvasElement });
    Object.assign(globalThis, { HTMLInputElement: Input, HTMLSelectElement: Select, HTMLButtonElement: Button,
        HTMLOutputElement: Output, HTMLCanvasElement: Canvas });
    try {
        const ui = initializeWorldPartitionUi({
            getElementById: (id: string) => values.get(id) ?? null
        } as unknown as Document), runtime = applyWorldPartitionRuntimeWindow(ui,
        Object.freeze(["cell.0.0"])), receipt = applyWorldPartitionPortalPreview(ui, "portal.test", "cell.0.0", "cell.0.1");
        assert.deepEqual(runtime.activeCellIds, ["cell.0.0"]);
        assert.ok(runtime.releasedCellIds.length > 0);
        assert.equal(receipt.directedEdgeCount, 2);
        assert.equal(receipt.runtimeGeneration, runtime.generation);
        assert.ok(Object.isFrozen(receipt));
        destroyWorldPartitionUi(ui);
    }
    finally {
        Object.assign(globalThis, { HTMLInputElement: prior.input, HTMLSelectElement: prior.select,
            HTMLButtonElement: prior.button, HTMLOutputElement: prior.output, HTMLCanvasElement: prior.canvas });
    }
});
test("partition viewport is visible and automation receipts are documented", async () => {
    const [html, source] = await Promise.all([readFile("index.html", "utf8"), readFile("src/app/world-partition-ui.ts", "utf8")]);
    assert.match(html, /id="partition-portal-preview"/u);
    assert.match(source, /export function applyWorldPartitionRuntimeWindow/u);
    assert.match(source, /export function applyWorldPartitionPortalPreview/u);
});
