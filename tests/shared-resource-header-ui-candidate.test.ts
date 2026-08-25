import assert from "node:assert/strict";
import test from "node:test";
import { candidateProjectResourceHeader } from "../experiments/shared-resource-header-candidate.ts";
import { candidateAssertProjectResourceHeaderOpen, candidateDestroyProjectResourceHeader,
    candidateMountProjectResourceHeader } from "../experiments/shared-resource-header-ui-candidate.ts";

class FakeElement {
    readonly tagName: string;
    readonly ownerDocument: FakeDocument;
    readonly dataset: Record<string, string> = {};
    readonly children: FakeElement[] = [];
    readonly attributes = new Map<string, string>();
    readonly listeners = new Map<string, EventListener[]>();
    isConnected = true; disabled = false; id = ""; textContent = ""; type = "";
    constructor(tagName: string, documentValue: FakeDocument) { this.tagName = tagName; this.ownerDocument = documentValue; }
    setAttribute(name: string, value: string): void { this.attributes.set(name, value); }
    append(...values: FakeElement[]): void { this.children.push(...values); }
    replaceChildren(...values: FakeElement[]): void { this.children.length = 0; this.children.push(...values); }
    addEventListener(type: string, listener: EventListener): void {
        const values = this.listeners.get(type) ?? []; values.push(listener); this.listeners.set(type, values);
    }
    removeEventListener(type: string, listener: EventListener): void {
        const values = this.listeners.get(type) ?? [], index = values.indexOf(listener); if (index >= 0) values.splice(index, 1);
    }
    click(): void { for (const listener of this.listeners.get("click") ?? []) listener(new Event("click")); }
}
class FakeDocument { createElement(name: string): FakeElement { return new FakeElement(name, this); } }
const frozen = <T extends object>(value: T): Readonly<T> => Object.freeze(value);
const projection = (disabled = false) => candidateProjectResourceHeader(frozen({
    id: frozen({ kind: "asset" as const, value: "0123456789abcdef0123456789abcdef" }), name: "Hero", validation: "warning" as const,
    usageCount: disabled ? null : 2, locateTarget: disabled ? null : frozen({ kind: "asset" as const, value: "0123456789abcdef0123456789abcdef" }),
    primary: disabled ? frozen({ label: "Edit", commandId: null, disabledReason: "Editing requires a writable Project." })
        : frozen({ label: "Edit", commandId: "resource.edit", disabledReason: null })
}));

test("DOM candidate mounts native ordered buttons and invokes only enabled projected actions", () => {
    const documentValue = new FakeDocument(), root = new FakeElement("main", documentValue), invoked: string[] = [],
        ui = candidateMountProjectResourceHeader(root as never, projection(), action => invoked.push(action.kind));
    const group = root.children[3]!, buttons = group.children.filter(value => value.tagName === "button");
    assert.deepEqual(buttons.map(value => value.dataset["actionKind"]), ["copy-id", "find-usages", "locate", "primary"]);
    assert.ok(buttons.every(value => value.type === "button" && !value.disabled && value.attributes.has("aria-label")));
    for (const button of buttons) button.click();
    assert.deepEqual(invoked, ["copy-id", "find-usages", "locate", "primary"]);
    candidateAssertProjectResourceHeaderOpen(ui);
    candidateDestroyProjectResourceHeader(ui);
    assert.equal(ui.closed, true);
    assert.equal(root.children.length, 0);
    assert.throws(() => candidateAssertProjectResourceHeaderOpen(ui), /closed/u);
});

test("DOM candidate keeps disabled actions visible with associated reasons and no listeners", () => {
    const documentValue = new FakeDocument(), root = new FakeElement("main", documentValue), ui = candidateMountProjectResourceHeader(
        root as never, projection(true), () => { throw new Error("disabled action invoked"); }), group = root.children[3]!,
        buttons = group.children.filter(value => value.tagName === "button"),
        reasons = group.children.filter(value => value.dataset["disabledReason"] !== undefined);
    assert.deepEqual(buttons.map(value => value.disabled), [false, true, true, true]);
    assert.equal(reasons.length, 3);
    for (const button of buttons.slice(1)) {
        assert.ok(button.attributes.has("aria-describedby"));
        assert.equal(button.listeners.size, 0);
        button.click();
    }
    candidateDestroyProjectResourceHeader(ui);
});

test("DOM candidate reports invoker failure and teardown is idempotent", () => {
    const documentValue = new FakeDocument(), root = new FakeElement("main", documentValue), ui = candidateMountProjectResourceHeader(
        root as never, projection(), () => { throw new Error("Project is stale"); }), group = root.children[3]!, status = root.children[4]!;
    group.children.find(value => value.dataset["actionKind"] === "primary")!.click();
    assert.equal(status.textContent, "Edit failed: Project is stale");
    candidateDestroyProjectResourceHeader(ui);
    candidateDestroyProjectResourceHeader(ui);
    assert.equal(ui.closed, true);
});
