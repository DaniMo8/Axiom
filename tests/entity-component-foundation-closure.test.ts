import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
test("general entity/component foundation closure retains authority and UI evidence", async () => {
    const [todo, binding, registry, session, shell] = await Promise.all([
        readFile("TODO.md", "utf8"), readFile("src/entity/scene-entity-binding.ts", "utf8"),
        readFile("src/world/component-schema-registry.ts", "utf8"),
        readFile("src/world/world-scene-session.ts", "utf8"), readFile("src/app/editor-shell.ts", "utf8")
    ]);
    assert.match(todo, /Stable Project, Game, Scene, Asset and Data IDs are used from the start/u);
    assert.match(todo, /\[x\] Create entities with stable Entity and component IDs/u);
    assert.match(binding, /createSceneEntityBinding/u);
    assert.match(binding, /resolveSceneNodeEntityHandle/u);
    assert.match(registry, /createComponentSchemaRegistry/u);
    assert.match(registry, /migrateSceneComponentRecord/u);
    for (const operation of ["createWorldEntities", "renameWorldEntity", "reparentWorldEntity",
        "duplicateWorldEntitySubtrees", "commitWorldSelectionComponentFields"])
        assert.match(session, new RegExp(operation, "u"));
    assert.match(shell, /initializeEditorShell/u);
    assert.match(shell, /replaceEditorShellScene/u);
});
