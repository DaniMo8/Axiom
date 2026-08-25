import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
test("Camera Rig Preview delegates to a callable effective-pose receipt", async () => {
    const source = await readFile("src/app/camera-rig-ui.ts", "utf8");
    assert.match(source, /export function requestCameraRigPreview/u);
    assert.match(source, /requestCameraRigPreview\(owner\)/u);
    assert.match(source, /verticalFovRadians: sample\.verticalFovRadians/u);
    assert.match(source, /safeFrame: sample\.safeFrame/u);
});
