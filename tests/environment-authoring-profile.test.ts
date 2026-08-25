import assert from "node:assert/strict";
import test from "node:test";
import { compileEnvironmentProfile, copyEnvironmentProfileDefinition, destroyEnvironmentProfile, decodeEnvironmentProfileDefinition,
encodeEnvironmentProfileDefinition, resolveEnvironmentTier } from "../src/environment/environment-authoring-profile.ts";
const definition = Object.freeze({ timeOfDayHours: 18, latitudeDegrees: -33.86, skyExposure: 1.2,
    fogDensity: .02, cloudCoverage: .7, precipitation: "rain" as const, precipitationIntensity: .8,
    wind: Object.freeze([6, 0, -2] as const), fireIntensity: .5, smokeIntensity: .4,
    waterActivity: .6, sandActivity: .2, grassDensity: .9 });
test("AX-ENV-008–010 compile profiles and degrade effects deterministically", () => {
    const profile = compileEnvironmentProfile(definition);
    const safe = resolveEnvironmentTier(profile, "safe", false), showcase = resolveEnvironmentTier(profile, "showcase", false);
    assert.ok(safe.particleBudget < showcase.particleBudget);
    assert.ok(safe.grassCoverage < showcase.grassCoverage);
    assert.equal(showcase.precipitation, "rain");
    assert.deepEqual(copyEnvironmentProfileDefinition(profile), definition);
    const reduced = resolveEnvironmentTier(profile, "showcase", true);
    assert.ok(reduced.particleBudget < showcase.particleBudget);
    assert.ok(reduced.windAnimationScale < showcase.windAnimationScale);
    destroyEnvironmentProfile(profile);
    assert.throws(() => resolveEnvironmentTier(profile, "safe", false));
});
test("AX-ENV-012/013 canonically roundtrip validated profile persistence", () => {
    const bytes = encodeEnvironmentProfileDefinition(definition);
    assert.deepEqual(decodeEnvironmentProfileDefinition(bytes), definition);
    assert.throws(() => decodeEnvironmentProfileDefinition(new TextEncoder().encode('{"version":2,"profile":{}}')));
});
test("AX-ENV-008 rejects malformed physical and normalized ranges", () => {
    assert.throws(() => compileEnvironmentProfile(Object.freeze({ ...definition, timeOfDayHours: 24 })));
    assert.throws(() => compileEnvironmentProfile(Object.freeze({ ...definition,
        wind: Object.freeze([Infinity, 0, 0] as const) })));
});
