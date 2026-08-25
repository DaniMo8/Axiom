import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { parseGameInputActionRows, parseGameInputContextRows, parseGameLoseConditionRows, parseGameObjectiveRows,
    parseGameSceneTransitionRows } from "../src/app/game-document-authoring-ui.ts";

test("Game editor parses compact keyboard-friendly action and objective rows", () => {
    assert.deepEqual(parseGameInputActionRows("move.left | Move left | KeyA, ArrowLeft\njump | Jump | Space"), Object.freeze([
        Object.freeze({ id: "move.left", label: "Move left", bindings: Object.freeze(["KeyA", "ArrowLeft"]) }),
        Object.freeze({ id: "jump", label: "Jump", bindings: Object.freeze(["Space"]) }),
    ]));
    assert.deepEqual(parseGameObjectiveRows("finish | Reach the finish"), Object.freeze([
        Object.freeze({ id: "finish", label: "Reach the finish", winWhen: "completed" }),
    ]));
    assert.throws(() => parseGameInputActionRows("move | Missing bindings"), /3 values/u);
});
test("Game editor parses prioritized device and accessibility input contexts", () => {
    assert.deepEqual(parseGameInputContextRows("gameplay | 100 | keyboard, gamepad, touch | one-handed"), Object.freeze([
        Object.freeze({ id: "gameplay", priority: 100, devices: Object.freeze(["keyboard", "gamepad", "touch"]),
            accessibilityProfile: "one-handed" })]));
});

test("Game editor parses lose conditions and typed Scene transitions", () => {
    const from = "01890f72-7b2c-7cc8-98c4-dc0c0c07398f", to = "01890f73-7b2c-7cc8-98c4-dc0c0c07398f";
    assert.deepEqual(parseGameLoseConditionRows("fall | Fell off course"), Object.freeze([
        Object.freeze({ id: "fall", label: "Fell off course", loseWhen: "failed" })]));
    assert.deepEqual(parseGameSceneTransitionRows(`next | ${from} | objective.completed | ${to}`), Object.freeze([
        Object.freeze({ id: "next", fromSceneId: from, eventId: "objective.completed", toSceneId: to })]));
});

test("Game workspace exposes labelled typed-ID fields and live validation status", async () => {
    const html = await readFile("index.html", "utf8");
    for (const id of ["game-document-select", "game-document-id", "game-document-name", "game-start-scene", "game-input-actions",
        "game-objectives", "game-lose-conditions", "game-scene-transitions", "game-input-contexts", "game-advanced-systems", "game-hud-text",
        "game-hud-binding", "game-music-asset",
        "game-captions-enabled", "game-caption-data",
        "game-document-save", "game-document-status"])
        assert.match(html, new RegExp(`id="${id}"`));
    assert.match(html, /id="game-document-id"[^>]*readonly/u);
    assert.match(html, /id="game-document-status"[^>]*aria-live="polite"/u);
});
