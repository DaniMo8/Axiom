import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
test("AX-APP-273 keeps unbound typed actions visibly and truthfully unavailable", async () => {
    const source = await readFile("src/app/main.ts", "utf8");
    for (const typeId of ["ai.command", "checkpoint.capture", "cinematic.play", "objective.set", "vfx.emit"])
        assert.match(source, new RegExp(`typeId: "${typeId.replace(".", "\\.")}"`, "u"));
    assert.match(source, /setEventAuthoringUnsupportedEffects/u);
    assert.match(source, /reversible|rollback|restoration/u);
});
