/** AX-PLT-001 */
export function acquireWebGL2Context(canvas: HTMLCanvasElement): WebGL2RenderingContext {
    const context = canvas.getContext("webgl2", {
        alpha: true,
        antialias: true,
        depth: true,
        stencil: true,
        premultipliedAlpha: true,
        preserveDrawingBuffer: false,
        powerPreference: "high-performance",
    });
    if (context === null)
        throw new Error("WebGL 2 is unavailable on this browser or device");
    return context;
}
/** AX-PLT-002 */
export function resizeDrawingBuffer(canvas: HTMLCanvasElement, pixelDensityScale: number, maximumWidth: number, maximumHeight: number): boolean {
    if (!Number.isFinite(pixelDensityScale) || pixelDensityScale < .25 || pixelDensityScale > 4 ||
        !Number.isInteger(maximumWidth) || maximumWidth < 1 || maximumWidth > 32768 ||
        !Number.isInteger(maximumHeight) || maximumHeight < 1 || maximumHeight > 32768)
        throw new RangeError("invalid drawing-buffer limits");
    const cssWidth = canvas.clientWidth;
    const cssHeight = canvas.clientHeight;
    if (!Number.isFinite(cssWidth) || cssWidth <= 0 || !Number.isFinite(cssHeight) || cssHeight <= 0) {
        throw new RangeError("canvas CSS dimensions must be positive and finite");
    }
    const scale = Math.min(window.devicePixelRatio || 1, pixelDensityScale);
    const width = Math.min(maximumWidth, Math.max(1, Math.round(cssWidth * scale)));
    const height = Math.min(maximumHeight, Math.max(1, Math.round(cssHeight * scale)));
    if (canvas.width === width && canvas.height === height)
        return false;
    canvas.width = width;
    canvas.height = height;
    return true;
}
