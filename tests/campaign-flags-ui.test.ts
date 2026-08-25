import assert from "node:assert/strict";
import test from "node:test";
import { destroyCampaignFlagsUi, initializeCampaignFlagsUi, refreshCampaignFlagsUi } from "../src/app/campaign-flags-ui.ts";
import { createCampaignFlagAuthority, destroyCampaignFlagAuthority, readCampaignFlagSnapshot } from "../src/game-data/campaign-flags.ts";
class Element extends EventTarget {
    value = "";
    textContent = "";
    type = "";
    checked = false;
    children: Element[] = [];
    append(...items: Element[]): void { this.children.push(...items); }
    replaceChildren(...items: Element[]): void { this.children = items; }
}
test("AX-FUI-001–003 edit and release borrowed flags", () => {
    const prior = globalThis.document;
    Object.defineProperty(globalThis, "document", { value: { createElement: () => new Element() }, configurable: true });
    try {
        const flags = createCampaignFlagAuthority(Object.freeze([Object.freeze({ id: "story.ready", type: "boolean" as const,
                lifetime: "campaign" as const, reset: "campaign" as const, initial: false })]), 4), root
                = new Element(), ui = initializeCampaignFlagsUi(root as unknown as HTMLElement, flags, () => 1), input = root.children[0]!.children[0]!;
        input.checked = true;
        input.dispatchEvent(new Event("change"));
        assert.equal(readCampaignFlagSnapshot(flags).values["story.ready"], true);
        refreshCampaignFlagsUi(ui);
        destroyCampaignFlagsUi(ui);
        assert.equal(ui.closed, true);
        assert.equal(flags.closed, false);
        destroyCampaignFlagAuthority(flags);
    }
    finally {
        Object.defineProperty(globalThis, "document", { value: prior, configurable: true });
    }
});
