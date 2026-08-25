import type { SceneIndexedMesh } from "./textured-resources.ts";
export interface RigidInstanceBuffer {
    readonly capacity: number;
    readonly estimatedBytes: number;
    readonly buffer: WebGLBuffer | null;
}
interface RigidInstanceBufferState {
    readonly capacity: number;
    readonly estimatedBytes: number;
    buffer: WebGLBuffer | null;
}
const rigidInstanceBufferStates = new WeakMap<RigidInstanceBuffer, RigidInstanceBufferState>();
function requireRigidInstanceBuffer(owner: RigidInstanceBuffer): RigidInstanceBufferState {
    const state = rigidInstanceBufferStates.get(owner);
    if (state === undefined || state.buffer === null || !Object.isFrozen(owner))
        throw new TypeError("rigid instance buffer is unavailable");
    return state;
}
/** AX-GPU-025 */
export function createRigidInstanceBuffer(gl: WebGL2RenderingContext, capacity: number): RigidInstanceBuffer {
    if (!Number.isInteger(capacity) || capacity < 1 || capacity > 100000)
        throw new RangeError("rigid instance capacity is invalid");
    let buffer: WebGLBuffer | null = null;
    try {
        buffer = gl.createBuffer();
        if (buffer === null)
            throw new Error("rigid instance buffer allocation failed");
        gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
        gl.bufferData(gl.ARRAY_BUFFER, capacity * 64, gl.DYNAMIC_DRAW);
        gl.bindBuffer(gl.ARRAY_BUFFER, null);
    }
    catch (error) {
        gl.bindBuffer(gl.ARRAY_BUFFER, null);
        if (buffer !== null)
            gl.deleteBuffer(buffer);
        throw error;
    }
    const state: RigidInstanceBufferState = { capacity, estimatedBytes: capacity * 64, buffer };
    let facade: RigidInstanceBuffer;
    facade = Object.freeze(Object.defineProperties({}, { capacity: { enumerable: true, get: () => state.buffer === null ? 0 : state.capacity },
        estimatedBytes: { enumerable: true, get: () => state.buffer === null ? 0 : state.estimatedBytes },
        buffer: { enumerable: true, get: () => state.buffer } })) as RigidInstanceBuffer;
    rigidInstanceBufferStates.set(facade, state);
    return facade;
}
/** AX-GPU-026 */
export function uploadRigidInstanceMatrices(gl: WebGL2RenderingContext, owner: RigidInstanceBuffer, matrices: Float32Array, count: number): number {
    const state = requireRigidInstanceBuffer(owner);
    if (!(matrices instanceof Float32Array) || !Number.isInteger(count) || count < 1 || count > state.capacity || matrices.length < count * 16)
        throw new RangeError("rigid instance upload is invalid");
    for (let instance = 0; instance < count; instance += 1) {
        const offset = instance * 16;
        for (let component = 0; component < 16; component += 1)
            if (!Number.isFinite(matrices[offset + component]))
                throw new RangeError("rigid instance matrix is not finite");
        if (Math.abs(matrices[offset + 3]!) > 1e-6 || Math.abs(matrices[offset + 7]!) > 1e-6
            || Math.abs(matrices[offset + 11]!) > 1e-6 || Math.abs(matrices[offset + 15]! - 1) > 1e-6)
            throw new RangeError("rigid instance matrix is not affine");
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, state.buffer);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, matrices, 0, count * 16);
    gl.bindBuffer(gl.ARRAY_BUFFER, null);
    return count * 64;
}
/** AX-GPU-027 */
export function attachRigidInstanceAttributes(gl: WebGL2RenderingContext, owner: RigidInstanceBuffer, mesh: SceneIndexedMesh): void {
    const state = requireRigidInstanceBuffer(owner);
    if (mesh.vertexArray === null)
        throw new TypeError("rigid instance mesh is unavailable");
    gl.bindVertexArray(mesh.vertexArray);
    gl.bindBuffer(gl.ARRAY_BUFFER, state.buffer);
    for (let column = 0; column < 4; column += 1) {
        gl.enableVertexAttribArray(5 + column);
        gl.vertexAttribPointer(5 + column, 4, gl.FLOAT, false, 64, column * 16);
        gl.vertexAttribDivisor(5 + column, 1);
    }
    gl.bindVertexArray(null);
    gl.bindBuffer(gl.ARRAY_BUFFER, null);
}
/** AX-GPU-028 */
export function destroyRigidInstanceBuffer(gl: WebGL2RenderingContext, owner: RigidInstanceBuffer): void {
    const state = rigidInstanceBufferStates.get(owner);
    if (state === undefined || !Object.isFrozen(owner))
        throw new TypeError("rigid instance buffer is foreign");
    if (state.buffer === null)
        return;
    gl.deleteBuffer(state.buffer);
    state.buffer = null;
}
