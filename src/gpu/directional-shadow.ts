import type { JointPalette } from "../animation/player.ts";
import type { SceneIndexedMesh } from "./textured-resources.ts";
import { compileShader, linkProgram } from "./webgl-resources.ts";
const vertexSource = `#version 300 es
precision highp float;layout(location=0)in vec3 a_position;layout(location=3)in vec4 a_joints;layout(location=4)in vec4 a_weights;
uniform mat4 u_lightViewProjection;uniform mat4 u_model;uniform bool u_skinned;uniform mat4 u_joints[96];void main(){mat4 skin=mat4(1.0);
if(u_skinned){uvec4 j=uvec4(a_joints);skin=a_weights.x*u_joints[j.x]+a_weights.y*u_joints[j.y]+a_weights.z*u_joints[j.z]
+a_weights.w*u_joints[j.w];}gl_Position=u_lightViewProjection*u_model*skin*vec4(a_position,1.0);}`;
const fragmentSource = `#version 300 es
precision highp float;void main(){}`;
const resolutions = new Set([256, 512, 1024, 2048, 4096]);
export interface DirectionalShadowTarget {
    texture: WebGLTexture | null;
    framebuffer: WebGLFramebuffer | null;
    program: WebGLProgram | null;
    readonly resolution: number;
    readonly estimatedBytes: number;
    readonly lightMatrixLocation: WebGLUniformLocation;
    readonly modelLocation: WebGLUniformLocation;
    readonly skinnedLocation: WebGLUniformLocation;
    readonly jointsLocation: WebGLUniformLocation;
    readonly closed: boolean;
}
function requireShadowTarget(target: DirectionalShadowTarget): void {
    if (target.closed || target.texture === null || target.framebuffer === null || target.program === null)
        throw new TypeError("directional shadow target is closed or incomplete");
}
function finiteVector(value: Float32Array): boolean { return value instanceof Float32Array && value.length === 3 && value.every(Number.isFinite); }
/** AX-GPU-039 */
export function createDirectionalShadowTarget(gl: WebGL2RenderingContext, resolution: number): DirectionalShadowTarget {
    if (!resolutions.has(resolution))
        throw new RangeError("shadow resolution is invalid");
    let texture: WebGLTexture | null = null, framebuffer:
    WebGLFramebuffer | null = null, vertex: WebGLShader | null = null, fragment: WebGLShader | null = null, program: WebGLProgram | null = null;
    try {
        texture = gl.createTexture();
        framebuffer = gl.createFramebuffer();
        if (texture === null || framebuffer === null)
            throw new Error("shadow allocation failed");
        gl.bindTexture(gl.TEXTURE_2D, texture);
        gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, resolution, resolution);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL);
        gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, texture, 0);
        gl.drawBuffers([gl.NONE]);
        gl.readBuffer(gl.NONE);
        if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE)
            throw new Error("shadow framebuffer is incomplete");
        vertex = compileShader(gl, gl.VERTEX_SHADER, vertexSource);
        fragment = compileShader(gl, gl.FRAGMENT_SHADER, fragmentSource);
        program = linkProgram(gl, vertex, fragment);
        const lightMatrixLocation = gl.getUniformLocation(program, "u_lightViewProjection"), modelLocation = gl.getUniformLocation(program,
        "u_model"), skinnedLocation = gl.getUniformLocation(program, "u_skinned"), jointsLocation = gl.getUniformLocation(program, "u_joints[0]");
        if (lightMatrixLocation === null || modelLocation === null || skinnedLocation === null || jointsLocation === null)
            throw new Error("shadow uniforms missing");
        return { texture, framebuffer, program, resolution, estimatedBytes: resolution * resolution * 3, lightMatrixLocation, modelLocation, skinnedLocation,
            jointsLocation, closed: false };
    }
    catch (error) {
        if (program !== null)
            gl.deleteProgram(program);
        if (framebuffer !== null)
            gl.deleteFramebuffer(framebuffer);
        if (texture !== null)
            gl.deleteTexture(texture);
        throw error;
    }
    finally {
        if (fragment !== null)
            gl.deleteShader(fragment);
        if (vertex !== null)
            gl.deleteShader(vertex);
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        gl.bindTexture(gl.TEXTURE_2D, null);
    }
}
/** AX-GPU-040 */
export function writeDirectionalShadowMatrix(lightDirection:
Float32Array, center: Float32Array, radius: number, resolution: number, output: Float32Array): number {
    if (!finiteVector(lightDirection) || !finiteVector(center) || !Number.isFinite(radius) || radius < 1 || radius > 10000 || !resolutions.has(resolution)
        || !(output instanceof Float32Array) || output.length !== 16)
        throw new RangeError("shadow matrix input is invalid");
    const lx = lightDirection[0]!, ly = lightDirection[1]!, lz = lightDirection[2]!, length = Math.hypot(lx, ly, lz);
    if (length < 1e-8)
        throw new RangeError("shadow light direction is zero");
    const zx = -lx / length, zy = -ly / length, zz = -lz / length,
    up = Math.abs(zy) > .99 ? [1, 0, 0] : [0, 1, 0], xx = up[1]! * zz - up[2]! * zy, xy = up[2]! * zx - up[0]! * zz, xz = up[0]! * zy - up[1]! * zx,
    xLength = Math.hypot(xx, xy, xz), nx = xx / xLength, ny = xy / xLength, nz = xz / xLength, yx = zy * nz - zz * ny, yy = zz * nx - zx * nz,
    yz = zx * ny - zy * nx, texel = 2 * radius / resolution, cx = Math.round((nx * center[0]! + ny * center[1]! + nz * center[2]!) / texel) * texel,
    cy = Math.round((yx * center[0]! + yy * center[1]! + yz * center[2]!) / texel) * texel,
    cz = zx * center[0]! + zy * center[1]! + zz * center[2]!, inverse = 1 / radius;
    output.set([nx * inverse, yx * inverse, zx / (2 * radius), 0, ny * inverse, yy * inverse, zy / (2 * radius), 0,
        nz * inverse, yz * inverse, zz / (2 * radius), 0, -cx * inverse, -cy * inverse, -cz / (2 * radius), 1]);
    return 16;
}
/** AX-GPU-041 */
export function beginDirectionalShadowPass(gl: WebGL2RenderingContext, target: DirectionalShadowTarget, matrix: Float32Array): void {
    requireShadowTarget(target);
    if (!(matrix instanceof Float32Array) || matrix.length !== 16 || !matrix.every(Number.isFinite))
        throw new RangeError("shadow pass matrix is invalid");
    gl.bindFramebuffer(gl.FRAMEBUFFER, target.framebuffer);
    gl.viewport(0, 0, target.resolution, target.resolution);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST);
    gl.enable(gl.CULL_FACE);
    gl.cullFace(gl.FRONT);
    gl.enable(gl.POLYGON_OFFSET_FILL);
    gl.polygonOffset(1.5, 2);
    gl.useProgram(target.program);
    gl.uniformMatrix4fv(target.lightMatrixLocation, false, matrix);
}
/** AX-GPU-042 */
export function drawDirectionalShadowCaster(gl: WebGL2RenderingContext,
target: DirectionalShadowTarget, mesh: SceneIndexedMesh, model: Float32Array, modelOffset: number, palette: JointPalette | null): void {
    requireShadowTarget(target);
    if (mesh.vertexArray === null || !(model instanceof Float32Array)
        || !Number.isInteger(modelOffset) || modelOffset < 0 || modelOffset % 16 !== 0 || modelOffset + 16 > model.length)
        throw new RangeError("shadow caster is invalid");
    gl.uniformMatrix4fv(target.modelLocation, false, model, modelOffset, 16);
    gl.uniform1i(target.skinnedLocation, palette === null ? 0 : 1);
    if (palette !== null)
        gl.uniformMatrix4fv(target.jointsLocation, false, palette.matrices);
    gl.bindVertexArray(mesh.vertexArray);
    gl.drawElements(gl.TRIANGLES, mesh.indexCount, mesh.indexType, 0);
}
/** AX-GPU-043 */
export function endDirectionalShadowPass(gl: WebGL2RenderingContext): void {
    gl.disable(gl.POLYGON_OFFSET_FILL);
    gl.cullFace(gl.BACK);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
}
/** AX-GPU-044 */
export function destroyDirectionalShadowTarget(gl: WebGL2RenderingContext, target: DirectionalShadowTarget): void {
    if (target.closed)
        return;
    if (target.program !== null)
        gl.deleteProgram(target.program);
    if (target.framebuffer !== null)
        gl.deleteFramebuffer(target.framebuffer);
    if (target.texture !== null)
        gl.deleteTexture(target.texture);
    target.program = null;
    target.framebuffer = null;
    target.texture = null;
    (target as {
        closed: boolean;
    }).closed = true;
}
