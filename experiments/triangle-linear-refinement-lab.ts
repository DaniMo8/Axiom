import { intersectIndexedTriangleRay } from "../src/interaction/triangle-picking.ts";
export interface TriangleLinearExperimentResult {
    readonly triangleCount: number;
    readonly iterations: number;
    readonly hitCount: number;
    readonly checksum: number;
    readonly samplesMs: readonly number[];
}
/** M23 research only. */
export function runTriangleLinearExperiment(width: number, height: number, iterations: number): TriangleLinearExperimentResult {
    if (!Number.isInteger(width) || width < 2 || width > 512 || !Number.isInteger(height) || height < 2 || height > 512
        || !Number.isInteger(iterations) || iterations < 1 || iterations > 100)
        throw new RangeError("linear refinement experiment input is invalid");
    const vertices = new Float32Array(width * height * 3), triangleCount = (width - 1) * (height - 1) * 2;
    for (let y = 0; y < height; y += 1)
        for (let x = 0; x < width; x += 1) {
            const offset = (y * width + x) * 3;
            vertices[offset] = x;
            vertices[offset + 1] = y;
        }
    const indices = new Uint32Array(triangleCount * 3);
    let cursor = 0;
    for (let y = 0; y < height - 1; y += 1)
        for (let x = 0; x < width - 1; x += 1) {
            const a = y * width + x, b = a + 1, c = a + width, d = c + 1;
            indices[cursor++] = a;
            indices[cursor++] = b;
            indices[cursor++] = d;
            indices[cursor++] = a;
            indices[cursor++] = d;
            indices[cursor++] = c;
        }
    const origin = new Float32Array([(width - 1) * .5 + .25, (height - 1) * .5 + .37, 10]);
    const direction = new Float32Array([0, 0, -1]), hit = new Float64Array(4), samples: number[] = [];
    let hitCount = 0, checksum = 0;
    for (let iteration = 0; iteration < iterations; iteration += 1) {
        const started = performance.now();
        let localHits = 0;
        for (let triangle = 0; triangle < triangleCount; triangle += 1)
            if (intersectIndexedTriangleRay(origin, direction, vertices, indices, triangle, 3, 0, 1e-8, 0, hit)) {
                localHits += 1;
                checksum += triangle + hit[0]!;
            }
        samples.push(performance.now() - started);
        hitCount = localHits;
    }
    return Object.freeze({ triangleCount, iterations, hitCount, checksum, samplesMs: Object.freeze(samples) });
}
