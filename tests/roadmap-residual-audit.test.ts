import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
test("historical residual audit remains evidence while the rewrite TODO is active", async () => {
    const [todo, audit] = await Promise.all([
        readFile("TODO.md", "utf8"),
        readFile("Documentation/archive/historical/ROADMAP_RESIDUAL_AUDIT_2026-08-14.md", "utf8"),
    ]);
    const open = todo.match(/^\s*- \[ \]/gmu)?.length ?? 0;
    const partial = todo.match(/^\s*- \[~\]/gmu)?.length ?? 0;
    assert.ok(open + partial >= 100);
    assert.match(todo, /Status: ACTIVE — ground-up product migration/u);
    assert.match(todo, /R12 — legacy retirement and final acceptance/u);
    assert.match(audit, /began with 38 unfinished entries/u);
    assert.match(audit, /live TODO authority/u);
    assert.match(audit, /Physical keyboard\/gamepad hardware certification remains/u);
    assert.match(audit, /Collider\/physics-asset editor/u);
});
