import assert from "node:assert/strict";
import test from "node:test";
import { resolveBlenderCompatibility } from "../src/assets/blender-compatibility.ts";

const probe = (version: string, buildHash = "abcdef0123456789") => Object.freeze({ available: true, version, buildHash,
    platform: "Windows-11", pythonVersion: "3.11.9" });
test("AX-AST-166 qualifies only tested Blender 4.5 and 5.2 LTS lanes", () => {
    const lane45 = resolveBlenderCompatibility(probe("4.5.12")), lane52 = resolveBlenderCompatibility(probe("5.2.1"));
    assert.equal(lane45.available, true); assert.equal(lane45.lane, "4.5-lts"); assert.equal(lane45.protocol, "axiom.blender/2");
    assert.equal(lane52.available, true); assert.equal(lane52.lane, "5.2-lts");
    assert.equal(lane45.supportedOperations.length, 8);
});
test("AX-AST-166 reports historical, future, malformed and unavailable installations honestly", () => {
    assert.equal(resolveBlenderCompatibility(probe("4.3.2")).qualification, "degraded");
    assert.equal(resolveBlenderCompatibility(probe("5.1.2")).qualification, "untested");
    assert.equal(resolveBlenderCompatibility(probe("5.3.0-alpha")).qualification, "untested");
    assert.equal(resolveBlenderCompatibility(probe("4.5.12", "unknown")).qualification, "blocked");
    assert.equal(resolveBlenderCompatibility(Object.freeze({ available: false, version: null, buildHash: null,
        platform: null, pythonVersion: null })).qualification, "unavailable");
});
test("AX-AST-166 rejects mutable and malformed probes", () => {
    assert.throws(() => resolveBlenderCompatibility({ available: true, version: "4.5.12", buildHash: "abcdef0",
        platform: "Windows", pythonVersion: "3.11" }), TypeError);
    assert.throws(() => resolveBlenderCompatibility(Object.freeze({ available: true, version: 45, buildHash: "abcdef0",
        platform: "Windows", pythonVersion: "3.11" }) as never), TypeError);
});
