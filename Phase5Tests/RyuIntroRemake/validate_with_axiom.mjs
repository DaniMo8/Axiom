import { createHash } from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";
import { validateGlbAssetBytes } from "../../dist/src/assets/glb-validation.js";
const paths = ["assets/Ryu.glb", "Phase5Tests/RyuIntroRemake/Ryu_rigged_derivative.glb",
    "Phase5Tests/RyuIntroRemake/RyuIntroRemake_candidate.glb"];
const products = [];
for (const path of paths) { const bytes = await readFile(path); products.push({ path, bytes: bytes.length,
    sha256: createHash("sha256").update(bytes).digest("hex"), structure: validateGlbAssetBytes(bytes) }); }
const report = { schema: "axiom.phase5-remake-axiom-review/1", products, disposition: "quarantined-candidates",
    publicationAllowed: false, blockers: ["Blender 5.1.1 remains an untested lane.",
        "No selected Project Asset ID/generation exists for an authenticated AXBLENDTASK2.",
        "The one-bone derivative is mechanically valid but not a production articulated character rig."] };
await writeFile("Phase5Tests/RyuIntroRemake/axiom_candidate_review.json", JSON.stringify(report, null, 2) + "\n");
console.log(JSON.stringify(report, null, 2));
