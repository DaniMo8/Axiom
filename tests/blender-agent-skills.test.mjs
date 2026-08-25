import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

test("Phase 5 routes Blender content authoring and bridge development through distinct skills", async () => {
    const [authoring, bridge, agents] = await Promise.all([
        readFile("Skills/axiom-blender-authoring/SKILL.md", "utf8"),
        readFile("Skills/axiom-blender-bridge-development/SKILL.md", "utf8"),
        readFile("AGENTS.md", "utf8"),
    ]);
    assert.match(authoring, /^---\nname: axiom-blender-authoring\n/u);
    assert.match(authoring, /Return a candidate only/u);
    assert.match(authoring, /When Blender is unavailable/u);
    assert.match(bridge, /^---\nname: axiom-blender-bridge-development\n/u);
    assert.match(bridge, /untrusted external worker/u);
    assert.match(bridge, /discover → research → contract → experiment → verify → validate → adopt/u);
    assert.match(agents, /Skills\/axiom-blender-authoring\/SKILL\.md/u);
    assert.match(agents, /Skills\/axiom-blender-bridge-development\/SKILL\.md/u);
});

test("Blender authoring skill routes every supported discipline and keeps Scene policy in Axiom", async () => {
    const [skill, model, rig, scene, roundtrip] = await Promise.all([
        readFile("Skills/axiom-blender-authoring/SKILL.md", "utf8"),
        readFile("Skills/axiom-blender-authoring/references/model-production.md", "utf8"),
        readFile("Skills/axiom-blender-authoring/references/rig-animation.md", "utf8"),
        readFile("Skills/axiom-blender-authoring/references/scene-assembly.md", "utf8"),
        readFile("Skills/axiom-blender-authoring/references/connection-and-roundtrip.md", "utf8"),
    ]);
    for (const reference of ["model-production.md", "rig-animation.md", "scene-assembly.md"])
        assert.match(skill, new RegExp(reference.replace(".", "\\."), "u"));
    assert.match(model, /Collision source is separate from gameplay physics policy/u);
    assert.match(rig, /slotted actions/u);
    assert.match(scene, /Axiom owns Scene placement/u);
    assert.match(roundtrip, /Offline handoff/u);
    assert.match(roundtrip, /Never repeat a mutating task/u);
});
test("Phase 5 exposes exact Blender compatibility to the compact agent surface", async () => {
    const [main, ui] = await Promise.all([readFile("src/app/main.ts", "utf8"),
        readFile("src/app/blender-pool-workbench-ui.ts", "utf8")]);
    assert.match(main, /id: "asset\.blender\.preflight"/u);
    assert.match(main, /blender: \(\) => inspectBlenderWorkbenchCompatibility/u);
    assert.match(ui, /setBlenderWorkbenchInstallation/u);
    assert.match(ui, /data.*qualification|dataset\["qualification"\]/u);
});
