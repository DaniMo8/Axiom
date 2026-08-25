export interface RendererCapabilities {
    readonly maxTextureSize: number;
    readonly maxRenderbufferSize: number;
    readonly maxVertexUniformVectors: number;
    readonly maxFragmentUniformVectors: number;
    readonly maxCombinedTextureUnits: number;
    readonly maxVertexAttributes: number;
    readonly maxVaryingVectors: number;
    readonly maxColorAttachments: number;
    readonly maxDrawBuffers: number;
    readonly maxSamples: number;
    readonly max3dTextureSize: number;
    readonly maxArrayTextureLayers: number;
    readonly timerQuery: boolean;
    readonly parallelShaderCompile: boolean;
    readonly multiDraw: boolean;
    readonly anisotropicFiltering: boolean;
    readonly floatColorBuffer: boolean;
    readonly floatLinearFiltering: boolean;
    readonly floatBlending: boolean;
}
/** AX-PLT-003 */
export function detectRendererCapabilities(gl: WebGL2RenderingContext): RendererCapabilities {
    const maxTextureSize = gl.getParameter(gl.MAX_TEXTURE_SIZE) as number, maxRenderbufferSize
    = gl.getParameter(gl.MAX_RENDERBUFFER_SIZE) as number, maxVertexUniformVectors = gl.getParameter(gl.MAX_VERTEX_UNIFORM_VECTORS) as number,
    maxFragmentUniformVectors = gl.getParameter(gl.MAX_FRAGMENT_UNIFORM_VECTORS) as number, maxCombinedTextureUnits
    = gl.getParameter(gl.MAX_COMBINED_TEXTURE_IMAGE_UNITS) as number, maxVertexAttributes = gl.getParameter(gl.MAX_VERTEX_ATTRIBS) as number,
    maxVaryingVectors = gl.getParameter(gl.MAX_VARYING_VECTORS) as number, maxColorAttachments = gl.getParameter(gl.MAX_COLOR_ATTACHMENTS) as number,
    maxDrawBuffers = gl.getParameter(gl.MAX_DRAW_BUFFERS) as number, maxSamples = gl.getParameter(gl.MAX_SAMPLES) as number, max3dTextureSize
    = gl.getParameter(gl.MAX_3D_TEXTURE_SIZE) as number, maxArrayTextureLayers = gl.getParameter(gl.MAX_ARRAY_TEXTURE_LAYERS) as number;
    for (const value of [maxTextureSize, maxRenderbufferSize, maxVertexUniformVectors, maxFragmentUniformVectors, maxCombinedTextureUnits,
        maxVertexAttributes, maxVaryingVectors, maxColorAttachments, maxDrawBuffers, maxSamples, max3dTextureSize, maxArrayTextureLayers])
        if (!Number.isInteger(value) || value < 1)
            throw new RangeError("renderer capability limit is invalid");
    return Object.freeze({ maxTextureSize, maxRenderbufferSize, maxVertexUniformVectors, maxFragmentUniformVectors, maxCombinedTextureUnits,
        maxVertexAttributes,
        maxVaryingVectors, maxColorAttachments, maxDrawBuffers, maxSamples, max3dTextureSize, maxArrayTextureLayers, timerQuery:
        gl.getExtension("EXT_disjoint_timer_query_webgl2") !== null, parallelShaderCompile: gl.getExtension("KHR_parallel_shader_compile") !== null,
        multiDraw: gl.getExtension("WEBGL_multi_draw") !== null, anisotropicFiltering: gl.getExtension("EXT_texture_filter_anisotropic") !== null,
        floatColorBuffer: gl.getExtension("EXT_color_buffer_float") !== null, floatLinearFiltering: gl.getExtension("OES_texture_float_linear") !== null,
        floatBlending: gl.getExtension("EXT_float_blend") !== null });
}
/** AX-REN-006 */
export function selectInitialQualityTier(capabilities: RendererCapabilities): 0 | 1 | 2 {
    const texture = capabilities.maxTextureSize, renderbuffer = capabilities.maxRenderbufferSize, uniforms = capabilities.maxVertexUniformVectors;
    if (!Number.isInteger(texture) || texture < 1 || !Number.isInteger(renderbuffer) || renderbuffer < 1 || !Number.isInteger(uniforms) || uniforms < 1)
        throw new RangeError("renderer capabilities are invalid");
    return texture < 4096 || renderbuffer < 4096 || uniforms < 256 ? 0 : texture < 8192 || renderbuffer < 8192 ? 1 : 2;
}
