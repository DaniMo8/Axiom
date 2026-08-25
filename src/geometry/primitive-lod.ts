import type { ScenePrimitive } from "../assets/glb-scene.ts";
interface LodPrimitiveResult extends ScenePrimitive {
    readonly sourceVertexCount: number;
    readonly sourceTriangleCount: number;
    readonly removedDegenerateCount: number;
    readonly maximumPositionError: number;
}
export interface EdgeCollapsePrimitiveLod extends LodPrimitiveResult {
    readonly passCount: number;
    readonly maximumCollapseDistance: number;
    readonly sourceVertices?: Uint32Array;
}
/** AX-GEO-002 */
export function createEdgeCollapsePrimitiveLod(source: ScenePrimitive, targetTriangleRatio:
number, maximumPasses: number, minimumNormalDot: number, maximumUvDistance: number, maximumRelativeEdgeLength: number): EdgeCollapsePrimitiveLod {
    if (!Number.isFinite(targetTriangleRatio)
        || targetTriangleRatio < .1 || targetTriangleRatio > .95 || !Number.isInteger(maximumPasses) || maximumPasses < 1 || maximumPasses > 8
        || !Number.isFinite(minimumNormalDot) || minimumNormalDot < 0 || minimumNormalDot > 1 || !Number.isFinite(maximumUvDistance) || maximumUvDistance
        < 0 || maximumUvDistance > 4 || !Number.isFinite(maximumRelativeEdgeLength) || maximumRelativeEdgeLength <= 0 || maximumRelativeEdgeLength > .25)
        throw new RangeError("edge-collapse LOD parameters are invalid");
    if (!(source.vertices instanceof Float32Array) || source.vertices.length < 24 || source.vertices.length % 8 !== 0 || (!(source
        .indices instanceof Uint16Array) && !(source.indices instanceof Uint32Array)) || source.indices.length < 3 || source.indices.length % 3 !== 0)
        throw new RangeError("edge-collapse source is invalid");
    const sourceVertexCount = source
        .vertices.length / 8, sourceTriangleCount = source.indices.length / 3, targetTriangles = Math.ceil(sourceTriangleCount * targetTriangleRatio);
    let vertices = source.vertices.slice(), indices: Uint16Array | Uint32Array = source.indices.slice(), minimumX = Infinity, minimumY
    = Infinity, minimumZ = Infinity, maximumX = -Infinity, maximumY = -Infinity, maximumZ = -Infinity, locked = new Uint8Array(sourceVertexCount);
    const positionOwners = new Map<string, number>();
    for (let vertex = 0; vertex < sourceVertexCount; vertex += 1) {
        const o = vertex * 8;
        for (let c = 0; c < 8; c += 1)
            if (!Number.isFinite(vertices[o + c]))
                throw new RangeError("edge-collapse vertices must be finite");
        minimumX = Math.min(minimumX, vertices[o]!);
        minimumY = Math.min(minimumY, vertices[o + 1]!);
        minimumZ = Math.min(minimumZ, vertices[o + 2]!);
        maximumX = Math.max(maximumX, vertices[o]!);
        maximumY = Math.max(maximumY, vertices[o + 1]!);
        maximumZ = Math.max(maximumZ, vertices[o + 2]!);
        const key = `${vertices[o]},${vertices[o + 1]},${vertices[o + 2]}`, owner = positionOwners.get(key);
        if (owner === undefined)
            positionOwners.set(key, vertex);
        else {
            locked[owner] = 1;
            locked[vertex] = 1;
        }
    }
    for (let i = 0; i < indices.length; i += 1)
        if (indices[i]! >= sourceVertexCount)
            throw new RangeError("edge-collapse index is out of range");
    const diagonal = Math.hypot(maximumX - minimumX, maximumY - minimumY, maximumZ - minimumZ), maximumEdge
    = diagonal * maximumRelativeEdgeLength, maximumEdgeSquared = maximumEdge * maximumEdge, maximumUvSquared = maximumUvDistance * maximumUvDistance;
    let passCount = 0, removedDegenerateCount = 0, maximumCollapseDistance = 0;
    for (let pass = 0; pass < maximumPasses && indices.length / 3 > targetTriangles; pass += 1) {
        const vertexCount = vertices.length / 8, selected = new Uint8Array(vertexCount), collapse = new Uint32Array(vertexCount);
        for (let vertex = 0; vertex < vertexCount; vertex += 1)
            collapse[vertex] = vertex;
        let collapseCount = 0;
        for (let triangle = 0; triangle < indices.length; triangle += 3) {
            const a = indices[triangle]!, b = indices[triangle + 1]!, c = indices[triangle + 2]!;
            let bestA = -1, bestB = -1, bestLength = Infinity;
            const e0a = a, e0b = b, e1a = b, e1b = c, e2a = c, e2b = a;
            for (let edge = 0; edge < 3; edge += 1) {
                const va = edge === 0 ? e0a : edge === 1 ? e1a : e2a, vb = edge === 0 ? e0b : edge === 1 ? e1b : e2b;
                if (locked[va] !== 0 || locked[vb] !== 0 || selected[va] !== 0 || selected[vb] !== 0)
                    continue;
                const oa = va * 8, ob = vb * 8, dx = vertices[oa]! - vertices[ob]!,
                dy = vertices[oa + 1]! - vertices[ob + 1]!, dz = vertices[oa + 2]! - vertices[ob + 2]!, lengthSquared = dx * dx + dy * dy + dz * dz;
                if (lengthSquared > maximumEdgeSquared || lengthSquared >= bestLength)
                    continue;
                const normalDot = vertices[oa + 3]! * vertices[ob + 3]! + vertices[oa + 4]! * vertices[ob
                    + 4]! + vertices[oa + 5]! * vertices[ob + 5]!, du = vertices[oa + 6]! - vertices[ob + 6]!, dv = vertices[oa + 7]! - vertices[ob + 7]!;
                if (normalDot < minimumNormalDot || du * du + dv * dv > maximumUvSquared)
                    continue;
                bestA = va;
                bestB = vb;
                bestLength = lengthSquared;
            }
            if (bestA >= 0) {
                selected[bestA] = 1;
                selected[bestB] = 1;
                collapse[bestB] = bestA;
                collapseCount += 1;
                maximumCollapseDistance = Math.max(maximumCollapseDistance, Math.sqrt(bestLength));
            }
        }
        if (collapseCount === 0)
            break;
        for (let vertex = 0; vertex < vertexCount; vertex += 1) {
            const target = collapse[vertex]!;
            if (target === vertex)
                continue;
            const a = target * 8, b = vertex * 8;
            for (let component = 0; component < 8; component += 1)
                vertices[a + component] = (vertices[a + component]! + vertices[b + component]!) * .5;
            let nx = vertices[a + 3]!, ny = vertices[a + 4]!, nz = vertices[a + 5]!, length = Math.hypot(nx, ny, nz);
            if (length <= 1e-12) {
                nx = source.vertices[a + 3] ?? 0;
                ny = source.vertices[a + 4] ?? 0;
                nz = source.vertices[a + 5] ?? 1;
                length = Math.hypot(nx, ny, nz);
            }
            vertices[a + 3] = nx / length;
            vertices[a + 4] = ny / length;
            vertices[a + 5] = nz / length;
        }
        const remapped = new Uint32Array(indices.length);
        let remappedCount = 0, removedThisPass = 0;
        for (let triangle = 0; triangle < indices.length; triangle += 3) {
            const a = collapse[indices[triangle]!]!, b = collapse[indices[triangle + 1]!]!, c = collapse[indices[triangle + 2]!]!;
            if (a === b || b === c || a === c) {
                removedThisPass += 1;
                continue;
            }
            remapped[remappedCount++] = a;
            remapped[remappedCount++] = b;
            remapped[remappedCount++] = c;
        }
        if (removedThisPass === 0)
            break;
        removedDegenerateCount += removedThisPass;
        const used = new Uint8Array(vertexCount);
        for (let i = 0; i < remappedCount; i += 1)
            used[remapped[i]!] = 1;
        const compact = new Uint32Array(vertexCount);
        let compactCount = 0;
        for (let vertex = 0; vertex < vertexCount; vertex += 1)
            if (used[vertex] !== 0)
                compact[vertex] = compactCount++;
        const compactVertices = new Float32Array(compactCount * 8), compactLocked = new Uint8Array(compactCount);
        for (let vertex = 0; vertex < vertexCount; vertex += 1)
            if (used[vertex] !== 0) {
                compactVertices.set(vertices.subarray(vertex * 8, vertex * 8 + 8), compact[vertex]! * 8);
                compactLocked[compact[vertex]!] = locked[vertex]!;
            }
        const compactIndices = compactCount <= 65536 ? new Uint16Array(remappedCount) : new Uint32Array(remappedCount);
        for (let i = 0; i < remappedCount; i += 1)
            compactIndices[i] = compact[remapped[i]!]!;
        vertices = compactVertices;
        indices = compactIndices;
        locked = compactLocked;
        passCount += 1;
    }
    const finalVertexCount = vertices.length / 8;
    let centerX = 0, centerY = 0, centerZ = 0;
    for (let vertex = 0; vertex < finalVertexCount; vertex += 1) {
        const o = vertex * 8;
        centerX += vertices[o]!;
        centerY += vertices[o + 1]!;
        centerZ += vertices[o + 2]!;
    }
    centerX /= finalVertexCount;
    centerY /= finalVertexCount;
    centerZ /= finalVertexCount;
    let radiusSquared = 0;
    for (let vertex = 0; vertex < finalVertexCount; vertex += 1) {
        const o = vertex * 8, dx = vertices[o]! - centerX, dy = vertices[o + 1]! - centerY, dz = vertices[o + 2]! - centerZ;
        radiusSquared = Math.max(radiusSquared, dx * dx + dy * dy + dz * dz);
    }
    return { vertices, indices, material:
    source.material, boundingCenter: new Float32Array([centerX, centerY, centerZ]), boundingRadius: Math.sqrt(radiusSquared), sourceVertexCount,
        sourceTriangleCount, removedDegenerateCount, maximumPositionError: maximumCollapseDistance * passCount, passCount, maximumCollapseDistance };
}
