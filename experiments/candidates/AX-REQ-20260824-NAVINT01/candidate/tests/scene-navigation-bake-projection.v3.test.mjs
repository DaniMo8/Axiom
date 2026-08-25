import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import test from "node:test";
import { createSceneNavigationBakeProjectionAuthorityV3 } from "../src/scene/scene-navigation-bake-projection.v3.ts";
const frozen = Object.freeze, digest = value => createHash("sha256").update(value).digest("hex");
const id = suffix => `0198e999-5c00-7000-8000-${suffix.toString(16).padStart(12, "0")}`;
const input = frozen({ sceneId: id(1), sceneRevision: 1, geometryHash: "a".repeat(64), physicsHash: "b".repeat(64),
    agentProfile: frozen({ id: id(2), hash: "c".repeat(64), radius: .4, height: 1.8, maxSlopeDegrees: 45,
        maxStepHeight: .3, abilities: frozen(["walk"]) }), areaCosts: null, intents: frozen([]) });
test("attempt 0004 exposes only planned unbaked state without an active-key parameter", async () => {
    const authority = createSceneNavigationBakeProjectionAuthorityV3(digest), projection = await authority.project(input);
    assert.deepEqual(Object.keys(authority), ["project"]); assert.equal(projection.status, "unbaked");
    assert.equal(projection.reason, "derived-product-authority-unavailable");
    assert.deepEqual(projection.limitations, ["NO_AUTHENTICATED_DERIVED_PRODUCT", "NO_CURRENT_FRESHNESS_CLAIM"]);
    assert.match(projection.plannedProductKey, /^[0-9a-f]{64}$/u); assert.equal("activeProductKey" in projection, false);
});
