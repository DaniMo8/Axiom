import { createHash } from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";
import { readEmbeddedAxiomAssetId, validateGlbAssetBytes } from "../../dist/src/assets/glb-validation.js";

const sourcePath = "assets/Ryu.glb";
const candidatePath = "Phase5Tests/RyuIntro/RyuIntro_candidate.glb";
const source = await readFile(sourcePath);
const candidate = await readFile(candidatePath);
const digest = bytes => createHash("sha256").update(bytes).digest("hex");
const report = Object.freeze({
    schema: "axiom.phase5-axiom-review/1",
    source: Object.freeze({ path: sourcePath, bytes: source.length, sha256: digest(source),
        structure: validateGlbAssetBytes(source), assetId: readEmbeddedAxiomAssetId(source) }),
    candidate: Object.freeze({ path: candidatePath, bytes: candidate.length, sha256: digest(candidate),
        structure: validateGlbAssetBytes(candidate), assetId: readEmbeddedAxiomAssetId(candidate) }),
    disposition: "quarantined-candidate",
    publicationAllowed: false,
    blockers: Object.freeze(["Blender 5.1.1 is an untested protocol lane.",
        "The loose source file has no embedded Axiom Asset ID and no selected Project generation.",
        "No governed Extension task/result envelope was available."]),
});
await writeFile("Phase5Tests/RyuIntro/axiom_candidate_review.json", `${JSON.stringify(report, null, 2)}\n`);
console.log(JSON.stringify(report, null, 2));
