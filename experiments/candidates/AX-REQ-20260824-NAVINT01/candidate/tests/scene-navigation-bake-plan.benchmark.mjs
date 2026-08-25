import { createHash } from "node:crypto";
import { performance } from "node:perf_hooks";
import { createSceneNavigationBakePlanner } from "../src/scene/scene-navigation-bake-plan.ts";

const frozen = Object.freeze;
const digest = value => createHash("sha256").update(value).digest("hex");
const id = suffix => `0198e999-5c00-7000-8000-${suffix.toString(16).padStart(12, "0")}`;
const point = (x, y, z) => frozen({ x, y, z });
const box = x => frozen({ min: point(x, 0, 0), max: point(x + 1, 2, 1) });
const makeIntent = index => {
    const kind = ["bounds", "surface", "modifier", "obstacle", "link"][index % 5], common = { id: id(index + 10), kind, enabled: index % 7 !== 0 };
    if (kind === "bounds") return frozen({ ...common, bounds: box(index) });
    if (kind === "surface") return frozen({ ...common, bounds: box(index), inclusion: index % 2 === 0 ? "include" : "exclude" });
    if (kind === "modifier") return frozen({ ...common, bounds: box(index), areaKey: `area.${index % 32}` });
    if (kind === "obstacle") return frozen({ ...common, bounds: box(index), blocking: index % 2 === 0 });
    return frozen({ ...common, start: point(index, 0, 0), end: point(index + 1, 0, 1), direction: index % 2 === 0 ? "one-way" : "bidirectional",
        areaKey: `area.${index % 32}`, traversalCost: 1 + index % 10 });
};
const input = frozen({ sceneId: id(1), sceneRevision: 42, geometryHash: "a".repeat(64), physicsHash: "b".repeat(64),
    agentProfile: frozen({ id: id(2), hash: "c".repeat(64), radius: .4, height: 1.8, maxSlopeDegrees: 45,
        maxStepHeight: .3, abilities: frozen(["climb", "jump", "walk"]) }),
    areaCosts: frozen({ id: id(3), revision: 8, hash: "d".repeat(64), costs: frozen(Array.from({ length: 32 }, (_, index) =>
        frozen({ areaKey: `area.${index}`, cost: 1 + index / 10 }))) }),
    intents: frozen(Array.from({ length: 10_000 }, (_, index) => makeIntent(index)).reverse()) });
const planner = createSceneNavigationBakePlanner(digest), warmups = 5, sampleCount = 30, timings = [];
for (let index = 0; index < warmups; index += 1) await planner.plan(input);
let productKey = "";
for (let index = 0; index < sampleCount; index += 1) {
    const start = performance.now(), result = await planner.plan(input);
    timings.push(performance.now() - start); productKey = result.productKey;
}
const ordered = [...timings].sort((a, b) => a - b), percentile = rank => ordered[Math.ceil(rank * ordered.length) - 1];
const result = { format: "AXNAVBENCHATTEMPT1", requestId: "AX-REQ-20260824-NAVINT01", attempt: 1,
    environment: `${process.platform}-${process.arch}-node-${process.versions.node}`, corpus: { intentCount: 10_000,
        kinds: { bounds: 2_000, surface: 2_000, modifier: 2_000, obstacle: 2_000, link: 2_000 }, areaCostCount: 32 },
    warmups, sampleCount, unit: "milliseconds", p50: percentile(.5), p95: percentile(.95), p99: percentile(.99),
    maximum: ordered.at(-1), budgetP95: 250, passed: percentile(.95) <= 250, productKey };
process.stdout.write(`${JSON.stringify(result, null, 2)}\n`);
if (!result.passed) process.exitCode = 1;
