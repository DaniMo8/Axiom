import { compileShader, linkProgram } from "./webgl-resources.ts";
export interface CosmeticParticleRenderer {
    program: WebGLProgram | null;
    buffer: WebGLBuffer | null;
    vertexArray: WebGLVertexArrayObject | null;
    readonly capacity: number;
    readonly estimatedBytes: number;
    readonly viewProjectionLocation: WebGLUniformLocation;
    readonly colorLocation: WebGLUniformLocation;
    readonly translationLocation: WebGLUniformLocation;
}
const vertexSource = `#version 300 es
layout(location=0) in vec4 instance;
uniform mat4 viewProjection;
uniform vec3 translation;
flat out int shape;
void main(){gl_Position=viewProjection*vec4(instance.xyz+translation,1.0);shape=instance.w<0.0?1:0;
gl_PointSize=clamp(abs(instance.w)*600.0/max(0.1,gl_Position.w),1.0,32.0);}`;
const fragmentSource = `#version 300 es
precision mediump float;
uniform vec4 color;
flat in int shape;
out vec4 outputColor;
void main(){vec2 p=gl_PointCoord*2.0-1.0;float circle=1.0-smoothstep(0.65,1.0,dot(p,p));
float streak=(1.0-smoothstep(0.08,0.22,abs(p.x)))*(1.0-smoothstep(0.75,1.0,abs(p.y)));
outputColor=vec4(color.rgb,color.a*(shape==1?streak:circle));}`;
/** AX-GPU-031 */
export function createCosmeticParticleRenderer(gl: WebGL2RenderingContext, capacity: number): CosmeticParticleRenderer {
    if (typeof gl !== "object" || gl === null || !Number.isInteger(capacity) || capacity < 1 || capacity > 200000)
        throw new RangeError("cosmetic particle renderer input is invalid");
    let vertex: WebGLShader | null = null, fragment: WebGLShader
    | null = null, program: WebGLProgram | null = null, buffer: WebGLBuffer | null = null, vertexArray: WebGLVertexArrayObject | null = null;
    try {
        vertex = compileShader(gl, gl.VERTEX_SHADER, vertexSource);
        fragment = compileShader(gl, gl.FRAGMENT_SHADER, fragmentSource);
        program = linkProgram(gl, vertex, fragment);
        const viewProjectionLocation = gl.getUniformLocation(program, "viewProjection"),
        colorLocation = gl.getUniformLocation(program, "color"), translationLocation = gl.getUniformLocation(program, "translation");
        if (viewProjectionLocation === null || colorLocation === null || translationLocation === null)
            throw new Error("cosmetic particle uniforms are unavailable");
        buffer = gl.createBuffer();
        vertexArray = gl.createVertexArray();
        if (buffer === null || vertexArray === null)
            throw new Error("cosmetic particle GPU allocation failed");
        gl.bindVertexArray(vertexArray);
        gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
        gl.bufferData(gl.ARRAY_BUFFER, capacity * 16, gl.DYNAMIC_DRAW);
        gl.enableVertexAttribArray(0);
        gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 16, 0);
        gl.bindBuffer(gl.ARRAY_BUFFER, null);
        gl.bindVertexArray(null);
        return { program, buffer, vertexArray, capacity, estimatedBytes: capacity * 16, viewProjectionLocation, colorLocation, translationLocation };
    }
    catch (error) {
        if (vertexArray !== null)
            gl.deleteVertexArray(vertexArray);
        if (buffer !== null)
            gl.deleteBuffer(buffer);
        if (program !== null)
            gl.deleteProgram(program);
        throw error;
    }
    finally {
        if (vertex !== null)
            gl.deleteShader(vertex);
        if (fragment !== null)
            gl.deleteShader(fragment);
    }
}
/** AX-GPU-032 */
export function drawCosmeticParticleInstances(gl: WebGL2RenderingContext, renderer: CosmeticParticleRenderer,
instances: Float32Array, count: number, viewProjection: Float32Array, color: Float32Array, translation?: Float32Array): void {
    if (renderer.program === null || renderer.buffer === null || renderer.vertexArray === null
        || !Number.isInteger(count)
        || count < 0 || count > renderer.capacity || !(instances instanceof Float32Array) || instances.length !== renderer.capacity * 4
        || !(viewProjection instanceof Float32Array) || viewProjection.length !== 16 || !viewProjection.every(Number.isFinite)
        || !(color instanceof Float32Array) || color.length !== 4 || !color.every(value => Number.isFinite(value) && value >= 0 && value <= 1)
        || translation !== undefined && (!(translation instanceof Float32Array) || translation.length !== 3 || !translation.every(Number.isFinite)))
        throw new RangeError("cosmetic particle draw input is invalid");
    if (count === 0)
        return;
    gl.useProgram(renderer.program);
    gl.uniformMatrix4fv(renderer.viewProjectionLocation, false, viewProjection);
    gl.uniform4fv(renderer.colorLocation, color);
    gl.uniform3f(renderer.translationLocation, translation?.[0] ?? 0, translation?.[1] ?? 0, translation?.[2] ?? 0);
    gl.bindVertexArray(renderer.vertexArray);
    gl.bindBuffer(gl.ARRAY_BUFFER, renderer.buffer);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, instances, 0, count * 4);
    gl.enable(gl.DEPTH_TEST);
    gl.depthMask(false);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.drawArrays(gl.POINTS, 0, count);
    gl.depthMask(true);
    gl.disable(gl.BLEND);
    gl.bindVertexArray(null);
    gl.bindBuffer(gl.ARRAY_BUFFER, null);
}
/** AX-GPU-033 */
export function destroyCosmeticParticleRenderer(gl: WebGL2RenderingContext, renderer: CosmeticParticleRenderer): void {
    if (renderer.vertexArray !== null) {
        gl.deleteVertexArray(renderer.vertexArray);
        renderer.vertexArray = null;
    }
    if (renderer.buffer !== null) {
        gl.deleteBuffer(renderer.buffer);
        renderer.buffer = null;
    }
    if (renderer.program !== null) {
        gl.deleteProgram(renderer.program);
        renderer.program = null;
    }
}
