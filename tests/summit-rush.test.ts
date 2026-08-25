import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { advanceSummitRush, createSummitRushState, formatSummitTime, sampleSummitTerrain } from "../src/gameplay/summit-rush.ts";
test("Summit Rush advances, carves, deforms snow and restarts deterministically", () => {
    let state = createSummitRushState();
    for (let tick = 0; tick < 180; tick++)
        state = advanceSummitRush(state, Object.freeze({
            steer: .7, tuck: true, brake: false, jump: false, trick: false, restart: false,
        }), 1 / 60);
    assert.equal(state.phase, "racing");
    assert.ok(state.z > 20);
    assert.ok(state.x > 0);
    assert.ok(state.speed > 10);
    assert.ok(state.trail.length > 20);
    assert.ok(state.trail.some(point => point.depth > .2));
    assert.deepEqual(new Set(state.trail.map(point => point.edge)), new Set([-1, 1]));
    assert.deepEqual(advanceSummitRush(state, Object.freeze({
        steer: 0, tuck: false, brake: false, jump: false, trick: false, restart: true,
    }), 1 / 60), createSummitRushState());
});
test("Summit Rush terrain and clock are stable", () => {
    assert.equal(sampleSummitTerrain(4, 200), sampleSummitTerrain(4, 200));
    assert.match(formatSummitTime(65.25), /^01:05\.25$/u);
});
test("Summit Rush publishes deterministic rider motion and grab receipts", () => {
    const ready = createSummitRushState();
    let takeoff = advanceSummitRush(ready, Object.freeze({
        steer: 0, tuck: false, brake: false, jump: true, trick: false, grab: 0, restart: false,
    }), 1 / 60);
    while (takeoff.grounded)
        takeoff = advanceSummitRush(takeoff, Object.freeze({
            steer: 0, tuck: false, brake: false, jump: false, trick: false, grab: 0, restart: false,
        }), 1 / 60);
    assert.equal(takeoff.motion, "takeoff");
    const leftGrab = advanceSummitRush(takeoff, Object.freeze({
        steer: -.4, tuck: false, brake: false, jump: false, trick: true, grab: -1, restart: false,
    }), 1 / 60);
    assert.equal(leftGrab.motion, "grab-left");
    assert.equal(leftGrab.grab, -1);
    const rightGrab = advanceSummitRush(takeoff, Object.freeze({
        steer: .4, tuck: false, brake: false, jump: false, trick: true, grab: 1, restart: false,
    }), 1 / 60);
    assert.equal(rightGrab.motion, "grab-right");
    assert.equal(rightGrab.grab, 1);
    assert.deepEqual(advanceSummitRush(takeoff, Object.freeze({
        steer: -.4, tuck: false, brake: false, jump: false, trick: true, grab: -1, restart: false,
    }), 1 / 60), leftGrab);
});
test("Summit Rush carve settles, curves and smoothly returns to neutral", () => {
    let state = createSummitRushState();
    const right = Object.freeze({
        steer: 1, tuck: false, brake: false, jump: false, trick: false, restart: false,
    });
    for (let tick = 0; tick < 90; tick++)
        state = advanceSummitRush(state, right, 1 / 60);
    assert.ok(state.carve > .99);
    assert.ok(state.x > 1);
    assert.ok(state.lateralSpeed > 0);
    assert.ok(state.edgeAngle < -.3);
    assert.ok(state.comShift > .17);
    const settled = state.carve;
    const neutral = Object.freeze({ ...right, steer: 0 });
    state = advanceSummitRush(state, neutral, 1 / 60);
    assert.ok(state.carve > 0 && state.carve < settled);
    for (let tick = 0; tick < 90; tick++)
        state = advanceSummitRush(state, neutral, 1 / 60);
    assert.ok(Math.abs(state.carve) < .001);
    assert.ok(Math.abs(state.edgeAngle) < .001);
    const left = advanceSummitRush(state, Object.freeze({ ...right, steer: -1 }), 1 / 20);
    assert.ok(left.edgeAngle > 0);
    assert.ok(left.comShift < 0);
});
test("Summit Rush brake settles into a skid, sheds speed and recovers smoothly", () => {
    let state = createSummitRushState();
    const coast = Object.freeze({
        steer: 0, tuck: false, brake: false, jump: false, trick: false, restart: false,
    });
    for (let tick = 0; tick < 180; tick++)
        state = advanceSummitRush(state, coast, 1 / 60);
    const startSpeed = state.speed;
    const brake = Object.freeze({ ...coast, brake: true });
    for (let tick = 0; tick < 120; tick++)
        state = advanceSummitRush(state, brake, 1 / 60);
    assert.ok(state.brakeAmount > .99);
    assert.ok(state.brakeYaw > .6);
    assert.ok(state.speed <= startSpeed * .75);
    const brakingSpeed = state.speed, brakingAmount = state.brakeAmount;
    state = advanceSummitRush(state, coast, 1 / 60);
    assert.ok(state.brakeAmount > 0 && state.brakeAmount < brakingAmount);
    for (let tick = 0; tick < 180; tick++)
        state = advanceSummitRush(state, coast, 1 / 60);
    assert.ok(state.brakeAmount < .001);
    assert.ok(state.brakeYaw < .001);
    assert.ok(state.speed > brakingSpeed);
});
test("Summit Rush intentional jump publishes takeoff, apex and landing receipts", () => {
    let state = createSummitRushState();
    const input = (jump = false, steer = 0) => Object.freeze({
        steer, tuck: false, brake: false, jump, trick: false, restart: false,
    });
    state = advanceSummitRush(state, input(true), 1 / 60);
    assert.equal(state.jumpPhase, "anticipation");
    assert.equal(state.grounded, true);
    while (state.jumpPhase === "anticipation")
        state = advanceSummitRush(state, input(), 1 / 60);
    assert.equal(state.jumpPhase, "takeoff");
    assert.equal(state.grounded, false);
    while (state.verticalSpeed > 0)
        state = advanceSummitRush(state, input(), 1 / 60);
    assert.equal(state.jumpPhase, "air");
    assert.ok(state.height > sampleSummitTerrain(state.x, state.z) + 1.05);
    while (!state.grounded)
        state = advanceSummitRush(state, input(), 1 / 60);
    assert.equal(state.jumpPhase, "landing");
    assert.equal(state.lastTrick, "CLEAN LANDING");
    assert.equal(state.trickRotation, 0);
    assert.equal(state.score, 0);
    assert.equal(state.landingCompression, 1);
    for (let tick = 0; tick < 30; tick++)
        state = advanceSummitRush(state, input(), 1 / 60);
    assert.equal(state.jumpPhase, "neutral");
    assert.equal(state.landingCompression, 0);
});
test("Summit Rush unstable lateral landing fails without trick score", () => {
    let state = createSummitRushState();
    const input = (jump = false) => Object.freeze({
        steer: 1, tuck: false, brake: false, jump, trick: false, restart: false,
    });
    state = advanceSummitRush(state, input(true), 1 / 60);
    for (let tick = 0; tick < 600 && state.jumpPhase !== "failed"; tick++)
        state = advanceSummitRush(state, input(), 1 / 60);
    assert.equal(state.jumpPhase, "failed");
    assert.equal(state.lastTrick, "ROUGH LANDING");
    assert.equal(state.score, 0);
    assert.equal(state.trickRotation, 0);
    assert.equal(state.landingCompression, 1);
});
test("Summit Rush rigid rider exports a connected pivot hierarchy", () => {
    const bytes = readFileSync("assets/workbench/summit_rush.glb");
    const jsonLength = bytes.readUInt32LE(12);
    const json = JSON.parse(bytes.subarray(20, 20 + jsonLength).toString()) as {
        nodes: {
            name?: string;
            children?: number[];
        }[];
    };
    const index = (name: string) => json.nodes.findIndex(node => node.name === name);
    const descendants = (root: number): number[] => (json.nodes[root]?.children ?? [])
        .flatMap(child => [child, ...descendants(child)]);
    for (const name of ["Rider_Pelvis_Pivot", "Rider_Hip_L_Pivot", "Rider_Hip_R_Pivot",
        "Rider_Knee_L_Pivot", "Rider_Knee_R_Pivot", "Rider_Shoulder_L_Pivot",
        "Rider_Shoulder_R_Pivot", "Rider_Elbow_L_Pivot", "Rider_Elbow_R_Pivot"]) {
        const nodeIndex = index(name);
        assert.ok(nodeIndex >= 0, name);
        assert.ok((json.nodes[nodeIndex]?.children?.length ?? 0) > 0, `${name} has children`);
    }
    assert.ok(descendants(index("Rider_Hip_L_Pivot")).includes(index("Rider_Shin_L")));
    assert.ok(descendants(index("Rider_Shoulder_R_Pivot")).includes(index("Rider_Forearm_R")));
});
test("Summit Rush writes paired edge trenches only while board contact is grounded", () => {
    let state = createSummitRushState();
    const coast = Object.freeze({ steer: .8, tuck: false, brake: false,
        jump: false, trick: false, restart: false });
    state = advanceSummitRush(state, coast, 1 / 60);
    assert.deepEqual(state.trail.slice(-2).map(point => point.edge), [-1, 1]);
    assert.equal(state.trail.at(-1)!.z, state.trail.at(-2)!.z);
    state = advanceSummitRush(state, Object.freeze({ ...coast, jump: true }), 1 / 60);
    while (state.grounded)
        state = advanceSummitRush(state, coast, 1 / 60);
    const launchSamples = state.trail.length;
    for (let tick = 0; tick < 5; tick++)
        state = advanceSummitRush(state, coast, 1 / 60);
    assert.equal(state.grounded, false);
    assert.equal(state.trail.length, launchSamples, "airborne board must not deform ground snow");
});
test("Summit Rush deformation history remains bounded under a long run", () => {
    let state = createSummitRushState();
    const input = Object.freeze({ steer: 0, tuck: false, brake: false,
        jump: false, trick: false, restart: false });
    for (let tick = 0; tick < 20000 && state.phase !== "finished"; tick++)
        state = advanceSummitRush(state, input, 1 / 60);
    assert.ok(state.trail.length <= 620);
    assert.ok(Number.isFinite(state.x) && Number.isFinite(state.z) && Number.isFinite(state.speed));
});
test("Summit Rush completes a deterministic full run and restart clears transient race state", () => {
    let state = createSummitRushState();
    const input = Object.freeze({ steer: 0, tuck: true, brake: false,
        jump: false, trick: false, restart: false });
    for (let tick = 0; tick < 10000 && state.phase !== "finished"; tick++)
        state = advanceSummitRush(state, input, 1 / 60);
    assert.equal(state.phase, "finished");
    assert.equal(state.checkpoint, 5);
    assert.ok(state.elapsed > 0 && state.elapsed < 60);
    assert.ok(state.score >= 7500);
    assert.equal(state.z, 900);
    const restarted = advanceSummitRush(state, Object.freeze({ ...input, restart: true }), 1 / 60);
    assert.deepEqual(restarted, createSummitRushState());
});
