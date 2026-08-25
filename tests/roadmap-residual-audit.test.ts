import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
test("historical residual audit remains evidence after Phase 1 completion", async () => {
    const [todo, audit] = await Promise.all([
        readFile("TODO.md", "utf8"),
        readFile("Documentation/archive/historical/ROADMAP_RESIDUAL_AUDIT_2026-08-14.md", "utf8"),
    ]);
    const completedRoadmap = todo.slice(0, todo.indexOf("# Phase 5"));
    const open = completedRoadmap.match(/^\s*- \[ \]/gmu)?.length ?? 0;
    const partial = completedRoadmap.match(/^\s*- \[~\]/gmu)?.length ?? 0;
    assert.equal(open + partial, 0);
    const phase1 = todo.slice(todo.indexOf("# Phase 1"), todo.indexOf("# Phase 2"));
    const phase2 = todo.slice(todo.indexOf("# Phase 2"), todo.indexOf("# Phase 3"));
    const phase3 = todo.slice(todo.indexOf("# Phase 3"), todo.indexOf("# Phase 4"));
    const phase4 = todo.slice(todo.indexOf("# Phase 4"), todo.indexOf("# Phase 5"));
    assert.equal(/^\s*- \[ \]/gmu.test(phase1), false);
    assert.equal(/^\s*- \[ \]/gmu.test(phase2), false);
    assert.equal(/^\s*- \[ \]/gmu.test(phase3), false);
    assert.equal(/^\s*- \[ \]/gmu.test(phase4), false);
    assert.match(todo, /# Phase 1 — minimal functioning engine/u);
    assert.match(todo, /# Phase 2 — advanced features added after the engine works/u);
    assert.match(todo, /# Phase 3 — data hardening, validation and release governance/u);
    assert.match(todo, /## Phase 1 acceptance/u);
    assert.match(audit, /began with 38 unfinished entries/u);
    assert.match(audit, /live TODO authority/u);
    assert.match(audit, /Physical keyboard\/gamepad hardware certification remains/u);
    assert.match(audit, /Collider\/physics-asset editor/u);
});
