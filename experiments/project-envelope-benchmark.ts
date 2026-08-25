import { validateProjectEnvelope } from "../src/project/project-envelope.ts";
declare const process: {
    readonly argv: readonly string[];
};
function benchmarkPercentile(sorted: readonly number[], fraction: number): number {
    return sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * fraction))]!;
}
function benchmarkId(index: number): string {
    const timestamp = (1700000000000 + Math.floor(index / 4096)).toString(16).padStart(12, "0");
    const sequence = (index % 4096).toString(16).padStart(3, "0");
    return `${timestamp.slice(0, 8)}-${timestamp.slice(8)}-7${sequence}-8000-${index.toString(16).padStart(12, "0")}`;
}
function runProjectEnvelopeBenchmark(): void {
    const results = [];
    for (const count of [1000, 10000, 100000]) {
        const sections: Array<Array<Record<string, unknown>>> = [[], [], [], [], []];
        for (let index = 0; index < count; index += 1)
            sections[index % sections.length]!.push({ id: benchmarkId(index),
                name: `Entity ${index}`, kind: "entity", payload: { enabled: index % 7 !== 0, position: [index % 101, index % 29, index % 13] } });
        const project = { magic: "AXIOM_PROJECT", schemaVersion: 1, projectId: benchmarkId(100001), revision: 1,
            worlds: sections[0], assets: sections[1], scenes: sections[2], gameplay: sections[3], data: sections[4], extensions: {}, blobs: [] };
        const samples: number[] = [];
        for (let sample = 0; sample < 5; sample += 1) {
            const start = performance.now(), result = validateProjectEnvelope(project);
            samples.push(performance.now() - start);
            if (result.worlds.length + result.assets.length + result.scenes.length + result.gameplay.length + result.data.length !== count)
                throw new Error("envelope benchmark lost entries");
        }
        samples.sort((a, b) => a - b);
        results.push({ entries: count, p50Milliseconds: benchmarkPercentile(samples, .5),
            p95Milliseconds: benchmarkPercentile(samples, .95), p99Milliseconds: benchmarkPercentile(samples, .99) });
    }
    console.log(JSON.stringify({ experiment: "M20 envelope validation scaling", samplesPerSize: 5, results }, null, 2));
}
if (process.argv[1]?.endsWith("project-envelope-benchmark.ts"))
    runProjectEnvelopeBenchmark();
