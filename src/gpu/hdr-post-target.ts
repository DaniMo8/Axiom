import { compileShader, linkProgram } from "./webgl-resources.ts";
const vertexSource = `#version 300 es
precision highp float;out vec2 v_uv;void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);v_uv=p;gl_Position=vec4(p*2.0-1.0,0.0,1.0);}`;
const fragmentSource = `#version 300 es
precision highp float;in vec2 v_uv;uniform sampler2D u_hdr;uniform float u_exposure;out vec4 outColor;
vec3 encodeSrgb(vec3 v){vec3 low=v*12.92;vec3 high=1.055*pow(max(v,vec3(0.0)),vec3(1.0/2.4))-0.055;
return mix(low,high,step(vec3(0.0031308),v));}void main(){vec4 source=texture(u_hdr,v_uv);vec3 mapped=source.rgb*u_exposure;
mapped=mapped/(mapped+vec3(1.0));outColor=vec4(encodeSrgb(mapped),source.a);}`;
export interface HdrPostTarget {
    texture: WebGLTexture | null;
    depth: WebGLRenderbuffer | null;
    framebuffer: WebGLFramebuffer | null;
    program: WebGLProgram | null;
    vertexArray: WebGLVertexArrayObject | null;
    readonly width: number;
    readonly height: number;
    readonly exposureLocation: WebGLUniformLocation;
    readonly samplerLocation: WebGLUniformLocation;
    readonly estimatedBytes: number;
    readonly closed: boolean;
}
function requireTarget(target: HdrPostTarget): void {
    if (target.closed || target.texture === null || target.depth === null || target.framebuffer === null
        || target.program === null || target.vertexArray === null)
        throw new TypeError("HDR post target is closed or incomplete");
}
/** AX-GPU-035 */
export function createHdrPostTarget(gl: WebGL2RenderingContext, width: number, height: number): HdrPostTarget {
    if (!Number.isInteger(width) || width < 1
        || width > 16384 || !Number.isInteger(height) || height < 1 || height > 16384)
        throw new RangeError("HDR target dimensions are invalid");
    let texture:
    WebGLTexture | null = null, depth: WebGLRenderbuffer | null = null, framebuffer: WebGLFramebuffer | null = null, vertex: WebGLShader
    | null = null, fragment: WebGLShader | null = null, program: WebGLProgram | null = null, vertexArray: WebGLVertexArrayObject | null = null;
    try {
        texture = gl.createTexture();
        depth = gl.createRenderbuffer();
        framebuffer = gl.createFramebuffer();
        vertexArray = gl.createVertexArray();
        if (texture === null || depth === null || framebuffer === null || vertexArray === null)
            throw new Error("HDR target allocation failed");
        gl.bindTexture(gl.TEXTURE_2D, texture);
        gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA16F, width, height);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        gl.bindRenderbuffer(gl.RENDERBUFFER, depth);
        gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, width, height);
        gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
        gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, depth);
        if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE)
            throw new Error("HDR framebuffer is incomplete");
        vertex = compileShader(gl, gl.VERTEX_SHADER, vertexSource);
        fragment = compileShader(gl, gl.FRAGMENT_SHADER, fragmentSource);
        program = linkProgram(gl, vertex, fragment);
        const exposureLocation = gl.getUniformLocation(program, "u_exposure"), samplerLocation = gl.getUniformLocation(program, "u_hdr");
        if (exposureLocation === null || samplerLocation === null)
            throw new Error("HDR post uniforms are unavailable");
        return { texture, depth, framebuffer, program, vertexArray, width, height, exposureLocation, samplerLocation,
            estimatedBytes: width * height * 11, closed: false };
    }
    catch (error) {
        if (program !== null)
            gl.deleteProgram(program);
        if (vertexArray !== null)
            gl.deleteVertexArray(vertexArray);
        if (framebuffer !== null)
            gl.deleteFramebuffer(framebuffer);
        if (depth !== null)
            gl.deleteRenderbuffer(depth);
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
        gl.bindRenderbuffer(gl.RENDERBUFFER, null);
        gl.bindTexture(gl.TEXTURE_2D, null);
    }
}
/** AX-GPU-036 */
export function bindHdrPostTarget(gl: WebGL2RenderingContext, target: HdrPostTarget, clearColor: Float32Array): void {
    requireTarget(target);
    if (!(clearColor instanceof Float32Array) || clearColor.length !== 4
        || !clearColor.every(value => Number.isFinite(value) && value >= 0 && value <= 1))
        throw new RangeError("HDR clear color is invalid");
    gl.bindFramebuffer(gl.FRAMEBUFFER, target.framebuffer);
    gl.viewport(0, 0, target.width, target.height);
    gl.enable(gl.DEPTH_TEST);
    gl.clearColor(clearColor[0]!, clearColor[1]!, clearColor[2]!, clearColor[3]!);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
}
/** AX-GPU-037 */
export function resolveHdrPostTarget(gl: WebGL2RenderingContext, target: HdrPostTarget, exposure: number): void {
    requireTarget(target);
    if (!Number.isFinite(exposure) || exposure < .0625 || exposure > 16)
        throw new RangeError("HDR resolve exposure is invalid");
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, target.width, target.height);
    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.BLEND);
    gl.useProgram(target.program);
    gl.bindVertexArray(target.vertexArray);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, target.texture);
    gl.uniform1i(target.samplerLocation, 0);
    gl.uniform1f(target.exposureLocation, exposure);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
}
/** AX-GPU-038 */
export function destroyHdrPostTarget(gl: WebGL2RenderingContext, target: HdrPostTarget): void {
    if (target.closed)
        return;
    if (target.program !== null)
        gl.deleteProgram(target.program);
    if (target.vertexArray !== null)
        gl.deleteVertexArray(target.vertexArray);
    if (target.framebuffer !== null)
        gl.deleteFramebuffer(target.framebuffer);
    if (target.depth !== null)
        gl.deleteRenderbuffer(target.depth);
    if (target.texture !== null)
        gl.deleteTexture(target.texture);
    target.program = null;
    target.vertexArray = null;
    target.framebuffer = null;
    target.depth = null;
    target.texture = null;
    (target as {
        closed: boolean;
    }).closed = true;
}
