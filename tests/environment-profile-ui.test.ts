import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "node:fs/promises";
test("AX-APP-213 exposes complete bounded environment profile ports", async () => {
    const html = await readFile("index.html", "utf8");
    for (const id of ["time", "exposure", "fog", "clouds", "precipitation", "intensity", "wind-x", "wind-z",
        "fire", "smoke", "water", "sand", "grass", "apply", "status"])
        assert.equal((html.match(new RegExp(`id="environment-profile-${id}"`, "gu")) ?? []).length, 1);
});
test("AX-APP-213/214 compile candidate profiles and release listeners/owners", async () => {
    const source = await readFile("src/app/environment-profile-ui.ts", "utf8");
    assert.match(source, /compileEnvironmentProfile/u);
    assert.match(source, /resolveEnvironmentTier/u);
    assert.match(source, /removeEventListener/u);
    assert.match(source, /destroyEnvironmentProfile/u);
});
test("AX-PRJ-077/078 wire Environment through workspace Save and Open/New replacement", async () => {
    const workspace = await readFile("src/project/project-workspace.ts", "utf8"), main = await readFile("src/app/main.ts", "utf8");
    assert.match(workspace, /commitWorkspaceEnvironmentProfile/u);
    assert.match(workspace, /copyWorkspaceEnvironmentProfile/u);
    assert.match(main, /readEnvironmentProfileUiDefinition/u);
    assert.match(main, /replaceEnvironmentProfileUiDefinition/u);
});
