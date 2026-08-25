import { compileShader, linkProgram } from "./webgl-resources.ts";
import { PBR_FRAGMENT_SHADER, PBR_VERTEX_SHADER } from "./pbr-shaders.ts";
export interface PbrProgram {
    program: WebGLProgram | null;
    readonly viewProjectionLocation: WebGLUniformLocation;
    readonly modelLocation: WebGLUniformLocation;
    readonly cameraPositionLocation: WebGLUniformLocation;
    readonly lightDirectionLocation: WebGLUniformLocation;
    readonly directionalLightIntensityLocation: WebGLUniformLocation;
    readonly pointLightCountLocation: WebGLUniformLocation;
    readonly pointPositionRangeLocation: WebGLUniformLocation;
    readonly pointColorIntensityLocation: WebGLUniformLocation;
    readonly ambientSkyLocation: WebGLUniformLocation;
    readonly ambientGroundLocation: WebGLUniformLocation;
    readonly fogColorLocation: WebGLUniformLocation;
    readonly fogDensityLocation: WebGLUniformLocation;
    readonly shadowMapLocation: WebGLUniformLocation;
    readonly lightViewProjectionLocation: WebGLUniformLocation;
    readonly hasShadowLocation: WebGLUniformLocation;
    readonly shadowTexelLocation: WebGLUniformLocation;
    readonly baseColorFactorLocation: WebGLUniformLocation;
    readonly metallicFactorLocation: WebGLUniformLocation;
    readonly roughnessFactorLocation: WebGLUniformLocation;
    readonly exposureLocation: WebGLUniformLocation;
    readonly outputLinearLocation: WebGLUniformLocation;
    readonly hasMetallicRoughnessLocation: WebGLUniformLocation;
    readonly hasNormalLocation: WebGLUniformLocation;
    readonly qualityTierLocation: WebGLUniformLocation;
    readonly baseColorLocation: WebGLUniformLocation;
    readonly metallicRoughnessLocation: WebGLUniformLocation;
    readonly normalLocation: WebGLUniformLocation;
    readonly skinnedLocation: WebGLUniformLocation;
    readonly instancedLocation: WebGLUniformLocation;
    readonly jointsLocation: WebGLUniformLocation;
    readonly alphaCutoffLocation: WebGLUniformLocation;
    readonly normalScaleLocation: WebGLUniformLocation;
    readonly hasOcclusionLocation: WebGLUniformLocation;
    readonly occlusionStrengthLocation: WebGLUniformLocation;
    readonly occlusionLocation: WebGLUniformLocation;
    readonly hasEmissiveLocation: WebGLUniformLocation;
    readonly emissiveFactorLocation: WebGLUniformLocation;
    readonly emissiveLocation: WebGLUniformLocation;
}
/** AX-GPU-015 */
export function createPbrProgram(gl: WebGL2RenderingContext): PbrProgram {
    let vertex: WebGLShader | null = null, fragment: WebGLShader | null = null, program: WebGLProgram | null = null;
    try {
        vertex = compileShader(gl, gl.VERTEX_SHADER, PBR_VERTEX_SHADER);
        fragment = compileShader(gl, gl.FRAGMENT_SHADER, PBR_FRAGMENT_SHADER);
        program = linkProgram(gl, vertex, fragment);
        const location = (name: string) => {
            const value = gl.getUniformLocation(program!, name);
            if (value === null)
                throw new Error(`PBR program is missing ${name}`);
            return value;
        };
        return { program,
            viewProjectionLocation: location("u_viewProjection"), modelLocation: location("u_model"), cameraPositionLocation: location("u_cameraPosition"),
            lightDirectionLocation: location("u_lightDirection"), directionalLightIntensityLocation: location("u_directionalLightIntensity"),
            ambientSkyLocation: location("u_ambientSky"), ambientGroundLocation: location("u_ambientGround"),
            pointLightCountLocation: location("u_pointLightCount"), pointPositionRangeLocation: location("u_pointPositionRange[0]"),
            pointColorIntensityLocation: location("u_pointColorIntensity[0]"),
            fogColorLocation: location("u_fogColor"), fogDensityLocation: location("u_fogDensity"),
            shadowMapLocation: location("u_shadowMap"), lightViewProjectionLocation: location("u_lightViewProjection"),
            hasShadowLocation: location("u_hasShadow"), shadowTexelLocation: location("u_shadowTexel"),
            baseColorFactorLocation: location("u_baseColorFactor"), metallicFactorLocation: location("u_metallicFactor"),
            roughnessFactorLocation: location("u_roughnessFactor"),
            exposureLocation: location("u_exposure"),
            outputLinearLocation: location("u_outputLinear"),
            hasMetallicRoughnessLocation:
            location("u_hasMetallicRoughness"), hasNormalLocation: location("u_hasNormal"), qualityTierLocation:
            location("u_qualityTier"), baseColorLocation: location("u_baseColor"), metallicRoughnessLocation: location("u_metallicRoughness"),
            normalLocation: location("u_normal"), skinnedLocation: location("u_skinned"), instancedLocation: location("u_instanced"),
            jointsLocation: location("u_joints[0]"),
            alphaCutoffLocation: location("u_alphaCutoff"), normalScaleLocation: location("u_normalScale"), hasOcclusionLocation:
            location("u_hasOcclusion"), occlusionStrengthLocation: location("u_occlusionStrength"), occlusionLocation: location("u_occlusion"),
            hasEmissiveLocation: location("u_hasEmissive"), emissiveFactorLocation: location("u_emissiveFactor"), emissiveLocation: location("u_emissive") };
    }
    catch (error) {
        if (program !== null)
            gl.deleteProgram(program);
        throw error;
    }
    finally {
        if (fragment !== null)
            gl.deleteShader(fragment);
        if (vertex !== null)
            gl.deleteShader(vertex);
    }
}
/** AX-GPU-016 */
export function destroyPbrProgram(gl: WebGL2RenderingContext, owned: PbrProgram): void {
    if (owned.program !== null) {
        gl.deleteProgram(owned.program);
        owned.program = null;
    }
}
