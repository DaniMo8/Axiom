import { writeFile } from "node:fs/promises";
import { createBlenderClipContract, createPortableVfxRecipe, preflightBlenderAuthoring }
    from "../../src/assets/blender-authoring-workflow.ts";

const facts = Object.freeze({ nodes: 1, meshes: 1, skins: 0, animations: 0 });
const result = Object.freeze({
    schema: "axiom.phase5-remake-contracts/1",
    initialAnimationPreflight: preflightBlenderAuthoring("animate", facts),
    rigDerivativePreflight: preflightBlenderAuthoring("rig", facts),
    recipes: Object.freeze({ lightning: createPortableVfxRecipe("lightning"),
        energyProjectile: createPortableVfxRecipe("energy-projectile") }),
    clip: createBlenderClipContract(Object.freeze({ id: "727975696e74726f72656d616b653031", name: "Original Lightning Intro",
        start: 1, end: 96, fps: 24, role: "intro", loop: false, rootMotion: false,
        events: Object.freeze([Object.freeze({ frame: 12, name: "lightning.begin" }),
            Object.freeze({ frame: 58, name: "projectile.release" }), Object.freeze({ frame: 88, name: "intro.complete" })]) })),
    identityStatus: "blocked-no-selected-axiom-asset",
});
await writeFile("Phase5Tests/RyuIntroRemake/workflow_contracts.json", `${JSON.stringify(result, null, 2)}\n`);
console.log(JSON.stringify(result, null, 2));
