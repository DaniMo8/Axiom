import assert from "node:assert/strict";
import test from "node:test";
import { destroyDiagnosticsNetworkUi, initializeDiagnosticsNetworkUi } from "../src/app/diagnostics-network-ui.ts";
class Element extends EventTarget {
    isConnected = true;
}
class Button extends Element {
    disabled = false;
    click(): void { this.dispatchEvent(new Event("click")); }
}
class Select extends Element {
    value = "local";
}
class Output extends Element {
    textContent: string | null = "";
}
Object.assign(globalThis, { HTMLButtonElement: Button, HTMLSelectElement: Select, HTMLOutputElement: Output });
test("AX-APP-137 verifies bounded diagnostics and privacy snapshots", () => {
    const run = new Button(),
    snapshot = new Button(), privacy = new Select(), status = new Output(), ui = initializeDiagnosticsNetworkUi(run as unknown as HTMLButtonElement,
    snapshot as unknown as HTMLButtonElement, privacy as unknown as HTMLSelectElement, status as unknown as HTMLOutputElement);
    run.click();
    assert.match(status.textContent ?? "", /Diagnostics verified/u);
    assert.equal(run.disabled, false);
    for (const level of ["public", "local", "project"]) {
        privacy.value = level;
        snapshot.click();
        assert.match(status.textContent ?? "", new RegExp(`^${level} snapshot`, "u"));
    }
    destroyDiagnosticsNetworkUi(ui);
    destroyDiagnosticsNetworkUi(ui);
    assert.equal(ui.closed, true);
});
test("AX-APP-137 rejects detached and aliased elements before ownership", () => {
    const button = new Button(), privacy = new Select(), status = new Output();
    status.isConnected = false;
    assert.throws(() => initializeDiagnosticsNetworkUi(button as unknown as HTMLButtonElement,
    button as unknown as HTMLButtonElement, privacy as unknown as HTMLSelectElement, status as unknown as HTMLOutputElement), /invalid/u);
});
