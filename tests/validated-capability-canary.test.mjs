import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { applyStableSceneSelectionHit } from "../validated/facades/scene.mjs";
const manifestPath = new URL("../validated/scene/selection/AX-SEL-001/capability.json", import.meta.url);
test("AX-SEL-001 explicit manifest has fresh evidence and a working Scene facade", async () => {
    const manifest = JSON.parse(await readFile(manifestPath, "utf8"));
    assert.equal(manifest.schema, "axiom.validated-capability/v1");
    assert.equal(manifest.contractId, "AX-SEL-001");
    assert.equal(manifest.workflow, "scene");
    assert.equal(manifest.status, "approved");
    for (const evidence of manifest.evidence) {
        const bytes = await readFile(new URL(`../${evidence.path}`, import.meta.url));
        assert.equal(createHash("sha256").update(bytes).digest("hex"), evidence.sha256);
    }
    const id = "00000000000000000000000000000001";
    const result = applyStableSceneSelectionHit(Object.freeze([
        Object.freeze({ sourceNode: 7, entityId: id, selectable: true })
    ]), Object.freeze([]), 7, "replace");
    assert.deepEqual(result.selection, [id]);
});
