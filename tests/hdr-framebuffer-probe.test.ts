import assert from "node:assert/strict";
import test from "node:test";
import { probeHdrFramebuffer } from "../src/gpu/hdr-framebuffer-probe.ts";
class GL {
    readonly TEXTURE_2D = 1;
    readonly RGBA16F = 2;
    readonly TEXTURE_MIN_FILTER = 3;
    readonly TEXTURE_MAG_FILTER = 4;
    readonly LINEAR = 5;
    readonly FRAMEBUFFER = 6;
    readonly COLOR_ATTACHMENT0 = 7;
    readonly FRAMEBUFFER_COMPLETE = 8;
    extension = true;
    complete = true;
    fail = false;
    created = 0;
    deleted = 0;
    getExtension() { return this.extension ? {} : null; }
    createTexture() { return { kind: "texture" }; }
    createFramebuffer() { this.created += 1; return { kind: "framebuffer" }; }
    bindTexture() { }
    texStorage2D() {
        if (this.fail)
            throw new Error("driver");
    }
    texParameteri() { }
    bindFramebuffer() { }
    framebufferTexture2D() { }
    checkFramebufferStatus() { return this.complete ? this.FRAMEBUFFER_COMPLETE : 0; }
    deleteFramebuffer() { this.deleted += 1; }
    deleteTexture() { this.deleted += 1; }
}
const gl = (value: GL) => value as unknown as WebGL2RenderingContext;
test("AX-GPU-034 proves complete RGBA16F and releases temporary owners", () => {
    const fake = new GL(), result = probeHdrFramebuffer(gl(fake), 64, 32);
    assert.deepEqual(result, { supported: true, byteLength: 16384 });
    assert.equal(fake.deleted, 2);
    assert.ok(Object.isFrozen(result));
});
test("AX-GPU-034 handles absent extension, incomplete driver, and exceptions", () => {
    const absent = new GL();
    absent.extension = false;
    assert.deepEqual(probeHdrFramebuffer(gl(absent), 1, 1), { supported: false, byteLength: 0 });
    assert.equal(absent.created, 0);
    const incomplete = new GL();
    incomplete.complete = false;
    assert.equal(probeHdrFramebuffer(gl(incomplete), 4, 4).supported, false);
    assert.equal(incomplete.deleted, 2);
    const failed = new GL();
    failed.fail = true;
    assert.equal(probeHdrFramebuffer(gl(failed), 4, 4).supported, false);
    assert.equal(failed.deleted, 2);
});
test("AX-GPU-034 rejects hostile dimensions before extension access", () => {
    const fake = new GL();
    for (const value of [0, 1.5, 16385])
        assert.throws(() => probeHdrFramebuffer(gl(fake), value, 1), RangeError);
});
