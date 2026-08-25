import { canonicalizeProjectValue } from "../src/project/project-canonical.ts";
declare const process: {
    readonly argv: readonly string[];
};
function percentile(sorted: readonly number[], fraction: number): number {
    return sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * fraction))]!;
}
function runProjectCanonicalBenchmark(): void {
    const results = [];
    for (const count of [1000, 10000, 100000]) {
        const objects = Array.from({ length: count }, (_, index) => ({ id: `entity-${index.toString().padStart(6, "0")}`,
            parent: index === 0 ? null : index - 1, position: [index % 100, index % 17, -(index % 31)], enabled: index % 7 !== 0 }));
        const limits = { maximumDepth: 128, maximumNodes: 4000000, maximumStringCodeUnits: 1048576, maximumOutputBytes: 67108864 };
        const samples: number[] = [];
        let reference = "";
        for (let sample = 0; sample < 7; sample += 1) {
            const start = performance.now(), output = canonicalizeProjectValue({ objects }, limits);
            samples.push(performance.now() - start);
            if (sample === 0)
                reference = output;
            else if (output !== reference)
                throw new Error("canonical benchmark output changed");
        }
        samples.sort((a, b) => a - b);
        results.push({ objects: count, bytes: new TextEncoder().encode(reference).byteLength, p50Milliseconds: percentile(samples, .5),
            p95Milliseconds: percentile(samples, .95), p99Milliseconds: percentile(samples, .99) });
    }
    console.log(JSON.stringify({ experiment: "M20 canonical project scaling", samplesPerSize: 7, results }, null, 2));
}
if (process.argv[1]?.endsWith("project-canonical-benchmark.ts"))
    runProjectCanonicalBenchmark();
