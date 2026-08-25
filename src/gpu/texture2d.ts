export interface OwnedTexture2D {
    texture: WebGLTexture | null;
    readonly width: number;
    readonly height: number;
    readonly mipLevels: number;
    readonly estimatedBytes: number;
}
/** AX-GPU-007 */
export function createSrgbTexture2D(gl: WebGL2RenderingContext, width: number, height: number, pixels: Uint8Array): OwnedTexture2D {
    if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1)
        throw new RangeError("texture dimensions must be positive integers");
    const maximum = gl.getParameter(gl.MAX_TEXTURE_SIZE) as number;
    if (width > maximum || height > maximum)
        throw new RangeError("texture dimensions exceed MAX_TEXTURE_SIZE");
    const required = width * height * 4;
    if (!Number.isSafeInteger(required) || pixels.length !== required)
        throw new RangeError("texture pixel length does not match RGBA dimensions");
    const mipLevels = 1 + Math.floor(Math.log2(Math.max(width, height)));
    let estimatedBytes = 0, mipWidth = width, mipHeight = height;
    for (let level = 0; level < mipLevels; level += 1) {
        estimatedBytes += mipWidth * mipHeight * 4;
        mipWidth = Math.max(1, mipWidth >> 1);
        mipHeight = Math.max(1, mipHeight >> 1);
    }
    const texture = gl.createTexture();
    if (texture === null)
        throw new Error("WebGL texture allocation failed");
    try {
        gl.bindTexture(gl.TEXTURE_2D, texture);
        gl.texStorage2D(gl.TEXTURE_2D, mipLevels, gl.SRGB8_ALPHA8, width, height);
        gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
        gl.generateMipmap(gl.TEXTURE_2D);
        gl.bindTexture(gl.TEXTURE_2D, null);
        return { texture, width, height, mipLevels, estimatedBytes };
    }
    catch (error) {
        gl.bindTexture(gl.TEXTURE_2D, null);
        gl.deleteTexture(texture);
        throw error;
    }
}
/** AX-GPU-013 */
export function createSrgbTextureFromSource(gl: WebGL2RenderingContext, width: number, height: number, source: TexImageSource): OwnedTexture2D {
    if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1)
        throw new RangeError("texture dimensions must be positive integers");
    const maximum = gl.getParameter(gl.MAX_TEXTURE_SIZE) as number;
    if (width > maximum || height > maximum)
        throw new RangeError("texture dimensions exceed MAX_TEXTURE_SIZE");
    const mipLevels = 1 + Math.floor(Math.log2(Math.max(width, height)));
    let estimatedBytes = 0, mipWidth = width, mipHeight = height;
    for (let level = 0; level < mipLevels; level += 1) {
        estimatedBytes += mipWidth * mipHeight * 4;
        mipWidth = Math.max(1, mipWidth >> 1);
        mipHeight = Math.max(1, mipHeight >> 1);
    }
    const texture = gl.createTexture();
    if (texture === null)
        throw new Error("WebGL texture allocation failed");
    try {
        gl.bindTexture(gl.TEXTURE_2D, texture);
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
        gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
        gl.texStorage2D(gl.TEXTURE_2D, mipLevels, gl.SRGB8_ALPHA8, width, height);
        gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, source);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
        gl.generateMipmap(gl.TEXTURE_2D);
        gl.bindTexture(gl.TEXTURE_2D, null);
        return { texture, width, height, mipLevels, estimatedBytes };
    }
    catch (error) {
        gl.bindTexture(gl.TEXTURE_2D, null);
        gl.deleteTexture(texture);
        throw error;
    }
}
/** AX-GPU-014 */
export function createLinearTextureFromSource(gl: WebGL2RenderingContext, width: number, height: number, source: TexImageSource): OwnedTexture2D {
    if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1)
        throw new RangeError("linear texture dimensions must be positive integers");
    const maximum = gl.getParameter(gl.MAX_TEXTURE_SIZE) as number;
    if (width > maximum || height > maximum)
        throw new RangeError("linear texture dimensions exceed MAX_TEXTURE_SIZE");
    const mipLevels = 1 + Math.floor(Math.log2(Math.max(width, height)));
    let estimatedBytes = 0, mipWidth = width, mipHeight = height;
    for (let level = 0; level < mipLevels; level += 1) {
        estimatedBytes += mipWidth * mipHeight * 4;
        mipWidth = Math.max(1, mipWidth >> 1);
        mipHeight = Math.max(1, mipHeight >> 1);
    }
    const texture = gl.createTexture();
    if (texture === null)
        throw new Error("WebGL linear texture allocation failed");
    try {
        gl.bindTexture(gl.TEXTURE_2D, texture);
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
        gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
        gl.texStorage2D(gl.TEXTURE_2D, mipLevels, gl.RGBA8, width, height);
        gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, source);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
        gl.generateMipmap(gl.TEXTURE_2D);
        gl.bindTexture(gl.TEXTURE_2D, null);
        return { texture, width, height, mipLevels, estimatedBytes };
    }
    catch (error) {
        gl.bindTexture(gl.TEXTURE_2D, null);
        gl.deleteTexture(texture);
        throw error;
    }
}
/** AX-GPU-008 */
export function destroyTexture2D(gl: WebGL2RenderingContext, owned: OwnedTexture2D): void {
    if (owned.texture !== null) {
        gl.deleteTexture(owned.texture);
        owned.texture = null;
    }
}
