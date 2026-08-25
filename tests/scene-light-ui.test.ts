import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "node:fs/promises";
test("AX-APP-217 exposes bounded scene light authoring ports", async () => {
    const html = await readFile("index.html", "utf8");
    for (const id of ["id", "list", "kind", "intensity", "temperature", "range", "shadow", "x", "y", "z",
        "apply", "remove", "status", "debug"])
        assert.equal((html.match(new RegExp(`id="scene-light-${id}"`, "gu")) ?? []).length, 1);
});
test("AX-APP-217/218 use light authority/binding and exact teardown", async () => {
    const source = await readFile("src/app/scene-light-ui.ts", "utf8");
    assert.match(source, /compileSceneLightSet/u);
    assert.match(source, /writeBoundedSceneLightBinding/u);
    assert.match(source, /readSceneLightBudget/u);
    assert.match(source, /removeEventListener/u);
});
test("AX-PRJ-083/084 wire scene-light definitions through Save and Open/New", async () => {
    const workspace = await readFile("src/project/project-workspace.ts", "utf8"), main = await readFile("src/app/main.ts", "utf8");
    assert.match(workspace, /commitWorkspaceSceneLights/u);
    assert.match(workspace, /copyWorkspaceSceneLights/u);
    assert.match(main, /readSceneLightUiDefinitions/u);
    assert.match(main, /replaceSceneLightUiDefinitions/u);
});
test("World schema registers reusable light definition references on entities", async () => {
    const main = await readFile("src/app/main.ts", "utf8");
    assert.match(main, /world\.light-instance/u);
    assert.match(main, /lightId/u);
});
