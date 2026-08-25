import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "node:fs/promises";
test("four-demo rebuild protocol preserves strict human and agent acceptance", async () => {
    const protocol = await readFile("Documentation/DEMO_REBUILD_FEEDBACK_PROTOCOL.md", "utf8");
    for (const name of [
        "First-Person Action",
        "Real-Time Strategy",
        "Role-Playing Adventure",
        "Ten-Pin Bowling",
    ])
        assert.equal(protocol.includes(name), true, `missing ${name}`);
    for (const step of [
        "Create", "edit", "Save", "Open", "Play", "debugger", "Stop",
        "failure", "Safe-profile",
    ])
        assert.equal(protocol.includes(step), true, `missing ${step}`);
    for (const requirement of [
        "DOM scraping", "operation identity", "receiptCorrelation",
        "navigationActivations", "pending-hardware", "template-ID or genre branch",
    ])
        assert.equal(protocol.includes(requirement), true, `missing ${requirement}`);
});
