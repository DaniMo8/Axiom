import assert from "node:assert/strict";
import test from "node:test";
import { discoverBlenderCandidates, parseBlenderProbeOutput } from "../tools/blender/discover-blender.mjs";

test("AX-TOOL-BLD-007 parses one bounded exact Blender probe record", () => {
    const value = parseBlenderProbeOutput('noise\nAXIOM_BLENDER_PROBE={"version":"5.2.1","build_hash":"ABCDEF0123","platform":"Windows","python":"3.11.9"}\n');
    assert.deepEqual(value, Object.freeze({ version: "5.2.1", buildHash: "abcdef0123", platform: "Windows", pythonVersion: "3.11.9" }));
    assert.equal(parseBlenderProbeOutput("Blender 5.2.1"), null);
});
test("AX-TOOL-BLD-008 uses only configured and shallow standard installation paths", () => {
    const values = discoverBlenderCandidates(Object.freeze({ ProgramFiles: "C:\\Program Files" }), ["D:\\DCC\\blender.exe"]);
    assert.equal(values.some(value => value.endsWith("Blender 4.5\\blender.exe")), true);
    assert.equal(values.some(value => value.endsWith("Blender 5.2\\blender.exe")), true);
    assert.equal(values.some(value => value.endsWith("DCC\\blender.exe")), true);
});
