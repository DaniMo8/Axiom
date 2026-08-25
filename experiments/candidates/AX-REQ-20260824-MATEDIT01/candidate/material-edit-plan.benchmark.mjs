import { performance } from "node:perf_hooks";
import { planMaterialAssetEdit } from "./material-edit-plan.ts";
const aid = "01890f32-7b2c-7cc8-98c4-dc0c0c07398f",
tex1 = "01890f32-7b2c-7cc8-98c4-dc0c0c073990", tex2 = "01890f32-7b2c-7cc8-98c4-dc0c0c073991", use = "01890f32-7b2c-7cc8-98c4-dc0c0c073992";
const values = (texture, roughness) => Object.freeze({ baseColor: Object.freeze([1, 1, 1, 1]), metallic: .2, roughness, normalScale: 1,
    occlusionStrength: 1, emissive: Object.freeze([0, 0, 0]), alphaMode: "OPAQUE", alphaCutoff: .5, doubleSided: false,
    textures: Object.freeze({ "base-color": texture, "metallic-roughness": null, normal: null, occlusion: null, emissive: null }) });
const input = Object.freeze({ assetId: aid, displayName: "Hero coat", slotKey: "body.coat", expectedAssetRevision: 7, expectedDependencyRevision: 9,
    current: values(tex1, .7), proposed: values(tex2, .4), currentDependencies: Object.freeze([tex1]), availableTextures: Object.freeze([tex1, tex2]),
    usedBy: Object.freeze([use]), blenderAvailable: false, slotPresentAfterReimport: true });
const run = () => {
    const start = performance.now();
    for (let i = 0; i < 4096; i++)
        planMaterialAssetEdit(input);
    return performance.now() - start;
};
for (let i = 0; i < 20; i++)
    run();
const samples = Array.from({ length: 100 }, run).sort((a, b) => a - b), percentile = p => samples[Math.ceil(samples.length * p) - 1];
console.log(JSON.stringify({ format: "AXMATEDITBENCH1", environment: `${process.platform}-${process.arch}-node-${process.versions.node}`,
    plansPerSample: 4096, warmups: 20, samples: 100, medianMs: percentile(.5), p95Ms: percentile(.95), maximumMs: samples.at(-1), budgetP95Ms: 150,
    passed: percentile(.95) < 150 }, null, 2));
