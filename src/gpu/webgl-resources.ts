export interface IndexedMesh {
    vertexArray: WebGLVertexArrayObject | null;
    vertexBuffer: WebGLBuffer | null;
    indexBuffer: WebGLBuffer | null;
    readonly indexCount: number;
    readonly estimatedBytes: number;
    jointBuffer?: WebGLBuffer | null;
    weightBuffer?: WebGLBuffer | null;
}
/** AX-GPU-001 */
export function compileShader(gl: WebGL2RenderingContext, type: number, source: string): WebGLShader {
    if ((type !== gl.VERTEX_SHADER && type !== gl.FRAGMENT_SHADER) || source.length === 0 || source.length > 1048576) {
        throw new RangeError("invalid shader type or source length");
    }
    const shader = gl.createShader(type);
    if (shader === null)
        throw new Error("WebGL could not create a shader");
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
        const diagnostic = (gl.getShaderInfoLog(shader) ?? "unknown shader error").slice(0, 4096);
        gl.deleteShader(shader);
        throw new Error(`Shader compilation failed: ${diagnostic}`);
    }
    return shader;
}
/** AX-GPU-002 */
export function linkProgram(gl: WebGL2RenderingContext, vertexShader: WebGLShader, fragmentShader: WebGLShader): WebGLProgram {
    const program = gl.createProgram();
    if (program === null)
        throw new Error("WebGL could not create a program");
    gl.attachShader(program, vertexShader);
    gl.attachShader(program, fragmentShader);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
        const diagnostic = (gl.getProgramInfoLog(program) ?? "unknown link error").slice(0, 4096);
        gl.deleteProgram(program);
        throw new Error(`Program linking failed: ${diagnostic}`);
    }
    return program;
}
/** AX-GPU-004 */
export function destroyIndexedMesh(gl: WebGL2RenderingContext, mesh: IndexedMesh): void {
    if (mesh.weightBuffer !== undefined && mesh.weightBuffer !== null) {
        gl.deleteBuffer(mesh.weightBuffer);
        mesh.weightBuffer = null;
    }
    if (mesh.jointBuffer !== undefined && mesh.jointBuffer !== null) {
        gl.deleteBuffer(mesh.jointBuffer);
        mesh.jointBuffer = null;
    }
    if (mesh.indexBuffer !== null) {
        gl.deleteBuffer(mesh.indexBuffer);
        mesh.indexBuffer = null;
    }
    if (mesh.vertexBuffer !== null) {
        gl.deleteBuffer(mesh.vertexBuffer);
        mesh.vertexBuffer = null;
    }
    if (mesh.vertexArray !== null) {
        gl.deleteVertexArray(mesh.vertexArray);
        mesh.vertexArray = null;
    }
}
