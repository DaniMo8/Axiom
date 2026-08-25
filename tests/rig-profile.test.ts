import assert from "node:assert/strict";
import test from "node:test";
import { createRigProfile, decodeRigProfile, destroyRigProfile,
encodeRigProfile, readRigProfile, setRigHumanoidMapping, setRigJointConstraint, setRigRetargetProfile } from "../src/assets/rig-profile.ts";
test("AX-ADB-070..077 round-trip canonical mapping constraints and retarget policy", () => {
    const owner = createRigProfile("1".repeat(64), "2".repeat(64), 3);
    setRigHumanoidMapping(owner, "hips", 0);
    setRigHumanoidMapping(owner, "head", 2);
    setRigJointConstraint(owner, 2, [0, 0, 0, 1], [-30, -45, -20], [30, 45, 20]);
    setRigRetargetProfile(owner, 1.8, "uniform");
    const bytes = encodeRigProfile(owner), copy = decodeRigProfile(bytes);
    assert.deepEqual(readRigProfile(copy), readRigProfile(owner));
    const corrupt = bytes.slice();
    corrupt[0] ^= 1;
    assert.throws(() => decodeRigProfile(corrupt));
    destroyRigProfile(copy);
    destroyRigProfile(owner);
});
