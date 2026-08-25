import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
const uiSource = await readFile(new URL("../src/app/summit-rush-ui.ts", import.meta.url), "utf8");
const mainSource = await readFile(new URL("../src/app/main.ts", import.meta.url), "utf8");
const styleSource = await readFile(new URL("../styles.css", import.meta.url), "utf8");
const glb = await readFile(new URL("../assets/workbench/summit_rush.glb", import.meta.url));
const jsonLength = glb.readUInt32LE(12);
const asset = JSON.parse(glb.subarray(20, 20 + jsonLength).toString("utf8"));
test("Summit Rush owns a genuine Axiom 3D/WebGL presentation", () => {
    assert.doesNotMatch(uiSource,
    /CanvasRenderingContext2D|getContext\(["']2d["']/u, "a pseudo-3D 2D canvas cannot be accepted as an Axiom 3D title-page game");
    assert.match(mainSource, /loadGlbFile[\s\S]*summit_rush\.glb[\s\S]*createSceneEngine/u,
    "the title-page launcher must decode the course GLB and give it to an Axiom scene engine");
    assert.match(mainSource, /Summit_Rider/u);
    assert.match(mainSource, /setSceneNodeTranslation\(engine, rider/u, "the gameplay presentation must publish rider motion into the live 3D scene");
    assert.match(styleSource, /\.summit-rush-hud\{z-index:2\}\.summit-rush-message\{z-index:1\}/u,
    "finish results must not intercept the always-available Exit to Axiom control");
});
test("articulated rider exposes genuine joint pivots rather than mutable mesh siblings", () => {
    const nodes = asset.nodes ?? [];
    const byName = new Map(nodes.map((node, index) => [node.name, { node, index }]));
    const required = ["Rider_Pelvis_Pivot", "Rider_Torso_Pivot",
        "Rider_Hip_L_Pivot", "Rider_Knee_L_Pivot", "Rider_Ankle_L_Pivot",
        "Rider_Hip_R_Pivot", "Rider_Knee_R_Pivot", "Rider_Ankle_R_Pivot",
        "Rider_Shoulder_L_Pivot", "Rider_Elbow_L_Pivot",
        "Rider_Shoulder_R_Pivot", "Rider_Elbow_R_Pivot"];
    for (const name of required) {
        const entry = byName.get(name);
        assert.ok(entry, `${name} must be exported`);
        assert.ok((entry.node.children?.length ?? 0) > 0, `${name} must own articulated children`);
        assert.equal(entry.node.mesh, undefined, `${name} must be a pivot, not directly-mutated mesh geometry`);
    }
});
