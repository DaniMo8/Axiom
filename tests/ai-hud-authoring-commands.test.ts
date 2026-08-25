import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "node:fs/promises";
test("AX-APP-353/354 expose candidate-first AI and HUD commands used by visible controls", async () => {
    const [ai, hud] = await Promise.all([readFile("src/app/ai-graph-ui.ts", "utf8"), readFile("src/app/hud-binding-ui.ts", "utf8")]);
    assert.match(ai, /export function applyAiGraphDraft/u);
    assert.match(ai, /applyAiGraphDraft\(owner/u);
    assert.match(ai, /const priorProgram = state\.program, priorBindings = state\.bindings/u);
    assert.match(ai, /ai-transition-ports/u);
    assert.match(ai, /dataset\["port"\]/u);
    assert.match(ai, /"patrol", "navigate", "perceive", "interact", "combat"/u);
    assert.match(hud, /export function applyHudBindingDraft/u);
    assert.match(hud, /applyHudBindingDraft\(owner/u);
    assert.match(hud, /const candidate = compileHudDataBindings\([\s\S]*?\);\s*const prior = state\.bindings;\s*state\.bindings = candidate/u);
});
