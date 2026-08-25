export interface HdrFramebufferProbe {
    readonly supported: boolean;
    readonly byteLength: number;
}
/** AX-GPU-034 */
export function probeHdrFramebuffer(gl: WebGL2RenderingContext, width: number, height: number): HdrFramebufferProbe {
    if (!Number.isInteger(width) || width < 1 || width > 16384 || !Number.isInteger(height) || height < 1 || height > 16384)
        throw new RangeError("HDR probe dimensions are invalid");
    if (gl.getExtension("EXT_color_buffer_float") === null)
        return Object.freeze({ supported: false, byteLength: 0 });
    let texture: WebGLTexture | null = null, framebuffer: WebGLFramebuffer | null = null;
    try {
        texture = gl.createTexture();
        framebuffer = gl.createFramebuffer();
        if (texture === null || framebuffer === null)
            return Object.freeze({ supported: false, byteLength: 0 });
        gl.bindTexture(gl.TEXTURE_2D, texture);
        gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA16F, width, height);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
        const supported = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
        return Object.freeze({ supported, byteLength: supported ? width * height * 8 : 0 });
    }
    catch {
        return Object.freeze({ supported: false, byteLength: 0 });
    }
    finally {
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        gl.bindTexture(gl.TEXTURE_2D, null);
        if (framebuffer !== null)
            gl.deleteFramebuffer(framebuffer);
        if (texture !== null)
            gl.deleteTexture(texture);
    }
}
