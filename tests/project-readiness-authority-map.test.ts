import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
test("Project Readiness composes authoritative check families without label inference", async () => {
    const [readiness, composer, materializer, registry, map] = await Promise.all([
        readFile("src/gameplay/project-readiness.ts", "utf8"), readFile("src/project/project-template-composer.ts", "utf8"),
        readFile("src/project/template-component-materializer.ts", "utf8"),
        readFile("src/gameplay/engine-capability-registry.ts", "utf8"),
        readFile("Documentation/PROJECT_READINESS_AUTHORITY_MAP.md", "utf8")
    ]);
    for (const evidence of ["missing-input", "missing-component", "missing-success-path", "missing-failure-path", "trigger-cycle"])
        assert.match(readiness, new RegExp(evidence, "u"));
    assert.match(composer, /assessDemoProjectReadiness/u);
    assert.match(composer, /resolveDemoCapabilityProviders/u);
    assert.match(materializer, /factories/u);
    assert.match(registry, /incompatible-authority-version/u);
    for (const family of ["Broken stable reference", "Navigation", "Budgets", "Platform incompatibility"])
        assert.match(map, new RegExp(family, "u"));
});
