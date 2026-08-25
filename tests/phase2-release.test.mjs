import assert from "node:assert/strict";
import { mkdtemp, readFile, stat } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import test from "node:test";
import { buildPhase2Release } from "../tools/build-phase2-release.mjs";

test("AX-TOOL-BLD-006 builds budgeted cached web and portable desktop targets", async () => {
    const output = await mkdtemp(join(tmpdir(), "axiom-phase2-release-"));
    const relative = resolve(output).replaceAll("\\", "/");
    const first = await buildPhase2Release(process.cwd(), relative), second = await buildPhase2Release(process.cwd(), relative);
    assert.deepEqual(first.targets.map(value => value.id), ["single-file-web", "portable-desktop"]);
    assert.equal(first.artifactBytes < 8 * 1024 * 1024, true);
    assert.equal(second.reused, true);
    assert.deepEqual(first.qualityProfiles.map(value => value.id), ["safe", "balanced", "showcase"]);
    assert.deepEqual(first.corpus, ["fps", "strategy", "rpg", "bowling", "terrain", "animation", "blender", "summit-rush"]);
    assert.equal((await readFile(join(output, "desktop/index.html"), "utf8")).includes("Content-Security-Policy"), true);
    assert.equal((await stat(join(output, "desktop/launch.cmd"))).isFile(), true);
    assert.equal(first.recovery.saveMigration, "preserve-source");
});
