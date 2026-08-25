import assert from "node:assert/strict";
import test from "node:test";
import { projectPlayLifecycleStatus, readControllerAuthoringConfig } from "../src/app/controller-play-authoring.ts";
class Input {
    type = "number";
    isConnected = true;
    readonly valueAsNumber: number;
    constructor(valueAsNumber: number) { this.valueAsNumber = valueAsNumber; }
    checkValidity() { return true; }
}
test("AX-APP-190 reads visible controller/camera controls into canonical configuration", () => {
    const values = new Map([["controller-move-speed", 5], ["controller-look-sensitivity", 2], ["controller-gravity", 9.81],
        ["controller-jump-speed", 5], ["controller-pitch-limit", 1.4], ["camera-yaw", .5], ["camera-pitch", .2]]);
    const prior = globalThis.HTMLInputElement;
    Object.defineProperty(globalThis, "HTMLInputElement", { configurable: true, value: Input });
    try {
        const result = readControllerAuthoringConfig({ getElementById: (id: string) => new Input(values.get(id)!) } as unknown as Document);
        assert.equal(result.mapping.moveOffset, 0);
        assert.equal(result.mapping.interactOffset, 5);
        assert.equal(result.gravity, 9.81);
        assert.ok(Object.isFrozen(result) && Object.isFrozen(result.mapping));
    }
    finally {
        Object.defineProperty(globalThis, "HTMLInputElement", { configurable: true, value: prior });
    }
});
test("AX-APP-191 truthfully projects edit/play/pause lifecycle", () => {
    assert.equal(projectPlayLifecycleStatus("edit", null, true).status.includes("unsaved"), true);
    const snapshot = Object.freeze({ x: 0, y: 0, z: 0, yaw: 0, pitch: 0, verticalVelocity: 0, grounded: true,
        jump: false, interact: false, tick: 7, generation: 2 });
    const playing = projectPlayLifecycleStatus("playing", snapshot, false), paused = projectPlayLifecycleStatus("paused", snapshot, false);
    assert.equal(playing.canPause, true);
    assert.equal(playing.status.includes("discarded on Stop"), true);
    assert.equal(paused.canStep, true);
    assert.equal(paused.canStop, true);
    assert.ok(Object.isFrozen(paused));
});
test("AX-APP-191 rejects inconsistent lifecycle state", () => {
    assert.throws(() => projectPlayLifecycleStatus("playing", null, false), TypeError);
    const snapshot = Object.freeze({ x: 0, y: 0, z: 0, yaw: 0, pitch: 0, verticalVelocity: 0, grounded: false,
        jump: false, interact: false, tick: -1, generation: 0 });
    assert.throws(() => projectPlayLifecycleStatus("edit", snapshot, false), TypeError);
});
