import assert from "node:assert/strict";
import test from "node:test";
import { createApplicationSessionGroup, destroyApplicationSessionGroup } from "../src/app/application-session-group.ts";
test("AX-SES-001/002 own exact sessions and tear down in reverse order", () => {
    const closed: string[] = [], owner = createApplicationSessionGroup(Object.freeze([
        Object.freeze({ id: "project-session" as const, close: () => { closed.push("project-session"); } }),
        Object.freeze({ id: "asset-viewer" as const, close: () => { closed.push("asset-viewer"); } }),
        Object.freeze({ id: "hub" as const, close: () => { closed.push("hub"); } })
    ]));
    destroyApplicationSessionGroup(owner);
    destroyApplicationSessionGroup(owner);
    assert.deepEqual(closed, ["hub", "asset-viewer", "project-session"]);
    assert.equal(owner.closed, true);
});
