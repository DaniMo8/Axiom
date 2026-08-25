import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "node:fs/promises";
import { writeAuthoredCameraRig } from "../src/scene/authored-camera-rig.ts";
const rig = (kind: "attached" | "boom" | "overhead", distance: number, pitch: number) => Object.freeze({ kind, distance, height: 1.5, pitch, clearance: .2 });
test("AX-CAM-006 solves attached, obstruction-safe boom and overhead rigs", () => {
    const out = new Float64Array(9);
    writeAuthoredCameraRig(rig("attached", 4, 0), 1, 2, 3, 0, 0, out);
    assert.deepEqual([...out], [1, 3.5, 3, 1, 3.5, 3, 0, 0, 0]);
    writeAuthoredCameraRig(rig("boom", 4, 0), 0, 0, 0, 0, 2, out);
    assert.equal(out[8], 1.8);
    assert.ok(Math.abs(out[2]! + 1.8) < 1e-12);
    writeAuthoredCameraRig(rig("overhead", 10, .8), 0, 0, 0, 0, 0, out);
    assert.equal(out[7], -.8);
    assert.ok(out[1]! > 1.5);
});
test("AX-CAM-006 rejects before changing output", () => {
    const out = new Float64Array(9).fill(7), before = out.slice();
    assert.throws(() => writeAuthoredCameraRig(rig("boom", 4, 0), 0, 0, 0, 0, -1, out), /invalid/u);
    assert.deepEqual(out, before);
});
test("AX-APP-386 binds the visible rig to the production Scene camera authority", async () => {
    const [ui, main] = await Promise.all([
        readFile("src/app/camera-rig-ui.ts", "utf8"), readFile("src/app/main.ts", "utf8")
    ]);
    assert.match(ui, /state\.publisher\?\./u);
    assert.match(main, /setCameraRigPublisher\(cameraRigUi/u);
    assert.match(main, /setSceneOrbitCamera\(engine/u);
    assert.match(ui, /setInterval/u);
    assert.match(ui, /clearInterval/u);
    assert.match(ui, /publishRigPose\(state\)/u);
});
