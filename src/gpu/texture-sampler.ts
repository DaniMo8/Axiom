export interface TextureSamplerDescriptor {
    readonly magFilter: 9728 | 9729;
    readonly minFilter: 9728 | 9729 | 9984 | 9985 | 9986 | 9987;
    readonly wrapS: 33071 | 33648 | 10497;
    readonly wrapT: 33071 | 33648 | 10497;
}
export interface OwnedTextureSampler extends TextureSamplerDescriptor {
    sampler: WebGLSampler | null;
}
/** AX-GPU-023 */
export function createTextureSampler(gl: WebGL2RenderingContext, descriptor: TextureSamplerDescriptor): OwnedTextureSampler {
    const mag = descriptor.magFilter, min = descriptor.minFilter, s = descriptor.wrapS, t = descriptor.wrapT;
    if (mag !== 9728 && mag !== 9729)
        throw new RangeError("sampler magFilter is invalid");
    if (min !== 9728 && min !== 9729 && min !== 9984 && min !== 9985 && min !== 9986 && min !== 9987)
        throw new RangeError("sampler minFilter is invalid");
    if (s !== 33071 && s !== 33648 && s !== 10497)
        throw new RangeError("sampler wrapS is invalid");
    if (t !== 33071 && t !== 33648 && t !== 10497)
        throw new RangeError("sampler wrapT is invalid");
    const sampler = gl.createSampler();
    if (sampler === null)
        throw new Error("WebGL sampler allocation failed");
    try {
        gl.samplerParameteri(sampler, gl.TEXTURE_MAG_FILTER, mag);
        gl.samplerParameteri(sampler, gl.TEXTURE_MIN_FILTER, min);
        gl.samplerParameteri(sampler, gl.TEXTURE_WRAP_S, s);
        gl.samplerParameteri(sampler, gl.TEXTURE_WRAP_T, t);
        return { sampler, magFilter: mag, minFilter: min, wrapS: s, wrapT: t };
    }
    catch (error) {
        gl.deleteSampler(sampler);
        throw error;
    }
}
/** AX-GPU-024 */
export function destroyTextureSampler(gl: WebGL2RenderingContext, owned: OwnedTextureSampler): void {
    if (owned.sampler !== null) {
        gl.deleteSampler(owned.sampler);
        owned.sampler = null;
    }
}
