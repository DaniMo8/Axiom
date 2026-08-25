import { createHash } from "node:crypto";
import { performance } from "node:perf_hooks";
import { createSceneNavigationBakeProjectionAuthorityV3 }
    from "../src/scene/scene-navigation-bake-projection.v3.ts";

const frozen = Object.freeze;
const digest = value => createHash("sha256").update(value).digest("hex");
const id = suffix => `0198e999-5c00-7000-8000-${suffix.toString(16).padStart(12, "0")}`;
const point = (x, y, z) => frozen({ x, y, z });
const box = x => frozen({ min: point(x, 0, 0), max: point(x + 1, 2, 1) });
const intent = index => {
    const kinds = ["bounds", "surface", "modifier", "obstacle", "link"];
    const kind = kinds[index % 5];
    const common = { id: id(index + 10), kind, enabled: index % 7 !== 0 };
    if (kind === "bounds") return frozen({ ...common, bounds: box(index) });
    if (kind === "surface")
        return frozen({ ...common, bounds: box(index), inclusion: index % 2 ? "exclude" : "include" });
    if (kind === "modifier")
        return frozen({ ...common, bounds: box(index), areaKey: `area.${index % 32}` });
    if (kind === "obstacle")
        return frozen({ ...common, bounds: box(index), blocking: index % 2 === 0 });
    return frozen({ ...common, start: point(index, 0, 0), end: point(index + 1, 0, 1),
        direction: index % 2 ? "bidirectional" : "one-way", areaKey: `area.${index % 32}`,
        traversalCost: 1 + index % 10 });
};
const source = frozen({ sceneId: id(1), sceneRevision: 42, geometryHash: "a".repeat(64),
    physicsHash: "b".repeat(64), agentProfile: frozen({ id: id(2), hash: "c".repeat(64),
        radius: .4, height: 1.8, maxSlopeDegrees: 45, maxStepHeight: .3,
        abilities: frozen(["climb", "jump", "walk"]) }), areaCosts: null,
    intents: frozen(Array.from({ length: 10000 }, (_, index) => intent(index)).reverse()) });
const authority = createSceneNavigationBakeProjectionAuthorityV3(digest);
const warmups = 5, samples = 30, timings = [];
for (let index = 0; index < warmups; index++) await authority.project(source);
for (let index = 0; index < samples; index++) {
    const start = performance.now();
    await authority.project(source);
    timings.push(performance.now() - start);
}
const ordered = [...timings].sort((a, b) => a - b);
const percentile = rank => ordered[Math.ceil(rank * ordered.length) - 1];
const p95 = percentile(.95);
const result = { format: "AXNAVBENCHATTEMPT1", requestId: "AX-REQ-20260824-NAVINT01", attempt: 5,
    operation: "descriptor-safe-plan-and-unbaked-projection", environment: `${process.platform}-${process.arch}-node-${process.versions.node}`,
    corpus: { intentCount: 10000, kinds: { bounds: 2000, surface: 2000, modifier: 2000,
        obstacle: 2000, link: 2000 } }, warmups, sampleCount: samples, unit: "milliseconds",
    p50: percentile(.5), p95, p99: percentile(.99), maximum: ordered.at(-1), budgetP95: 250,
    passed: p95 <= 250 };
process.stdout.write(`${JSON.stringify(result, null, 2)}\n`);
if (!result.passed) process.exitCode = 1;
