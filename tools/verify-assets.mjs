import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
const manifest = JSON.parse(await readFile("assets.manifest.json", "utf8"));
const failures = [];
for (const [path, expected] of Object.entries(manifest.assets)) {
    const actual = createHash("sha256").update(await readFile(path)).digest("hex");
    if (actual !== expected)
        failures.push(`${path}: expected ${expected}, received ${actual}`);
}
if (failures.length > 0) {
    console.error(failures.join("\n"));
    process.exitCode = 1;
}
else
    console.log(`Asset integrity verified: ${Object.keys(manifest.assets).length} files.`);
