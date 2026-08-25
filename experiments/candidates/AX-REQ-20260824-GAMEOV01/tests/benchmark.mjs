import { performance } from "node:perf_hooks";
import { composeGameOverviewProjection } from "../runtime/game-overview-projection.ts";
const freeze = value => {
    if (typeof value === "object" && value !== null && !Object.isFrozen(value)) {
        for (const child of Object.values(value)) freeze(child);
        Object.freeze(value);
    }
    return value;
};
const blockers = Array.from({ length: 4096 }, (_, index) => freeze({ id: `problem:p${String(index).padStart(4, "0")}`,
    message: `Problem ${index}`, actionId: `game.problem.p${String(index).padStart(4, "0")}` }));
const recentScenes = Array.from({ length: 64 }, (_, index) => freeze({ id: `scene:s${String(index).padStart(2, "0")}`,
    name: `Scene ${index}`, lastOpenedRevision: 1000 - index }));
const input = freeze({ schema: "axiom.game-overview-input/1", projectId: "project:benchmark", projectRevision: 1000,
    gameId: "game:benchmark", gameName: "Benchmark", startScene: freeze({ id: "scene:start", name: "Start" }),
    readiness: freeze({ blockers: freeze(blockers), warnings: freeze([]) }), play: freeze({ mode: "edit", busy: false }),
    checklist: freeze([]), qualityTarget: "balanced", recentScenes: freeze(recentScenes), lastBuild: null });
for (let index = 0; index < 50; index += 1) composeGameOverviewProjection(input);
const samples = [];
for (let index = 0; index < 200; index += 1) {
    const start = performance.now(); composeGameOverviewProjection(input); samples.push(performance.now() - start);
}
samples.sort((a, b) => a - b);
const p95 = samples[Math.ceil(samples.length * 0.95) - 1];
console.log(JSON.stringify({ schema: "axiom.game-overview-benchmark/1", corpus: { blockers: 4096, recentScenes: 64 },
    warmups: 50, samples: 200, unit: "ms", p95, budgetP95: 10, pass: p95 <= 10 }, null, 2));
if (p95 > 10) process.exitCode = 1;
