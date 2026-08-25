import assert from "node:assert/strict";
import test from "node:test";
import { acquireWebGL2Context, resizeDrawingBuffer } from "../src/platform/webgl-platform.ts";
test("PLT-001 requests the approved maximum-compatibility WebGL2 attributes", () => {
    let kind = "", options: WebGLContextAttributes | undefined;
    const context = {} as WebGL2RenderingContext;
    const canvas = { getContext: (requested: string, attributes: WebGLContextAttributes) => { kind = requested; options = attributes; return context; } };
    assert.equal(acquireWebGL2Context(canvas as unknown as HTMLCanvasElement), context);
    assert.equal(kind, "webgl2");
    assert.deepEqual(options, { alpha:
    true, antialias: true, depth: true, stencil: true, premultipliedAlpha: true, preserveDrawingBuffer: false, powerPreference: "high-performance" });
    assert.throws(() => acquireWebGL2Context({ getContext: () => null } as unknown as HTMLCanvasElement), /unavailable/);
});
test("PLT-002 handles mobile, high-DPI, maximum clamp, and unchanged buffers", () => {
    const original = globalThis.window;
    Object.defineProperty(globalThis, "window", { value: { devicePixelRatio: 3 }, configurable: true });
    try {
        const mobile = { clientWidth: 320, clientHeight: 568, width: 1, height: 1 } as HTMLCanvasElement;
        assert.equal(resizeDrawingBuffer(mobile, 2, 4096, 4096), true);
        assert.deepEqual([mobile.width, mobile.height], [640, 1136]);
        assert.equal(resizeDrawingBuffer(mobile, 2, 4096, 4096), false);
        const adaptive = { clientWidth: 800, clientHeight: 600, width: 1, height: 1 } as HTMLCanvasElement;
        assert.equal(resizeDrawingBuffer(adaptive, .25, 4096, 4096), true);
        assert.deepEqual([adaptive.width, adaptive.height], [200, 150]);
        const clamped = { clientWidth: 4000, clientHeight: 3000, width: 1, height: 1 } as HTMLCanvasElement;
        assert.equal(resizeDrawingBuffer(clamped, 4, 4096, 2048), true);
        assert.deepEqual([clamped.width, clamped.height], [4096, 2048]);
    }
    finally {
        Object.defineProperty(globalThis, "window", { value: original, configurable: true });
    }
});
test("PLT-002 rejects invalid dimensions without changing canvas ownership", () => {
    const original = globalThis.window;
    Object.defineProperty(globalThis, "window", { value: { devicePixelRatio: 1 }, configurable: true });
    try {
        const canvas = { clientWidth: 0, clientHeight: 100, width: 7, height: 9 } as HTMLCanvasElement;
        assert.throws(() => resizeDrawingBuffer(canvas, 2, 4096, 4096), RangeError);
        assert.deepEqual([canvas.width, canvas.height], [7, 9]);
        assert.throws(() => resizeDrawingBuffer(canvas, .249, 4096, 4096), RangeError);
    }
    finally {
        Object.defineProperty(globalThis, "window", { value: original, configurable: true });
    }
});
