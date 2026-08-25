import assert from "node:assert/strict";
import test from "node:test";
import { destroyWorkerExtensionUi, initializeWorkerExtensionUi } from "../src/app/worker-extension-ui.ts";
class Element extends EventTarget {
    isConnected = true;
}
class Button extends Element {
    disabled = false;
    click(): void { this.dispatchEvent(new Event("click")); }
}
class Output extends Element {
    textContent: string | null = "";
}
Object.assign(globalThis, { HTMLButtonElement: Button, HTMLOutputElement: Output });
async function statusEventually(status: Output, pattern: RegExp): Promise<void> {
    for (let index = 0; index < 100; index += 1) {
        if (pattern.test(status.textContent ?? ""))
            return;
        await new Promise(resolve => setTimeout(resolve, 5));
    }
    assert.match(status.textContent ?? "", pattern);
}
test("AX-APP-135 verifies fallback bytes and typed extension effects", async () => {
    const worker
    = new Button(), extension = new Button(), status = new Output(), ui = initializeWorkerExtensionUi(worker as unknown as HTMLButtonElement,
    extension as unknown as HTMLButtonElement, status as unknown as HTMLOutputElement);
    worker.click();
    await statusEventually(status, /verified/u);
    assert.equal(worker.disabled, false);
    extension.click();
    assert.equal(status.textContent, "Typed extension VM verified.");
    assert.equal(extension.disabled, false);
    destroyWorkerExtensionUi(ui);
    destroyWorkerExtensionUi(ui);
    assert.equal(ui.closed, true);
});
test("AX-APP-135 rejects detached and aliased native elements before ownership", () => {
    const worker = new Button(), status = new Output();
    status.isConnected = false;
    assert.throws(() => initializeWorkerExtensionUi(worker as unknown as HTMLButtonElement,
    worker as unknown as HTMLButtonElement, status as unknown as HTMLOutputElement), /invalid/u);
});
