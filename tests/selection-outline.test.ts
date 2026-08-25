import assert from "node:assert/strict";
import test from "node:test";
import { createSelectionOutlineProgram, destroySelectionOutlineProgram } from "../src/gpu/selection-outline.ts";
class GL {
    readonly VERTEX_SHADER = 1;
    readonly FRAGMENT_SHADER = 2;
    readonly COMPILE_STATUS = 3;
    readonly LINK_STATUS = 4;
    readonly sources: string[] = [];
    deletedShaders = 0;
    deletedPrograms = 0;
    missing = "";
    createShader() { return {}; }
    shaderSource(_shader: unknown, source: string) { this.sources.push(source); }
    compileShader() { }
    getShaderParameter() { return true; }
    getShaderInfoLog() { return ""; }
    deleteShader() { this.deletedShaders += 1; }
    createProgram() { return {}; }
    attachShader() { }
    linkProgram() { }
    getProgramParameter() { return true; }
    getProgramInfoLog() { return ""; }
    getUniformLocation(_program: unknown, name: string) { return name === this.missing ? null : { name }; }
    deleteProgram() { this.deletedPrograms += 1; }
}
const context = (value: GL) => value as unknown as WebGL2RenderingContext;
test("GPU-029 owns a skinned constant-pixel outline shader", () => {
    const fake = new GL(), owner = createSelectionOutlineProgram(context(fake));
    assert.match(fake.sources[0]!, /u_joints\[96\]/u);
    assert.match(fake.sources[0]!, /u_viewport/u);
    assert.match(fake.sources[0]!, /u_width/u);
    assert.equal(fake.deletedShaders, 2);
    destroySelectionOutlineProgram(context(fake), owner);
    destroySelectionOutlineProgram(context(fake), owner);
    assert.equal(fake.deletedPrograms, 1);
});
test("GPU-029 deletes partial ownership when a required location is absent", () => {
    const fake = new GL();
    fake.missing = "u_width";
    assert.throws(() => createSelectionOutlineProgram(context(fake)), /u_width/);
    assert.equal(fake.deletedShaders, 2);
    assert.equal(fake.deletedPrograms, 1);
});
