import assert from "node:assert/strict";
import test from "node:test";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createCdpClient, runAxiomBrowserVerification, sendCdpCommand, waitForDevToolsEndpoint } from "../tools/verify-browser.mjs";
class FakeWebSocket extends EventTarget {
    static mode = "success";
    readyState = 1;
    constructor() { super(); queueMicrotask(() => this.dispatchEvent(new Event("open"))); }
    send(source) {
        const request = JSON.parse(source);
        if (FakeWebSocket.mode === "timeout")
            return;
        const message = FakeWebSocket.mode === "error" ? { id: request.id, error: { message: "rejected" } } : { id: request.id,
            result: { echo: request.method } };
        queueMicrotask(() => this.dispatchEvent(new MessageEvent("message", { data: JSON.stringify(message) })));
    }
    close() { this.dispatchEvent(new Event("close")); }
}
test("TOOL-CDP-002 parses a bounded DevToolsActivePort endpoint", async () => {
    const profile = await mkdtemp(join(tmpdir(), "axiom-cdp-test-"));
    try {
        await writeFile(join(profile, "DevToolsActivePort"), "43123\n/devtools/browser/test\n");
        assert.deepEqual(await waitForDevToolsEndpoint(profile, 1000), { port: 43123, webSocketPath: "/devtools/browser/test" });
        await assert.rejects(() => waitForDevToolsEndpoint(profile, 999), RangeError);
    }
    finally {
        await rm(profile, { recursive: true, force: true });
    }
});
test("TOOL-CDP-003/004 correlate replies and reject protocol errors/timeouts", async () => {
    const original = globalThis.WebSocket;
    Object.defineProperty(globalThis, "WebSocket", { value: FakeWebSocket, configurable: true });
    try {
        FakeWebSocket.mode = "success";
        const client = await createCdpClient("ws://127.0.0.1:43123/devtools/page/test");
        assert.deepEqual(await sendCdpCommand(client, "Runtime.enable"), { echo: "Runtime.enable" });
        FakeWebSocket.mode = "error";
        await assert.rejects(() => sendCdpCommand(client, "DOM.enable"), /rejected/);
        FakeWebSocket.mode = "timeout";
        await assert.rejects(() => sendCdpCommand(client, "Page.enable", {}, 100), /timed out/);
        client.close();
        await assert.rejects(() => sendCdpCommand(client, "Runtime.enable"), RangeError);
    }
    finally {
        Object.defineProperty(globalThis, "WebSocket", { value: original, configurable: true });
    }
});
test("TOOL-CDP-005 rejects an undocumented verification scope before ownership",
async () => { await assert.rejects(() => runAxiomBrowserVerification(".", "browser", 1280, 720, 1, "unknown"), RangeError); });
