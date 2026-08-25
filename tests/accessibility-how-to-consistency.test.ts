import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
test("human and agent accessibility instructions preserve certification boundaries", async () => {
    const [human, agent, protocol] = await Promise.all([readFile("Documentation/HOW_TO_USE_AXIOM.md", "utf8"),
        readFile("Documentation/AGENT_AUTHORING_GUIDE.md", "utf8"), readFile("Documentation/ACCESSIBILITY_AUDIT_API.md", "utf8")]);
    for (const source of [human, agent])
        assert.match(source, /axiomAccessibilityAudit\(\)/u);
    assert.match(human, /Touch:Primary/u);
    assert.match(human, /Add accessible alternative/u);
    assert.match(protocol, /320×568/u);
    assert.match(protocol, /200% browser zoom/u);
    for (const source of [human, agent, protocol])
        assert.match(source, /physical/iu);
});
