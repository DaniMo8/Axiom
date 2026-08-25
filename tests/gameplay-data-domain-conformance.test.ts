import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
test("generic gameplay Data domains are visibly operable and honestly documented", async () => {
    const [html, ui, specification] = await Promise.all([readFile("index.html", "utf8"),
        readFile("src/app/data-authoring-ui.ts", "utf8"), readFile("Documentation/GAMEPLAY_DATA_DOMAIN_SPECIFICATIONS.md", "utf8")]);
    assert.match(html, /Schema &amp; inventory<\/b><span>Available/u);
    assert.match(html, /Campaign flags<\/b><span>Available/u);
    assert.match(html, /id="equipment-inspector-root"/u);
    assert.equal(/persistence is pending/u.test(ui), false);
    for (const concept of ["Health, mana, ammo, armor", "Items and inventory", "Equipment", "Abilities and unlocks",
        "Achievements", "Relationships", "Flags"])
        assert.match(specification, new RegExp(concept, "u"));
});
test("project changes restore project-keyed typed binding definitions", async () => {
    const main = await readFile("src/app/main.ts", "utf8"), callback = main.indexOf("setProjectUiChangePublisher(projectUi");
    const restore = main.indexOf("replaceTypedDataBindingEditorDefinitions(typedDataBindingEditorUi", callback);
    assert.ok(callback >= 0 && restore > callback);
    assert.match(main.slice(restore, restore + 180), /loadTypedDataBindingDefinitions\(\)/u);
    assert.match(main.slice(callback), /restoreEquipmentLoadout\(\)/u);
    assert.match(main, /initializeEquipmentInspectorUi\([\s\S]*equipmentStorageKey/u);
});
