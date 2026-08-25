import assert from "node:assert/strict";
import test from "node:test";
import { destroyAnimationStateGraphUi, initializeAnimationStateGraphUi } from "../src/app/animation-state-graph-ui.ts";
import { encodeAnimationStateGraph } from "../src/animation/state-graph-persistence.ts";
class Port extends EventTarget {
    value = "";
    textContent = "";
    disabled = false;
}
test("AX-AGU-001–003 validate and publish only canonical graph candidates", async () => {
    const source = new Port(), status = new Port(), validate = new Port(), save = new Port(), ports = new Map([
        ["[data-animation-graph-source]", source], ["[data-animation-graph-status]", status],
        ["[data-animation-graph-validate]", validate], ["[data-animation-graph-save]", save],
    ]);
    const root = { querySelector: (selector: string) => ports.get(selector) ?? null } as unknown as HTMLElement;
    const bytes = encodeAnimationStateGraph(Object.freeze({ version: 1 as const, initialState: "idle", parameters: Object.freeze({}),
        states: Object.freeze([Object.freeze({ id: "idle", clipId: "a0000000000000000000000000000001" })]), transitions: Object.freeze([]) }));
    const published: Uint8Array[] = [], ui = initializeAnimationStateGraphUi(root, bytes, async (value) => { published.push(value); });
    validate.dispatchEvent(new Event("click"));
    assert.equal(status.textContent, "Graph is valid");
    save.dispatchEvent(new Event("click"));
    await Promise.resolve();
    await Promise.resolve();
    assert.equal(published.length, 1);
    destroyAnimationStateGraphUi(ui);
    assert.equal(ui.closed, true);
});
