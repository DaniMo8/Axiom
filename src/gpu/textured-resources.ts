import { type IndexedMesh } from "./webgl-resources.ts";
export interface SceneIndexedMesh extends IndexedMesh {
    readonly indexType: number;
}
/** AX-GPU-012 */
export function createSceneIndexedMesh(gl: WebGL2RenderingContext, vertices: Float32Array, indices: Uint16Array | Uint32Array): SceneIndexedMesh {
    if (vertices.length === 0 || vertices.length % 8 !== 0 || indices.length === 0 || indices.length % 3 !== 0)
        throw new RangeError("invalid scene triangle mesh lengths");
    const vertexCount = vertices.length / 8;
    for (let i = 0; i < vertices.length; i += 1)
        if (!Number.isFinite(vertices[i]))
            throw new RangeError("scene vertices must be finite");
    for (let i = 0; i < indices.length; i += 1)
        if (indices[i]! >= vertexCount)
            throw new RangeError("scene index is out of range");
    let vertexArray: WebGLVertexArrayObject | null = null, vertexBuffer: WebGLBuffer | null = null, indexBuffer: WebGLBuffer | null = null;
    try {
        vertexArray = gl.createVertexArray();
        vertexBuffer = gl.createBuffer();
        indexBuffer = gl.createBuffer();
        if (vertexArray === null || vertexBuffer === null || indexBuffer === null)
            throw new Error("WebGL scene mesh allocation failed");
        gl.bindVertexArray(vertexArray);
        gl.bindBuffer(gl.ARRAY_BUFFER, vertexBuffer);
        gl.bufferData(gl.ARRAY_BUFFER, vertices, gl.STATIC_DRAW);
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indexBuffer);
        gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.STATIC_DRAW);
        gl.enableVertexAttribArray(0);
        gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 32, 0);
        gl.enableVertexAttribArray(1);
        gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 32, 12);
        gl.enableVertexAttribArray(2);
        gl.vertexAttribPointer(2, 2, gl.FLOAT, false, 32, 24);
        gl.bindVertexArray(null);
        gl.bindBuffer(gl.ARRAY_BUFFER, null);
        return { vertexArray, vertexBuffer, indexBuffer, indexCount: indices.length,
            estimatedBytes: vertices.byteLength + indices.byteLength, indexType: indices instanceof Uint32Array ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT };
    }
    catch (error) {
        if (indexBuffer !== null)
            gl.deleteBuffer(indexBuffer);
        if (vertexBuffer !== null)
            gl.deleteBuffer(vertexBuffer);
        if (vertexArray !== null)
            gl.deleteVertexArray(vertexArray);
        throw error;
    }
}
/** AX-GPU-022 */
export function createSkinnedSceneIndexedMesh(gl:
WebGL2RenderingContext, vertices: Float32Array, indices: Uint16Array | Uint32Array, joints: Uint16Array, weights: Float32Array): SceneIndexedMesh {
    if (vertices.length === 0 || vertices
        .length % 8 !== 0 || indices.length === 0 || indices.length % 3 !== 0 || joints.length !== vertices.length / 2 || weights.length !== joints.length)
        throw new RangeError("invalid skinned mesh lengths");
    const vertexCount = vertices.length / 8;
    for (const value of vertices)
        if (!Number.isFinite(value))
            throw new RangeError("skinned vertex is invalid");
    for (const value of indices)
        if (value >= vertexCount)
            throw new RangeError("skinned index is invalid");
    for (let v = 0; v < vertexCount; v += 1) {
        let sum = 0;
        for (let c = 0; c < 4; c += 1) {
            const o = v * 4 + c;
            if (joints[o]! > 95 || !Number.isFinite(weights[o]) || weights[o]! < 0)
                throw new RangeError("skinned influence is invalid");
            sum += weights[o]!;
        }
        if (Math.abs(sum - 1) > 1e-5)
            throw new RangeError("skinned weights are not normalized");
    }
    let vertexArray: WebGLVertexArrayObject | null = null, vertexBuffer:
    WebGLBuffer | null = null, indexBuffer: WebGLBuffer | null = null, jointBuffer: WebGLBuffer | null = null, weightBuffer: WebGLBuffer | null = null;
    try {
        vertexArray = gl.createVertexArray();
        vertexBuffer = gl.createBuffer();
        indexBuffer = gl.createBuffer();
        jointBuffer = gl.createBuffer();
        weightBuffer = gl.createBuffer();
        if (vertexArray === null || vertexBuffer === null || indexBuffer === null || jointBuffer === null || weightBuffer === null)
            throw new Error("WebGL skinned mesh allocation failed");
        gl.bindVertexArray(vertexArray);
        gl.bindBuffer(gl.ARRAY_BUFFER, vertexBuffer);
        gl.bufferData(gl.ARRAY_BUFFER, vertices, gl.STATIC_DRAW);
        gl.enableVertexAttribArray(0);
        gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 32, 0);
        gl.enableVertexAttribArray(1);
        gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 32, 12);
        gl.enableVertexAttribArray(2);
        gl.vertexAttribPointer(2, 2, gl.FLOAT, false, 32, 24);
        gl.bindBuffer(gl.ARRAY_BUFFER, jointBuffer);
        gl.bufferData(gl.ARRAY_BUFFER, joints, gl.STATIC_DRAW);
        gl.enableVertexAttribArray(3);
        gl.vertexAttribPointer(3, 4, gl.UNSIGNED_SHORT, false, 8, 0);
        gl.bindBuffer(gl.ARRAY_BUFFER, weightBuffer);
        gl.bufferData(gl.ARRAY_BUFFER, weights, gl.STATIC_DRAW);
        gl.enableVertexAttribArray(4);
        gl.vertexAttribPointer(4, 4, gl.FLOAT, false, 16, 0);
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indexBuffer);
        gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.STATIC_DRAW);
        gl.bindVertexArray(null);
        gl.bindBuffer(gl.ARRAY_BUFFER, null);
        return {
            vertexArray, vertexBuffer, indexBuffer, jointBuffer, weightBuffer, indexCount: indices.length, estimatedBytes: vertices.byteLength + indices
                .byteLength + joints.byteLength + weights.byteLength, indexType: indices instanceof Uint32Array ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT
        };
    }
    catch (error) {
        if (weightBuffer !== null)
            gl.deleteBuffer(weightBuffer);
        if (jointBuffer !== null)
            gl.deleteBuffer(jointBuffer);
        if (indexBuffer !== null)
            gl.deleteBuffer(indexBuffer);
        if (vertexBuffer !== null)
            gl.deleteBuffer(vertexBuffer);
        if (vertexArray !== null)
            gl.deleteVertexArray(vertexArray);
        throw error;
    }
}
