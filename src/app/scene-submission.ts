import type { SceneEngine } from "./scene-engine.ts";
import { beginGpuTimer, endGpuTimer } from "../diagnostics/gpu-timer.ts";
import { calculateFrameStatistics } from "../diagnostics/frame-history.ts";
import type { OwnedTexture2D } from "../gpu/texture2d.ts";
import type { OwnedTextureSampler } from "../gpu/texture-sampler.ts";
import { updateResolutionController } from "../render/resolution-controller.ts";
import { uploadRigidInstanceMatrices } from "../gpu/rigid-instance-buffer.ts";
import { drawCosmeticParticleInstances } from "../gpu/cosmetic-particle-renderer.ts";
import { writeCosmeticParticleInstances } from "../particles/cosmetic-particle-field.ts";
import { bindHdrPostTarget, createHdrPostTarget, destroyHdrPostTarget, resolveHdrPostTarget, type HdrPostTarget } from "../gpu/hdr-post-target.ts";
import { beginDirectionalShadowPass, createDirectionalShadowTarget, destroyDirectionalShadowTarget, drawDirectionalShadowCaster,
endDirectionalShadowPass, writeDirectionalShadowMatrix, type DirectionalShadowTarget } from "../gpu/directional-shadow.ts";
function bindSubmissionTexture(gl: WebGL2RenderingContext, unit: number, texture: OwnedTexture2D, sampler: OwnedTextureSampler | null): void {
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, texture.texture);
    gl.bindSampler(unit, sampler?.sampler ?? null);
}
function submissionSampler(engine: SceneEngine, id: number): OwnedTextureSampler | null {
    return id >= 0 ? engine.textureSamplers[id] ?? engine.defaultSampler : engine.defaultSampler;
}
function ensureHdrPostTarget(engine: SceneEngine): HdrPostTarget | null {
    if (!engine.hdrFramebufferSupported)
        return null;
    const current = engine.hdrPostTarget;
    if (current !== null && current.width === engine.canvas.width && current.height === engine.canvas.height)
        return current;
    let candidate: HdrPostTarget;
    try {
        candidate = createHdrPostTarget(engine.gl, engine.canvas.width, engine.canvas.height);
    }
    catch {
        engine.hdrFramebufferSupported = false;
        if (current !== null) {
            engine.gpuBytes -= current.estimatedBytes;
            destroyHdrPostTarget(engine.gl, current);
            engine.hdrPostTarget = null;
        }
        return null;
    }
    if (current !== null) {
        engine.gpuBytes -= current.estimatedBytes;
        destroyHdrPostTarget(engine.gl, current);
    }
    engine.hdrPostTarget = candidate;
    engine.gpuBytes += candidate.estimatedBytes;
    return candidate;
}
function ensureDirectionalShadowTarget(engine: SceneEngine): DirectionalShadowTarget | null {
    if (!engine.shadowSupported)
        return null;
    const scale = engine.resolutionController.scale, resolution = scale <= .5 ? 512 : scale <= .75 ? 1024 : 2048, current = engine.shadowTarget;
    if (current !== null && current.resolution === resolution)
        return current;
    let candidate: DirectionalShadowTarget;
    try {
        candidate = createDirectionalShadowTarget(engine.gl, resolution);
    }
    catch {
        engine.shadowSupported = false;
        if (current !== null) {
            engine.gpuBytes -= current.estimatedBytes;
            destroyDirectionalShadowTarget(engine.gl, current);
            engine.shadowTarget = null;
        }
        return null;
    }
    if (current !== null) {
        engine.gpuBytes -= current.estimatedBytes;
        destroyDirectionalShadowTarget(engine.gl, current);
    }
    engine.shadowTarget = candidate;
    engine.gpuBytes += candidate.estimatedBytes;
    return candidate;
}
/** AX-APP-021 */
export function submitSceneFrame(engine: SceneEngine, output: Float64Array): Float64Array {
    if (!(output instanceof Float64Array) || output.length < 2)
        throw new RangeError("scene submission output is invalid");
    if (engine.destroyed)
        throw new Error("cannot submit destroyed engine");
    if (engine.contextLost) {
        output[0] = 0;
        output[1] = 0;
        return output;
    }
    if (engine.preparedPoseGeneration !== engine.poseGeneration || engine.preparedCameraGeneration !== engine.cameraGeneration)
        throw new Error("scene submission preparation is stale");
    const gl = engine.gl, program = engine.program;
    if (program?.program == null || engine.fallbackTexture?.texture == null)
        throw new Error("scene submission resources are unavailable");
    const shadowTarget = ensureDirectionalShadowTarget(engine);
    if (shadowTarget !== null) {
        writeDirectionalShadowMatrix(engine
            .lightDirection, engine.cameraTarget, Math.max(5, Math.min(100, engine.farPlane)), shadowTarget.resolution, engine.shadowMatrix);
        beginDirectionalShadowPass(gl, shadowTarget, engine.shadowMatrix);
        for (let visible = 0; visible < engine.visibility.count; visible += 1) {
            const instance
            = engine.visibility.indices[visible]!, resource = engine.primitiveResources[engine.instancePrimitives[instance]!]!, mesh = resource.mesh;
            if (mesh === null || mesh.vertexArray === null)
                continue;
            const node = engine.instanceNodes[instance]!, palette = engine.jointPalettes[node] ?? null;
            drawDirectionalShadowCaster(gl, shadowTarget, mesh, engine.graph.worldMatrices, node * 16, palette);
        }
        endDirectionalShadowPass(gl);
    }
    const hdrTarget = ensureHdrPostTarget(engine);
    if (hdrTarget !== null)
        bindHdrPostTarget(gl, hdrTarget, engine.clearColor);
    else {
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        gl.viewport(0, 0, engine.canvas.width, engine.canvas.height);
        gl.enable(gl.DEPTH_TEST);
        gl.clearColor(engine.clearColor[0]!, engine.clearColor[1]!, engine.clearColor[2]!, engine.clearColor[3]!);
        gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    }
    gl.useProgram(program.program);
    gl.uniformMatrix4fv(program.viewProjectionLocation, false, engine.viewProjection);
    gl.uniform3f(program.cameraPositionLocation, engine.cameraPosition[0]!, engine.cameraPosition[1]!, engine.cameraPosition[2]!);
    gl.uniform3f(program.lightDirectionLocation, engine.lightDirection[0]!, engine.lightDirection[1]!, engine.lightDirection[2]!);
    gl.uniform1i(program.pointLightCountLocation, engine.pointLightCount);
    gl.uniform1f(program.directionalLightIntensityLocation, engine.directionalLightIntensity);
    gl.uniform4fv(program.pointPositionRangeLocation, engine.pointLightData, 0, 12);
    gl.uniform4fv(program.pointColorIntensityLocation, engine.pointLightData, 12, 12);
    gl.uniform3f(program.ambientSkyLocation, engine.ambientSky[0]!, engine.ambientSky[1]!, engine.ambientSky[2]!);
    gl.uniform3f(program.ambientGroundLocation, engine.ambientGround[0]!, engine.ambientGround[1]!, engine.ambientGround[2]!);
    gl.uniform3f(program.fogColorLocation, engine.fogColor[0]!, engine.fogColor[1]!, engine.fogColor[2]!);
    gl.uniform1f(program.fogDensityLocation, engine.fogDensity);
    gl.uniform1i(program.qualityTierLocation, engine.qualityTier);
    gl.uniform1i(program.outputLinearLocation, hdrTarget === null ? 0 : 1);
    gl.uniform1i(program.hasShadowLocation, shadowTarget === null ? 0 : 1);
    gl.uniform1f(program.shadowTexelLocation, shadowTarget === null ? 1 : 1 / shadowTarget.resolution);
    gl.uniformMatrix4fv(program.lightViewProjectionLocation, false, engine.shadowMatrix);
    gl.uniform1f(program.exposureLocation, engine.exposure);
    gl.uniform1i(program.baseColorLocation, 0);
    gl.uniform1i(program.metallicRoughnessLocation, 1);
    gl.uniform1i(program.normalLocation, 2);
    gl.uniform1i(program.occlusionLocation, 3);
    gl.uniform1i(program.emissiveLocation, 4);
    gl.uniform1i(program.shadowMapLocation, 5);
    gl.activeTexture(gl.TEXTURE5);
    gl.bindTexture(gl.TEXTURE_2D, shadowTarget?.texture ?? null);
    const timerBegun = engine.timerPool !== null && beginGpuTimer(gl, engine.timerPool);
    let triangles = 0;
    for (let pass = 0; pass < 2; pass += 1) {
        if (pass === 1 && engine.particleField !== null && engine.particleRenderer !== null && engine.particleInstances !== null) {
            const count = writeCosmeticParticleInstances(engine.particleField, engine.particleTick, engine.particleInstances);
            drawCosmeticParticleInstances(gl,
            engine.particleRenderer, engine.particleInstances, count, engine.viewProjection, engine.particleColor, engine.particleTranslation);
            gl.useProgram(program.program);
        }
        if (pass === 0) {
            gl.disable(gl.BLEND);
            gl.depthMask(true);
        }
        else {
            gl.enable(gl.BLEND);
            gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
            gl.depthMask(false);
        }
        const passCount = pass === 0 ? engine.materialPasses.opaqueCount : engine.materialPasses.blendCount;
        const passIndices = pass === 0 ? engine.materialPasses.opaque : engine.materialPasses.blend;
        for (let queueIndex = 0; queueIndex < passCount; queueIndex += 1) {
            const orderedIndex = pass === 0 ? engine.canonicalWork.indices[queueIndex]! : queueIndex;
            const instance = passIndices[orderedIndex]!, resource = engine.primitiveResources[engine.instancePrimitives[instance]!]!, mesh = resource.mesh;
            if (mesh?.vertexArray == null)
                continue;
            const material = resource.source.material >= 0 ? engine.asset.materials[resource.source.material]! : null;
            const overrideOffset = resource.source.material * 9;
            const hasOverride = resource.source.material >= 0 && Number.isFinite(engine.materialFactorOverrides[overrideOffset]);
            const baseTexture = material !== null && material.baseColorImage >= 0 ? engine.srgbTextures[material.baseColorImage] : engine.fallbackTexture;
            const mrTexture = material
                !== null && material.metallicRoughnessImage >= 0 ? engine.linearTextures[material.metallicRoughnessImage] : engine.fallbackTexture;
            const normalTexture = material !== null && material.normalImage >= 0 ? engine.linearTextures[material.normalImage] : engine.fallbackTexture;
            const occlusionTexture
            = material !== null && material.occlusionImage >= 0 ? engine.linearTextures[material.occlusionImage] : engine.fallbackTexture;
            const emissiveTexture = material !== null && material.emissiveImage >= 0 ? engine.srgbTextures[material.emissiveImage] : engine.fallbackTexture;
            if (baseTexture?.texture == null
                || mrTexture?.texture == null || normalTexture?.texture == null || occlusionTexture?.texture == null || emissiveTexture?.texture == null)
                continue;
            if (material?.doubleSided === true)
                gl.disable(gl.CULL_FACE);
            else
                gl.enable(gl.CULL_FACE);
            const nodeIndex = engine.instanceNodes[instance]!, palette = engine.jointPalettes[nodeIndex] ?? null;
            let rigidRun = 1;
            if (pass === 0 && palette === null)
                while (queueIndex + rigidRun < passCount) {
                    const nextWork = engine.canonicalWork.indices[queueIndex + rigidRun]!, nextInstance = passIndices[nextWork]!;
                    if (engine.instancePrimitives[nextInstance] !== engine.instancePrimitives[instance]
                        || engine.jointPalettes[engine.instanceNodes[nextInstance]!] !== null)
                        break;
                    rigidRun += 1;
                }
            gl.uniformMatrix4fv(program.modelLocation, false, engine.graph.worldMatrices, nodeIndex * 16, 16);
            gl.uniform1i(program.skinnedLocation, palette === null ? 0 : 1);
            gl.uniform1i(program.instancedLocation, rigidRun >= 4 ? 1 : 0);
            if (palette !== null)
                gl.uniformMatrix4fv(program.jointsLocation, false, palette.matrices);
            const color = material?.baseColorFactor, factors = engine.materialFactorOverrides;
            gl.uniform4f(program
                .baseColorFactorLocation, hasOverride ? factors[overrideOffset]! : color?.[0] ?? 1, hasOverride ? factors[overrideOffset + 1]! : color?.[1]
                ?? 1, hasOverride ? factors[overrideOffset + 2]! : color?.[2] ?? 1, hasOverride ? factors[overrideOffset + 3]! : color?.[3] ?? 1);
            gl.uniform1f(program.metallicFactorLocation, hasOverride ? factors[overrideOffset + 4]! : material?.metallicFactor ?? 1);
            gl.uniform1f(program.roughnessFactorLocation, hasOverride ? factors[overrideOffset + 5]! : material?.roughnessFactor ?? 1);
            gl.uniform1i(program.hasMetallicRoughnessLocation, material !== null && material.metallicRoughnessImage >= 0 ? 1 : 0);
            gl.uniform1i(program.hasNormalLocation, material !== null && material.normalImage >= 0 ? 1 : 0);
            gl.uniform1f(program.alphaCutoffLocation, material?.alphaMode === "MASK" ? material.alphaCutoff ?? .5 : -1);
            gl.uniform1f(program.normalScaleLocation, material?.normalScale ?? 1);
            gl.uniform1i(program.hasOcclusionLocation, material !== null && material.occlusionImage >= 0 ? 1 : 0);
            gl.uniform1f(program.occlusionStrengthLocation, material?.occlusionStrength ?? 1);
            gl.uniform1i(program.hasEmissiveLocation, material !== null && material.emissiveImage >= 0 ? 1 : 0);
            const emissive = material?.emissiveFactor;
            gl.uniform3f(program.emissiveFactorLocation, hasOverride ? factors[overrideOffset + 6]! : emissive?.[0]
                ?? 0, hasOverride ? factors[overrideOffset + 7]! : emissive?.[1] ?? 0, hasOverride ? factors[overrideOffset + 8]! : emissive?.[2] ?? 0);
            bindSubmissionTexture(gl, 0, baseTexture, submissionSampler(engine, material?.baseColorSampler ?? -1));
            bindSubmissionTexture(gl, 1, mrTexture, submissionSampler(engine, material?.metallicRoughnessSampler ?? -1));
            bindSubmissionTexture(gl, 2, normalTexture, submissionSampler(engine, material?.normalSampler ?? -1));
            bindSubmissionTexture(gl, 3, occlusionTexture, submissionSampler(engine, material?.occlusionSampler ?? -1));
            bindSubmissionTexture(gl, 4, emissiveTexture, submissionSampler(engine, material?.emissiveSampler ?? -1));
            gl.bindVertexArray(mesh.vertexArray);
            if (rigidRun >= 4) {
                if (engine.rigidInstanceBuffer?.buffer === null || engine.rigidInstanceBuffer === null)
                    throw new Error("rigid instance submission buffer is unavailable");
                for (let run = 0; run < rigidRun; run += 1) {
                    const runWork = engine.canonicalWork.indices[queueIndex + run]!, runInstance = passIndices[runWork]!;
                    const source = engine.instanceNodes[runInstance]! * 16;
                    for (let component = 0; component < 16; component += 1)
                        engine.rigidInstanceMatrices[run * 16 + component] = engine.graph.worldMatrices[source + component]!;
                }
                uploadRigidInstanceMatrices(gl, engine.rigidInstanceBuffer, engine.rigidInstanceMatrices, rigidRun);
                gl.bindVertexArray(mesh.vertexArray);
                gl.drawElementsInstanced(gl.TRIANGLES, mesh.indexCount, mesh.indexType, 0, rigidRun);
                queueIndex += rigidRun - 1;
                triangles += mesh.indexCount / 3 * rigidRun;
            }
            else {
                gl.drawElements(gl.TRIANGLES, mesh.indexCount, mesh.indexType, 0);
                triangles += mesh.indexCount / 3;
            }
        }
    }
    if (engine.selectedNode >= 0 && engine.outlineProgram !== null && engine.outlineProgram.program !== null) {
        const outline = engine.outlineProgram, widthScale = engine.canvas.clientWidth > 0 ? engine.canvas.width / engine.canvas.clientWidth : 1;
        const width = Math.max(1, Math.min(8, widthScale * 2));
        gl.disable(gl.BLEND);
        gl.disable(gl.CULL_FACE);
        gl.enable(gl.STENCIL_TEST);
        gl.depthMask(false);
        gl.depthFunc(gl.LEQUAL);
        gl.clear(gl.STENCIL_BUFFER_BIT);
        gl.useProgram(outline.program);
        gl.uniformMatrix4fv(outline.viewProjectionLocation, false, engine.viewProjection);
        gl.uniform2f(outline.viewportLocation, engine.canvas.width, engine.canvas.height);
        gl.uniform4f(outline.colorLocation, .08, .72, 1, 1);
        for (let stage = 0; stage < 2; stage += 1) {
            gl.uniform1f(outline.widthLocation, stage === 0 ? 0 : width);
            gl.stencilMask(stage === 0 ? 0xff : 0);
            gl.stencilFunc(stage === 0 ? gl.ALWAYS : gl.NOTEQUAL, 1, 0xff);
            gl.stencilOp(gl.KEEP, gl.KEEP, stage === 0 ? gl.REPLACE : gl.KEEP);
            gl.colorMask(stage !== 0, stage !== 0, stage !== 0, stage !== 0);
            for (let visible = 0; visible < engine.visibility.count; visible += 1) {
                const instance = engine.visibility.indices[visible]!;
                if (engine.instanceNodes[instance] !== engine.selectedNode)
                    continue;
                const resource = engine.primitiveResources[engine.instancePrimitives[instance]!]!, mesh = resource.mesh;
                if (mesh?.vertexArray === null || mesh === null)
                    continue;
                const node = engine.instanceNodes[instance]!;
                const palette = engine.jointPalettes[node] ?? null;
                gl.uniformMatrix4fv(outline.modelLocation, false, engine.graph.worldMatrices, node * 16, 16);
                gl.uniform1i(outline.skinnedLocation, palette === null ? 0 : 1);
                if (palette !== null)
                    gl.uniformMatrix4fv(outline.jointsLocation, false, palette.matrices);
                gl.bindVertexArray(mesh.vertexArray);
                gl.drawElements(gl.TRIANGLES, mesh.indexCount, mesh.indexType, 0);
            }
        }
        gl.colorMask(true, true, true, true);
        gl.stencilMask(0xff);
        gl.disable(gl.STENCIL_TEST);
        gl.depthFunc(gl.LESS);
        gl.enable(gl.CULL_FACE);
        gl.useProgram(program.program);
    }
    gl.depthMask(true);
    gl.disable(gl.BLEND);
    for (let unit = 0; unit < 6; unit += 1)
        gl.bindSampler(unit, null);
    if (hdrTarget !== null)
        resolveHdrPostTarget(gl, hdrTarget, engine.exposure);
    if (timerBegun && engine.timerPool !== null)
        endGpuTimer(gl, engine.timerPool);
    if (--engine.diagnosticCountdown <= 0) {
        calculateFrameStatistics(engine.history, engine.statistics);
        updateResolutionController(engine.resolutionController, engine.statistics[1]!, engine.lastGpuMs);
        const gpuText = Number.isFinite(engine.lastGpuMs) ? `${engine.lastGpuMs.toFixed(2)} ms GPU` : "GPU timer unavailable";
        const clipName = engine.activeAnimationClip >= 0 ? engine.asset.animations[engine.activeAnimationClip]!.name : "static";
        const animationText = engine.animationPlayer === null
            ? "static"
            : engine.animationPaused ? `${clipName} paused` : `${clipName} ${engine.animationSpeed.toFixed(1)}×`;
        const visibilityText = `${engine.visibility.count}/${engine.instanceNodes.length} visible`;
        const memoryText = `${(engine.gpuBytes / 1048576).toFixed(1)} MiB GPU est.`;
        const scaleText = `${(engine.resolutionController.scale * 100).toFixed(0)}% scale`;
        engine.diagnostics.textContent = `${animationText} • PBR tier ${engine.qualityTier} • ${visibilityText}`
            + ` • ${triangles.toLocaleString()} triangles • ${memoryText} • ${scaleText}`
            + ` • P95 ${engine.statistics[1]!.toFixed(2)} ms • ${gpuText}`;
        if (engine.animationPlayer !== null) {
            const normalized = (engine.animationTime % engine.animationPlayer.duration) / engine.animationPlayer.duration;
            if (engine.timeline !== null && document.activeElement !== engine.timeline)
                engine.timeline.value = String(normalized);
            if (engine.timeOutput !== null)
                engine.timeOutput.value = `${(normalized * engine.animationPlayer.duration).toFixed(2)} / ${engine.animationPlayer.duration.toFixed(2)} s`;
        }
        engine.diagnosticCountdown = 15;
    }
    output[0] = triangles;
    output[1] = engine.gpuBytes;
    return output;
}
