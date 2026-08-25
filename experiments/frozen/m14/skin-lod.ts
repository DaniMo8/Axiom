import type { ScenePrimitive } from "../../../src/assets/glb-scene.ts";
import type { EdgeCollapsePrimitiveLod } from "../../../src/geometry/primitive-lod.ts";
/** AX-INT-GEO-008 */
function endpointCollapsePreservesTriangles(vertices:
Float32Array, indices: Uint16Array | Uint32Array, incidentTriangles: readonly number[], retained: number, removed: number): boolean {
    for (const triangle of incidentTriangles) {
        const offset = triangle * 3, ia = indices[offset]!, ib = indices[offset + 1]!, ic = indices[offset + 2]!;
        if (ia === retained || ib === retained || ic === retained)
            continue;
        const oa = ia * 8, ob = ib * 8, oc = ic * 8, oldAbX = vertices[ob]! - vertices[oa]!,
        oldAbY = vertices[ob + 1]! - vertices[oa + 1]!, oldAbZ = vertices[ob + 2]! - vertices[oa + 2]!, oldAcX = vertices[oc]! - vertices[oa]!,
        oldAcY = vertices[oc + 1]! - vertices[oa + 1]!, oldAcZ = vertices[oc + 2]! - vertices[oa + 2]!, oldNx = oldAbY * oldAcZ - oldAbZ * oldAcY,
        oldNy = oldAbZ * oldAcX - oldAbX * oldAcZ, oldNz = oldAbX * oldAcY - oldAbY * oldAcX, ra = ia === removed ? retained : ia, rb = ib
            === removed ?
            retained :
            ib, rc = ic === removed ? retained : ic, na = ra * 8, nb = rb * 8, nc = rc * 8, newAbX = vertices[nb]! - vertices[na]!,
            newAbY = vertices[nb + 1]! - vertices[na + 1]!, newAbZ = vertices[nb + 2]! - vertices[na + 2]!, newAcX = vertices[nc]! - vertices[na]!,
            newAcY = vertices[nc + 1]! - vertices[na + 1]!, newAcZ = vertices[nc + 2]! - vertices[na + 2]!, newNx = newAbY * newAcZ - newAbZ * newAcY,
            newNy = newAbZ * newAcX - newAbX * newAcZ, newNz = newAbX * newAcY - newAbY * newAcX, oldLength = Math.hypot(oldNx, oldNy, oldNz);
        if (oldLength > 1e-12 && (Math.hypot(newNx, newNy, newNz) <= 1e-12 || oldNx * newNx + oldNy * newNy + oldNz * newNz <= 0))
            return false;
    }
    return true;
}
/** AX-GEO-003 */
export function createSkinAwarePrimitiveLod(source: ScenePrimitive, targetTriangleRatio: number, maximumPasses: number,
minimumNormalDot: number, maximumUvDistance: number, maximumRelativeEdgeLength: number, maximumInfluenceDistance: number): EdgeCollapsePrimitiveLod {
    const skin = source.skinAttributes, sourceVertexCount = source.vertices.length / 8, sourceTriangleCount = source.indices.length / 3;
    if (skin === undefined || sourceVertexCount
        < 3 || source.vertices.length % 8 !== 0 || skin.joints.length !== sourceVertexCount * 4 || skin.weights.length !== sourceVertexCount * 4 || !Number
        .isFinite(targetTriangleRatio) || targetTriangleRatio < .1 || targetTriangleRatio > .95 || !Number.isInteger(maximumPasses) || maximumPasses < 1
        || maximumPasses > 8 || !Number.isFinite(minimumNormalDot) || minimumNormalDot < 0 || minimumNormalDot > 1 || !Number.isFinite(maximumUvDistance)
        || maximumUvDistance < 0 || maximumUvDistance > 4 || !Number.isFinite(maximumRelativeEdgeLength) || maximumRelativeEdgeLength <= 0
        || maximumRelativeEdgeLength > .25 || !Number.isFinite(maximumInfluenceDistance) || maximumInfluenceDistance < 0 || maximumInfluenceDistance > 2)
        throw new RangeError("skin-aware LOD input is invalid");
    let vertices = source.vertices
        .slice(),
        indices: Uint16Array | Uint32Array = source.indices.slice(), joints = skin.joints.slice(), weights = skin.weights.slice(), sourceVertices
        = new Uint32Array(sourceVertexCount), duplicateLocked = new Uint8Array(sourceVertexCount), boundary = new Uint8Array(sourceVertexCount);
    for (let vertex = 0; vertex < sourceVertexCount; vertex += 1)
        sourceVertices[vertex] = vertex;
    for (let vertex = 0; vertex < sourceVertexCount; vertex += 1) {
        let sum = 0;
        for (let slot = 0; slot < 4; slot += 1) {
            const weight = weights[vertex * 4 + slot]!;
            if (!Number.isFinite(weight) || weight < 0 || joints[vertex * 4 + slot] === undefined)
                throw new RangeError("skin-aware LOD influences are invalid");
            sum += weight;
        }
        if (Math.abs(sum - 1) > 2e-5)
            throw new RangeError("skin-aware LOD weights must be normalized");
    }
    const positionOwners = new Map<string, number>(), edgeCounts = new Map<string, number>(), boundaryEdges = new Set<string>();
    for (let vertex = 0; vertex < sourceVertexCount; vertex += 1) {
        const offset = vertex * 8, key = `${vertices[offset]},${vertices[offset + 1]},${vertices[offset + 2]}`, owner = positionOwners.get(key);
        if (owner === undefined)
            positionOwners.set(key, vertex);
        else {
            duplicateLocked[owner] = 1;
            duplicateLocked[vertex] = 1;
        }
    }
    for (let offset = 0; offset < indices.length; offset += 3)
        for (const pair of [[indices[offset]!, indices[offset + 1]!], [indices[offset + 1]!, indices[offset + 2]!], [indices[offset + 2]!, indices[offset]!]]) {
            const low = Math.min(pair[0]!, pair[1]!), high = Math.max(pair[0]!, pair[1]!), key = `${low}:${high}`;
            edgeCounts.set(key, (edgeCounts.get(key) ?? 0) + 1);
        }
    for (const [key, count] of edgeCounts)
        if (count === 1) {
            const separator = key.indexOf(":"), a = Number(key.slice(0, separator)), b = Number(key.slice(separator + 1));
            boundary[a] = 1;
            boundary[b] = 1;
            boundaryEdges.add(key);
        }
    let minX = Infinity, minY = Infinity, minZ = Infinity, maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;
    for (let vertex = 0; vertex < sourceVertexCount; vertex += 1) {
        const offset = vertex * 8;
        minX = Math.min(minX, vertices[offset]!);
        minY = Math.min(minY, vertices[offset + 1]!);
        minZ = Math.min(minZ, vertices[offset + 2]!);
        maxX = Math.max(maxX, vertices[offset]!);
        maxY = Math.max(maxY, vertices[offset + 1]!);
        maxZ = Math.max(maxZ, vertices[offset + 2]!);
    }
    const maximumEdgeSquared = Math.pow(Math.hypot(maxX - minX, maxY - minY, maxZ - minZ) * maximumRelativeEdgeLength,
    2), maximumUvSquared = maximumUvDistance * maximumUvDistance, targetTriangles = Math.ceil(sourceTriangleCount * targetTriangleRatio);
    let passCount = 0, removedDegenerateCount = 0, maximumCollapseDistance = 0;
    for (let pass = 0; pass < maximumPasses && indices.length / 3 > targetTriangles; pass += 1) {
        const count = vertices.length / 8, selected = new Uint8Array(count), collapse = new Uint32Array(count), previousVertices = vertices.slice();
        for (let vertex = 0; vertex < count; vertex += 1)
            collapse[vertex] = vertex;
        const incident: number[][] = Array.from({ length: count }, () => []);
        for (let offset = 0; offset < indices.length; offset += 3) {
            const triangle = offset / 3;
            incident[indices[offset]!]!.push(triangle);
            incident[indices[offset + 1]!]!.push(triangle);
            incident[indices[offset + 2]!]!.push(triangle);
        }
        for (let triangle = 0; triangle < indices.length; triangle += 3) {
            const edgeA = [indices[triangle]!,
                indices[triangle + 1]!, indices[triangle + 2]!], edgeB = [indices[triangle + 1]!, indices[triangle + 2]!, indices[triangle]!];
            let bestA = -1, bestB = -1, best = Infinity;
            for (let edge = 0; edge < 3; edge += 1) {
                const a = edgeA[edge]!, b = edgeB[edge]!;
                const edgeKey = `${Math.min(a, b)}:${Math.max(a, b)}`;
                if (duplicateLocked[a] !== 0 || duplicateLocked[b]
                    !== 0 || boundary[a] !== boundary[b] || (boundary[a] !== 0 && !boundaryEdges.has(edgeKey)) || selected[a] !== 0 || selected[b] !== 0)
                    continue;
                const ao = a * 8, bo = b * 8, dx = vertices[ao]! - vertices[bo]!,
                dy = vertices[ao + 1]! - vertices[bo + 1]!, dz = vertices[ao + 2]! - vertices[bo + 2]!, distance = dx * dx + dy * dy + dz * dz;
                if (distance > maximumEdgeSquared || distance >= best)
                    continue;
                const normalDot = vertices[ao + 3]! * vertices[bo + 3]! + vertices[ao + 4]! * vertices[bo
                    + 4]! + vertices[ao + 5]! * vertices[bo + 5]!, du = vertices[ao + 6]! - vertices[bo + 6]!, dv = vertices[ao + 7]! - vertices[bo + 7]!;
                if (normalDot < minimumNormalDot || du * du + dv * dv > maximumUvSquared)
                    continue;
                let influenceDistance = 0;
                for (let slot = 0; slot < 4; slot += 1) {
                    const left = weights[a * 4 + slot]!;
                    if (left === 0)
                        continue;
                    const joint = joints[a * 4 + slot]!;
                    let other = 0;
                    for (let candidate = 0; candidate < 4; candidate += 1)
                        if (joints[b * 4 + candidate] === joint)
                            other += weights[b * 4 + candidate]!;
                    influenceDistance += Math.abs(left - other);
                }
                for (let slot = 0; slot < 4; slot += 1) {
                    const right = weights[b * 4 + slot]!;
                    if (right === 0)
                        continue;
                    const joint = joints[b * 4 + slot]!;
                    let present = false;
                    for (let candidate = 0; candidate < 4; candidate += 1)
                        if (weights[a * 4 + candidate]! > 0 && joints[a * 4 + candidate] === joint)
                            present = true;
                    if (!present)
                        influenceDistance += right;
                }
                if (influenceDistance > maximumInfluenceDistance)
                    continue;
                bestA = a;
                bestB = b;
                best = distance;
            }
            if (bestA >= 0) {
                if (!endpointCollapsePreservesTriangles(vertices, indices, incident[bestB]!, bestA, bestB))
                    continue;
                selected[bestA] = 1;
                selected[bestB] = 1;
                for (const owner of [bestA, bestB])
                    for (const adjacent of incident[owner]!)
                        for (let corner = 0; corner < 3; corner += 1)
                            selected[indices[adjacent * 3 + corner]!] = 1;
                collapse[bestB] = bestA;
                maximumCollapseDistance = Math.max(maximumCollapseDistance, Math.sqrt(best));
            }
        }
        let collapsed = 0;
        for (let vertex = 0; vertex < count; vertex += 1) {
            const target = collapse[vertex]!;
            if (target === vertex)
                continue;
            collapsed += 1;
            const a = target * 8, b = vertex * 8;
            for (let component = 3; component < 8; component += 1)
                vertices[a + component] = (vertices[a + component]! + vertices[b + component]!) * .5;
            const normalLength = Math.hypot(vertices[a + 3]!, vertices[a + 4]!, vertices[a + 5]!);
            if (normalLength <= 1e-12)
                throw new RangeError("collapsed normal is degenerate");
            vertices[a + 3] = vertices[a + 3]! / normalLength;
            vertices[a + 4] = vertices[a + 4]! / normalLength;
            vertices[a + 5] = vertices[a + 5]! / normalLength;
            const mergedJoints: number[] = [], mergedWeights: number[] = [];
            for (const owner of [target, vertex])
                for (let slot = 0; slot < 4; slot += 1) {
                    const joint = joints[owner * 4 + slot]!, weight = weights[owner * 4 + slot]! * .5, index = mergedJoints.indexOf(joint);
                    if (index < 0) {
                        mergedJoints.push(joint);
                        mergedWeights.push(weight);
                    }
                    else
                        mergedWeights[index] = mergedWeights[index]! + weight;
                }
            for (let slot = 0; slot < 4; slot += 1) {
                let best = -1;
                for (let index = 0; index < mergedWeights.length; index += 1)
                    if (mergedWeights[index]! > 0 && (best < 0 || mergedWeights[index]!
                        > mergedWeights[best]! || (mergedWeights[index] === mergedWeights[best] && mergedJoints[index]! < mergedJoints[best]!)))
                        best = index;
                if (best < 0) {
                    joints[target * 4 + slot] = 0;
                    weights[target * 4 + slot] = 0;
                }
                else {
                    joints[target * 4 + slot] = mergedJoints[best]!;
                    weights[target * 4 + slot] = mergedWeights[best]!;
                    mergedWeights[best] = 0;
                }
            }
            const sum = weights[target * 4]! + weights[target * 4 + 1]! + weights[target * 4 + 2]! + weights[target * 4 + 3]!;
            for (let slot = 0; slot < 4; slot += 1)
                weights[target * 4 + slot] = weights[target * 4 + slot]! / sum;
        }
        if (collapsed === 0)
            break;
        const remapped = new Uint32Array(indices.length);
        let usedCount = 0, removed = 0;
        for (let triangle = 0; triangle < indices.length; triangle += 3) {
            const sourceA = indices[triangle]!,
            sourceB = indices[triangle + 1]!, sourceC = indices[triangle + 2]!, a = collapse[sourceA]!, b = collapse[sourceB]!, c = collapse[sourceC]!;
            if (a === b || b === c || a === c) {
                removed += 1;
                continue;
            }
            const oldA = sourceA * 8, oldB = sourceB * 8, oldC = sourceC * 8, newA = a * 8, newB = b * 8, newC = c * 8;
            const oldAbX = previousVertices[oldB]! - previousVertices[oldA]!, oldAbY = previousVertices[oldB + 1]! - previousVertices[oldA
                + 1]!,
                oldAbZ = previousVertices[oldB + 2]! - previousVertices[oldA + 2]!, oldAcX = previousVertices[oldC]! - previousVertices[oldA]!,
                oldAcY = previousVertices[oldC + 1]! - previousVertices[oldA + 1]!, oldAcZ = previousVertices[oldC + 2]! - previousVertices[oldA + 2]!;
            const newAbX = vertices[newB]! - vertices[newA]!,
            newAbY = vertices[newB + 1]! - vertices[newA + 1]!, newAbZ = vertices[newB + 2]! - vertices[newA + 2]!, newAcX
            = vertices[newC]! - vertices[newA]!, newAcY = vertices[newC + 1]! - vertices[newA + 1]!, newAcZ = vertices[newC + 2]! - vertices[newA + 2]!;
            const oldNx
            = oldAbY * oldAcZ - oldAbZ * oldAcY, oldNy = oldAbZ * oldAcX - oldAbX * oldAcZ, oldNz = oldAbX * oldAcY - oldAbY * oldAcX,
            newNx = newAbY * newAcZ - newAbZ * newAcY, newNy = newAbZ * newAcX - newAbX * newAcZ, newNz = newAbX * newAcY - newAbY * newAcX;
            const oldNormalLength = Math.hypot(oldNx, oldNy, oldNz);
            if (oldNormalLength > 1e-12 && (Math.hypot(newNx, newNy, newNz) <= 1e-12 || oldNx * newNx + oldNy * newNy + oldNz * newNz <= 0))
                throw new RangeError("skin-aware collapse folds a triangle");
            remapped[usedCount++] = a;
            remapped[usedCount++] = b;
            remapped[usedCount++] = c;
        }
        if (removed === 0)
            break;
        removedDegenerateCount += removed;
        const used = new Uint8Array(count);
        for (let index = 0; index < usedCount; index += 1)
            used[remapped[index]!] = 1;
        const map = new Uint32Array(count);
        let compactCount = 0;
        for (let vertex = 0; vertex < count; vertex += 1)
            if (used[vertex] !== 0)
                map[vertex] = compactCount++;
        const nextVertices = new Float32Array(compactCount * 8),
        nextJoints = new Uint16Array(compactCount * 4), nextWeights = new Float32Array(compactCount * 4), nextSourceVertices
        = new Uint32Array(compactCount), nextDuplicateLocked = new Uint8Array(compactCount), nextBoundary = new Uint8Array(compactCount);
        for (let vertex = 0; vertex < count; vertex += 1)
            if (used[vertex] !== 0) {
                const destination = map[vertex]!;
                nextVertices.set(vertices.subarray(vertex * 8, vertex * 8 + 8), destination * 8);
                nextJoints.set(joints.subarray(vertex * 4, vertex * 4 + 4), destination * 4);
                nextWeights.set(weights.subarray(vertex * 4, vertex * 4 + 4), destination * 4);
                nextSourceVertices[destination] = sourceVertices[vertex]!;
                nextDuplicateLocked[destination] = duplicateLocked[vertex]!;
                nextBoundary[destination] = boundary[vertex]!;
            }
        const nextIndices = compactCount <= 65536 ? new Uint16Array(usedCount) : new Uint32Array(usedCount);
        for (let index = 0; index < usedCount; index += 1)
            nextIndices[index] = map[remapped[index]!]!;
        vertices = nextVertices;
        joints = nextJoints;
        weights = nextWeights;
        sourceVertices = nextSourceVertices;
        duplicateLocked = nextDuplicateLocked;
        boundary = nextBoundary;
        indices = nextIndices;
        boundaryEdges.clear();
        const nextEdgeCounts = new Map<string, number>();
        for (let offset = 0; offset < indices.length; offset += 3)
            for (const pair of [[indices[offset]!,
                    indices[offset + 1]!], [indices[offset + 1]!, indices[offset + 2]!], [indices[offset + 2]!, indices[offset]!]]) {
                const key = `${Math.min(pair[0]!, pair[1]!)}:${Math.max(pair[0]!, pair[1]!)}`;
                nextEdgeCounts.set(key, (nextEdgeCounts.get(key) ?? 0) + 1);
            }
        boundary.fill(0);
        for (const [key, edgeCount] of nextEdgeCounts)
            if (edgeCount === 1) {
                boundaryEdges.add(key);
                const separator = key.indexOf(":"), a = Number(key.slice(0, separator)), b = Number(key.slice(separator + 1));
                boundary[a] = 1;
                boundary[b] = 1;
            }
        passCount += 1;
    }
    const count = vertices.length / 8;
    let cx = 0, cy = 0, cz = 0;
    for (let vertex = 0; vertex < count; vertex += 1) {
        cx += vertices[vertex * 8]!;
        cy += vertices[vertex * 8 + 1]!;
        cz += vertices[vertex * 8 + 2]!;
    }
    cx /= count;
    cy /= count;
    cz /= count;
    let radiusSquared = 0;
    for (let vertex = 0; vertex < count; vertex += 1) {
        const dx = vertices[vertex * 8]! - cx, dy = vertices[vertex * 8 + 1]! - cy, dz = vertices[vertex * 8 + 2]! - cz;
        radiusSquared = Math.max(radiusSquared, dx * dx + dy * dy + dz * dz);
    }
    return { vertices, indices, skinAttributes: { joints, weights }, sourceVertices,
        material: source.material, boundingCenter: new Float32Array([cx, cy, cz]), boundingRadius: Math.sqrt(radiusSquared), sourceVertexCount,
        sourceTriangleCount, removedDegenerateCount, maximumPositionError: maximumCollapseDistance * passCount, passCount, maximumCollapseDistance };
}
/** AX-GEO-004 */
export function measureSkinnedLodError(source:
ScenePrimitive, candidate: EdgeCollapsePrimitiveLod, jointMatrices: Float32Array, out: Float32Array): Float32Array {
    const sourceSkin = source.skinAttributes, candidateSkin
    = candidate.skinAttributes, map = candidate.sourceVertices, jointCount = jointMatrices.length / 16, candidateCount = candidate.vertices.length / 8;
    if (sourceSkin === undefined || candidateSkin === undefined || map === undefined || map.length !== candidateCount || candidateSkin
        .joints.length !== candidateCount * 4 || candidateSkin.weights.length !== candidateCount * 4 || !(jointMatrices instanceof Float32Array)
        || jointCount < 1 || jointCount > 32 || jointMatrices.length % 16 !== 0 || !(out instanceof Float32Array) || out.length < 2)
        throw new RangeError("skinned LOD measurement input is invalid");
    for (const value of jointMatrices)
        if (!Number.isFinite(value))
            throw new RangeError("joint matrix must be finite");
    for (const joint of sourceSkin.joints)
        if (joint >= jointCount)
            throw new RangeError("source joint is out of range");
    for (const joint of candidateSkin.joints)
        if (joint >= jointCount)
            throw new RangeError("candidate joint is out of range");
    let maximumPositionError = 0, maximumNormalError = 0;
    for (let vertex = 0; vertex < candidateCount; vertex += 1) {
        const sourceVertex = map[vertex]!;
        if (sourceVertex >= source.vertices.length / 8)
            throw new RangeError("LOD source mapping is invalid");
        let sourceX = 0, sourceY = 0, sourceZ = 0,
        sourceNx = 0, sourceNy = 0, sourceNz = 0, candidateX = 0, candidateY = 0, candidateZ = 0, candidateNx = 0, candidateNy = 0, candidateNz = 0;
        for (let slot = 0; slot < 4; slot += 1) {
            const sj = sourceSkin.joints[sourceVertex * 4 + slot]!, sw
            = sourceSkin.weights[sourceVertex * 4 + slot]!, sm = sj * 16, so = sourceVertex * 8, spx = source.vertices[so]!, spy = source.vertices[so
                + 1]!, spz = source.vertices[so + 2]!, snx = source.vertices[so + 3]!, sny = source.vertices[so + 4]!, snz = source.vertices[so + 5]!;
            sourceX += sw * (jointMatrices[sm]! * spx + jointMatrices[sm + 4]! * spy + jointMatrices[sm + 8]! * spz + jointMatrices[sm + 12]!);
            sourceY += sw * (jointMatrices[sm + 1]! * spx + jointMatrices[sm + 5]! * spy + jointMatrices[sm + 9]! * spz + jointMatrices[sm + 13]!);
            sourceZ += sw * (jointMatrices[sm + 2]! * spx + jointMatrices[sm + 6]! * spy + jointMatrices[sm + 10]! * spz + jointMatrices[sm + 14]!);
            sourceNx += sw * (jointMatrices[sm]! * snx + jointMatrices[sm + 4]! * sny + jointMatrices[sm + 8]! * snz);
            sourceNy += sw * (jointMatrices[sm + 1]! * snx + jointMatrices[sm + 5]! * sny + jointMatrices[sm + 9]! * snz);
            sourceNz += sw * (jointMatrices[sm + 2]! * snx + jointMatrices[sm + 6]! * sny + jointMatrices[sm + 10]! * snz);
            const cj = candidateSkin.joints[vertex * 4 + slot]!, cw = candidateSkin
                .weights[vertex * 4 + slot]!, cm = cj * 16, co = vertex * 8, cpx = candidate.vertices[co]!, cpy = candidate.vertices[co + 1]!, cpz
                = candidate.vertices[co + 2]!, cnx = candidate.vertices[co + 3]!, cny = candidate.vertices[co + 4]!, cnz = candidate.vertices[co + 5]!;
            candidateX += cw * (jointMatrices[cm]! * cpx + jointMatrices[cm + 4]! * cpy + jointMatrices[cm + 8]! * cpz + jointMatrices[cm + 12]!);
            candidateY += cw * (jointMatrices[cm + 1]! * cpx + jointMatrices[cm + 5]! * cpy + jointMatrices[cm + 9]! * cpz + jointMatrices[cm + 13]!);
            candidateZ += cw * (jointMatrices[cm + 2]! * cpx + jointMatrices[cm + 6]! * cpy + jointMatrices[cm + 10]! * cpz + jointMatrices[cm + 14]!);
            candidateNx += cw * (jointMatrices[cm]! * cnx + jointMatrices[cm + 4]! * cny + jointMatrices[cm + 8]! * cnz);
            candidateNy += cw * (jointMatrices[cm + 1]! * cnx + jointMatrices[cm + 5]! * cny + jointMatrices[cm + 9]! * cnz);
            candidateNz += cw * (jointMatrices[cm + 2]! * cnx + jointMatrices[cm + 6]! * cny + jointMatrices[cm + 10]! * cnz);
        }
        maximumPositionError = Math.max(maximumPositionError, Math.hypot(candidateX - sourceX, candidateY - sourceY, candidateZ - sourceZ));
        const sourceLength = Math.hypot(sourceNx, sourceNy, sourceNz), candidateLength = Math.hypot(candidateNx, candidateNy, candidateNz);
        if (sourceLength <= 1e-12 || candidateLength <= 1e-12)
            throw new RangeError("skinned LOD normal is degenerate");
        const dot = Math.max(-1, Math.min(1, (sourceNx * candidateNx + sourceNy * candidateNy + sourceNz * candidateNz) / (sourceLength * candidateLength)));
        maximumNormalError = Math.max(maximumNormalError, Math.acos(dot));
    }
    out[0] = maximumPositionError;
    out[1] = maximumNormalError;
    return out;
}
