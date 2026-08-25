import assert from "node:assert/strict";
import test from "node:test";
import { commitTerrainAuthoringStroke,
createTerrainAuthoringSession, destroyTerrainAuthoringSession, undoTerrainAuthoringStroke } from "../src/terrain/terrain-authoring-session.ts";
test("AX-TER-022–024 commit height/biome strokes and undo with dirty chunks", () => {
    const session = createTerrainAuthoringSession(16, 8);
    const height = commitTerrainAuthoringStroke(session, Object.freeze({ kind: "height", edits: Object.freeze([
            Object.freeze({ globalX: -1, globalZ: 0, deltaMillimetres: 50 })
        ]) }));
    assert.deepEqual(height.dirtyChunks, ["-1,0"]);
    commitTerrainAuthoringStroke(session, Object.freeze({ kind: "biome", biomeId: "grass",
        samples: Object.freeze([Object.freeze({ globalX: 1, globalZ: 1, weight: 255 })]) }));
    assert.equal(session.strokeCount, 2);
    assert.equal(undoTerrainAuthoringStroke(session)!.kind, "biome");
    destroyTerrainAuthoringSession(session);
});
