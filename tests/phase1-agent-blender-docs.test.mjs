import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
const guide = await readFile(new URL("../Documentation/CREATING_A_GAME_WITH_AXIOM.md", import.meta.url), "utf8");
const blender = await readFile(new URL("../Documentation/AXIOM_BLENDER_BRIDGE_SPECIFICATION.md", import.meta.url), "utf8");
const agents = await readFile(new URL("../AGENTS.md", import.meta.url), "utf8");
test("Phase 1 guide covers native domains, IDs, parity, reference build and capability growth", () => {
    for (const value of [".axiom2", "Game ID", "Scene ID", "Asset ID", "Data ID", "same domain command",
        "games/summit-rush/", "npm run standalone:summit", "discover → research → contract → experiment → verify", "explicitly adopted"])
        assert.match(guide, new RegExp(value, "u"));
    assert.match(agents, /catalog:validated:verify/u);
    assert.match(agents, /UI actions and agent actions must call the same validated command/u);
});
test("Blender guide distinguishes governed connection, derived generation and honest fallback", () => {
    for (const value of ["Blender is optional", "Blender 4.3", "port 9876", "stable Asset ID", "one-use task ID",
        "new derived generation", "direct GLB/glTF import", "do not provide sculpting"])
        assert.match(blender, new RegExp(value, "u"));
});
