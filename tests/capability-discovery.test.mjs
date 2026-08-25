import test from "node:test";
import assert from "node:assert/strict";
import { evaluateValidatedCapabilityCompositions, searchValidatedCapabilities } from "../tools/capability-discovery.mjs";
test("TOOL-CAP-012 deterministically ranks explicit intent and domain matches", async () => {
    const first = await searchValidatedCapabilities(process.cwd(), "stable scene selection", "scene", 10);
    const second = await searchValidatedCapabilities(process.cwd(), "stable scene selection", "scene", 10);
    assert.deepEqual(first, second);
    assert.equal(first.format, "AXCAPSEARCH1");
    assert.match(first.catalogHash, /^[a-f0-9]{64}$/u);
    assert.equal(first.matches[0].id, "AX-SEL-001");
    assert.equal(first.matches[0].classification, "explicit");
    assert.ok(Object.isFrozen(first));
    assert.ok(Object.isFrozen(first.matches));
});
test("TOOL-CAP-014 binds rejected compositions to exact near matches and search hashes", async () => {
    const search = await searchValidatedCapabilities(process.cwd(), "stable scene selection", "scene", 10);
    const result = evaluateValidatedCapabilityCompositions("AX-REQ-20260823-COMPOSE", [search], [{
            capabilityIds: ["AX-SEL-001"], blockingConstraints: ["signature", "effects"],
            rationale: "Selection state cannot produce the requested navigation route or path findings."
        }]);
    assert.equal(result.format, "AXCAPCOMP1");
    assert.equal(result.attempts[0].components[0].id, "AX-SEL-001");
    assert.equal(result.attempts[0].result, "cannot-compose");
    assert.match(result.evidenceHash, /^[a-f0-9]{64}$/u);
    assert.ok(Object.isFrozen(result.attempts[0].components));
    assert.deepEqual(result, evaluateValidatedCapabilityCompositions("AX-REQ-20260823-COMPOSE", [search], [{
            capabilityIds: ["AX-SEL-001"], blockingConstraints: ["signature", "effects"],
            rationale: "Selection state cannot produce the requested navigation route or path findings."
        }]));
});
test("TOOL-CAP-014 rejects unsearched capabilities and dishonest empty composition claims", async () => {
    const search = await searchValidatedCapabilities(process.cwd(), "stable scene selection", "scene", 10);
    assert.throws(() => evaluateValidatedCapabilityCompositions("AX-REQ-20260823-COMPOSE", [search], [{
            capabilityIds: ["AX-NOT-SEARCHED"], blockingConstraints: ["signature"],
            rationale: "This capability was not present in the immutable near-match evidence."
        }]), /not present/);
    assert.throws(() => evaluateValidatedCapabilityCompositions("AX-REQ-20260823-COMPOSE", [search], [{
            capabilityIds: [], blockingConstraints: ["signature"],
            rationale: "An empty attempt must explicitly say that no approved match was available."
        }]), /no-approved-match/);
});
test("TOOL-CAP-012 supports exact IDs and rejects ambiguous search authority", async () => {
    const exact = await searchValidatedCapabilities(process.cwd(), "ax-sel-001", "all", 1);
    assert.equal(exact.matches[0].id, "AX-SEL-001");
    assert.equal(exact.matches[0].score >= 1000, true);
    await assert.rejects(() => searchValidatedCapabilities(process.cwd(), "x", "scene", 10), /invalid/);
    await assert.rejects(() => searchValidatedCapabilities(process.cwd(), "selection", "engine", 10), /invalid/);
    await assert.rejects(() => searchValidatedCapabilities(process.cwd(), "selection", "scene", 101), /invalid/);
});
