import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "node:fs/promises";
import { acceptanceProjectTemplates } from "../src/project/acceptance-project-templates.ts";
import { composeCustomizedProjectTemplateDescriptor } from "../src/app/project-template-ui.ts";
test("AX-APP-173 template workflow is generic while content names four acceptance projects", async () => {
    const source = await readFile("src/app/project-template-ui.ts", "utf8"), html = await readFile("index.html", "utf8");
    assert.match(source, /acceptanceProjectTemplates/u);
    assert.equal(source.includes("fpsDemoManifest"), false);
    assert.match(source, /composeProjectTemplateCandidate/u);
    assert.match(source, /dependencyId/u);
    assert.match(source, /removeEventListener/u);
    assert.match(source, /create\.disabled = !candidate\.readiness\.ready/u);
    assert.match(source, /start\.disabled = !report\.ready/u);
    const main = await readFile("src/app/main.ts", "utf8");
    assert.match(main, /selectEventAuthoringNode\(eventAuthoringUi, entry\.id\)/u);
    assert.match(source, /play\(descriptor\(\)\)/u);
    assert.match(source, /state\.busy = true/u);
    assert.match(source, /awaitProjectTemplateOperation/u);
    assert.match(source, /export function copyProjectTemplateCatalogue/u);
    assert.match(source, /ordinary editable content/u);
    assert.match(source, /summary: template\.descriptor\.summary/u);
    assert.match(source, /event\.key === "ArrowDown"/u);
    assert.match(source, /removeEventListener\("keydown", state\.onListKey\)/u);
    assert.match(source, /export function copyProjectTemplateReadiness/u);
    for (const id of ["project-template-list", "project-template-create", "project-template-play", "project-template-findings",
        "project-template-title", "project-template-summary", "project-template-preview"])
        assert.equal((html.match(new RegExp(`id="${id}"`, "gu")) ?? []).length, 1);
});
test("AX-APP-378 composes validated genre-neutral title and summary customization", () => {
    const source = acceptanceProjectTemplates[0]!, candidate = composeCustomizedProjectTemplateDescriptor(source, "My Project", "Custom summary");
    assert.equal(candidate.title, "My Project");
    assert.equal(candidate.summary, "Custom summary");
    assert.equal(candidate.manifest, source.manifest);
    assert.notEqual(candidate, source);
    assert.ok(Object.isFrozen(candidate));
    assert.throws(() => composeCustomizedProjectTemplateDescriptor(source, "", "Custom summary"), /invalid/u);
});
