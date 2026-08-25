import test from "node:test";
import assert from "node:assert/strict";
import { createPbrProgram, destroyPbrProgram } from "../src/gpu/pbr-resources.ts";
class GL {
    readonly VERTEX_SHADER = 1;
    readonly FRAGMENT_SHADER = 2;
    readonly COMPILE_STATUS = 3;
    readonly LINK_STATUS = 4;
    allocation = 0;
    deletedShaders = 0;
    deletedPrograms = 0;
    sources: string[] = [];
    missing = "";
    private make() { return { id: ++this.allocation }; }
    createShader() { return this.make(); }
    shaderSource(_s: unknown, source: string) { this.sources.push(source); }
    compileShader() { }
    getShaderParameter() { return true; }
    getShaderInfoLog() { return ""; }
    deleteShader() { this.deletedShaders += 1; }
    createProgram() { return this.make(); }
    attachShader() { }
    linkProgram() { }
    getProgramParameter() { return true; }
    getProgramInfoLog() { return ""; }
    deleteProgram() { this.deletedPrograms += 1; }
    getUniformLocation(_p: unknown, name: string) { return name === this.missing ? null : { name }; }
}
const gl = (value: GL) => value as unknown as WebGL2RenderingContext;
test("GPU-015 owns shaders/program and exposes coherent PBR quality tiers", () => {
    const fake = new GL(), program = createPbrProgram(gl(fake)), fragment = fake.sources[1]!;
    assert.equal(fake.deletedShaders, 2);
    assert.match(fragment, /uniform int u_qualityTier/);
    assert.match(fragment, /precision highp sampler2DShadow/);
    assert.match(fragment, /if\(u_qualityTier<=0\)[\s\S]*return;/);
    assert.match(fragment, /u_qualityTier<2\|\|!u_hasNormal/);
    assert.match(fragment, /dFdx\(v_worldPosition\)/);
    assert.match(fragment, /mr\.b\*u_metallicFactor/);
    assert.match(fragment, /mr\.g\*u_roughnessFactor/);
    assert.match(fragment, /texture\(u_normal/);
    assert.match(fragment, /distributionGGX/);
    assert.match(fragment, /encodeSrgb/);
    assert.deepEqual(program.qualityTierLocation, { name: "u_qualityTier" });
    assert.deepEqual(program.exposureLocation, { name: "u_exposure" });
    assert.deepEqual(program.outputLinearLocation, { name: "u_outputLinear" });
    assert.deepEqual(program.ambientSkyLocation, { name: "u_ambientSky" });
    assert.deepEqual(program.ambientGroundLocation, { name: "u_ambientGround" });
    assert.deepEqual(program.fogColorLocation, { name: "u_fogColor" });
    assert.deepEqual(program.fogDensityLocation, { name: "u_fogDensity" });
    assert.deepEqual(program.shadowMapLocation, { name: "u_shadowMap" });
    assert.deepEqual(program.lightViewProjectionLocation, { name: "u_lightViewProjection" });
    assert.deepEqual(program.hasShadowLocation, { name: "u_hasShadow" });
    assert.deepEqual(program.shadowTexelLocation, { name: "u_shadowTexel" });
    destroyPbrProgram(gl(fake), program);
    destroyPbrProgram(gl(fake), program);
    assert.equal(fake.deletedPrograms, 1);
});
test("GPU-015 deletes partial program when a required uniform is absent", () => {
    const fake = new GL();
    fake.missing = "u_qualityTier";
    assert.throws(() => createPbrProgram(gl(fake)), /u_qualityTier/);
    assert.equal(fake.deletedShaders, 2);
    assert.equal(fake.deletedPrograms, 1);
});
