import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
test("World projection, orbit and light fields delegate to callable receipts", async () => {
    const source = await readFile("src/app/world-authoring-ui.ts", "utf8");
    for (const name of ["requestWorldCameraProjection", "requestWorldOrbitCamera", "requestWorldLightDirection"])
        assert.match(source, new RegExp(`export function ${name}`, "u"));
    assert.match(source, /requestWorldCameraProjection\(facade/u);
    assert.match(source, /requestWorldOrbitCamera\(facade/u);
    assert.match(source, /requestWorldLightDirection\(facade/u);
    assert.match(source, /engine\.lightDirection\[0\]/u);
});
