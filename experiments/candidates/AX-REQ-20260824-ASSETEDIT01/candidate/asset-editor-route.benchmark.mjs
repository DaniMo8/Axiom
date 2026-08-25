import { performance } from "node:perf_hooks";
import { projectAssetEditorRoute } from "./asset-editor-route.ts";

const id = "01890f32-7b2c-7cc8-98c4-dc0c0c07398f";
const kinds = ["model", "material", "rig", "animation", "physics", "vfx", "audio", "prefab", "texture"];
const run = () => {
    const start = performance.now();
    for (let index = 0; index < 4096; index += 1)
        projectAssetEditorRoute({ assetId: id, displayName: `Asset ${index}`, kind: kinds[index % kinds.length],
            validation: "validated", sourceAvailable: true, runtimeReady: false });
    return performance.now() - start;
};
for (let warm = 0; warm < 20; warm += 1) run();
const samples = Array.from({ length: 100 }, run).sort((a, b) => a - b);
console.log(JSON.stringify({ format: "AXASSETEDITORBENCH1", environment: `${process.platform}-${process.arch}-node-${process.versions.node}`,
    projectionsPerSample: 4096, warmups: 20, samples: 100, budgetMillisecondsP95: 25,
    medianMilliseconds: samples[49], p95Milliseconds: samples[94], maximumMilliseconds: samples[99], passed: samples[94] < 25 }, null, 2));

