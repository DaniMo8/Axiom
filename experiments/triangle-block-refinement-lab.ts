export interface TriangleBlockExperimentResult {
    readonly triangleCount: number;
    readonly blockCount: number;
    readonly coherentVisited: number;
    readonly shuffledVisited: number;
    readonly byteLength: number;
    readonly adopted: boolean;
}
function rayBox(originX:
number, originY: number, originZ: number, directionX: number, directionY: number, directionZ: number, bounds: Float32Array, offset: number): boolean {
    let near = 0, far = Infinity;
    for (let axis = 0; axis < 3; axis += 1) {
        const origin = axis === 0 ? originX : axis === 1 ? originY : originZ;
        const direction = axis === 0 ? directionX : axis === 1 ? directionY : directionZ;
        const minimum = bounds[offset + axis]!, maximum = bounds[offset + axis + 3]!;
        if (Math.abs(direction) < 1e-12) {
            if (origin < minimum || origin > maximum)
                return false;
            continue;
        }
        let first = (minimum - origin) / direction, second = (maximum - origin) / direction;
        if (first > second) {
            const swap = first;
            first = second;
            second = swap;
        }
        near = Math.max(near, first);
        far = Math.min(far, second);
        if (near > far)
            return false;
    }
    return true;
}
/** M23 research only. */
export function runTriangleBlockExperiment(width: number, height: number, blockSize: number): TriangleBlockExperimentResult {
    if (!Number.isInteger(width) || width < 2 || width > 512 || !Number.isInteger(height) || height < 2 || height > 512
        || !Number.isInteger(blockSize) || blockSize < 4 || blockSize > 256)
        throw new RangeError("triangle block experiment input is invalid");
    const triangleCount = (width - 1) * (height - 1) * 2, triangles = new Uint32Array(triangleCount * 3);
    let cursor = 0;
    for (let y = 0; y < height - 1; y += 1)
        for (let x = 0; x < width - 1; x += 1) {
            const a = y * width + x, b = a + 1, c = a + width, d = c + 1;
            triangles[cursor++] = a;
            triangles[cursor++] = b;
            triangles[cursor++] = d;
            triangles[cursor++] = a;
            triangles[cursor++] = d;
            triangles[cursor++] = c;
        }
    const shuffled = new Uint32Array(triangles.length), permutation = new Uint32Array(triangleCount);
    for (let triangle = 0; triangle < triangleCount; triangle += 1)
        permutation[triangle] = triangle;
    let random = 0x9e3779b9;
    for (let index = triangleCount - 1; index > 0; index -= 1) {
        random = Math.imul(random ^ random >>> 16, 0x21f0aaad) >>> 0;
        const other = random % (index + 1), swap = permutation[index]!;
        permutation[index] = permutation[other]!;
        permutation[other] = swap;
    }
    for (let triangle = 0; triangle < triangleCount; triangle += 1)
        shuffled.set(triangles.subarray(permutation[triangle]! * 3, permutation[triangle]! * 3 + 3), triangle * 3);
    const visit = (indices: Uint32Array): {
        visited: number;
        bytes: number;
    } => {
        const blockCount = Math.ceil(triangleCount / blockSize), bounds = new Float32Array(blockCount * 6);
        for (let block = 0; block < blockCount; block += 1) {
            const offset = block * 6;
            bounds[offset] = Infinity;
            bounds[offset + 1] = Infinity;
            bounds[offset + 2] = Infinity;
            bounds[offset + 3] = -Infinity;
            bounds[offset + 4] = -Infinity;
            bounds[offset + 5] = -Infinity;
            const end = Math.min(triangleCount, (block + 1) * blockSize);
            for (let triangle = block * blockSize; triangle < end; triangle += 1)
                for (let corner = 0; corner < 3; corner += 1) {
                    const vertex = indices[triangle * 3 + corner]!, x = vertex % width, y = Math.floor(vertex / width);
                    bounds[offset] = Math.min(bounds[offset]!, x);
                    bounds[offset + 1] = Math.min(bounds[offset + 1]!, y);
                    bounds[offset + 2] = 0;
                    bounds[offset + 3] = Math.max(bounds[offset + 3]!, x);
                    bounds[offset + 4] = Math.max(bounds[offset + 4]!, y);
                    bounds[offset + 5] = 0;
                }
        }
        let visited = 0;
        const rayX = (width - 1) * .5 + .25, rayY = (height - 1) * .5 + .25;
        for (let block = 0; block < blockCount; block += 1)
            if (rayBox(rayX, rayY, 10, 0, 0, -1, bounds, block * 6))
                visited += Math.min(blockSize, triangleCount - block * blockSize);
        return { visited, bytes: bounds.byteLength };
    };
    const coherent = visit(triangles), adverse = visit(shuffled), blockCount = Math.ceil(triangleCount / blockSize);
    return Object.freeze({ triangleCount, blockCount, coherentVisited: coherent.visited, shuffledVisited: adverse.visited,
        byteLength: coherent.bytes, adopted: coherent.visited <= triangleCount * .6 && adverse.visited <= triangleCount * .6
            && coherent.bytes <= triangleCount * .75 });
}
