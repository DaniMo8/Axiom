import { loadGlbScene } from "../dist/src/assets/glb-scene.js";
import { createEdgeCollapsedSceneLod } from "../dist/src/assets/scene-lod.js";
import { createGpuTimerPool, beginGpuTimer, endGpuTimer, resolveGpuTimer, destroyGpuTimerPool } from "../dist/src/diagnostics/gpu-timer.js";
import { createPbrProgram, destroyPbrProgram } from "../dist/src/gpu/pbr-resources.js";
import { createSceneIndexedMesh } from "../dist/src/gpu/textured-resources.js";
import { createLinearTextureFromSource, createSrgbTexture2D, createSrgbTextureFromSource, destroyTexture2D } from "../dist/src/gpu/texture2d.js";
import { destroyIndexedMesh } from "../dist/src/gpu/webgl-resources.js";
import { mat4LookAt, mat4Multiply, mat4Perspective } from "../dist/src/math/mat4.js";
import { writeOrbitCamera } from "../dist/src/scene/orbit-camera.js";

const canvas=document.querySelector("#surface"),output=document.querySelector("#result"),gl=canvas.getContext("webgl2");
if(gl===null)throw new Error("WebGL2 unavailable");
const loaded=await loadGlbScene("../test.glb"),scene=createEdgeCollapsedSceneLod(loaded,.6,4,.98,.08,.015,.25);
let nodeIndex=-1,primitive=null;
for(let index=0;index<scene.nodes.length&&primitive===null;index+=1){const meshIndex=scene.nodes[index].mesh;if(meshIndex>=0){nodeIndex=index;primitive=scene.meshes[meshIndex].primitives[0]??null;}}
if(primitive===null||nodeIndex<0)throw new Error("benchmark primitive unavailable");
const material=primitive.material>=0?scene.materials[primitive.material]:null,mesh=createSceneIndexedMesh(gl,primitive.vertices,primitive.indices),program=createPbrProgram(gl);
const fallback=createSrgbTexture2D(gl,1,1,new Uint8Array([255,255,255,255]));
const makeTexture=(imageIndex,srgb)=>{if(imageIndex<0)return fallback;const source=scene.decodedImages[imageIndex];return srgb?createSrgbTextureFromSource(gl,source.width,source.height,source):createLinearTextureFromSource(gl,source.width,source.height,source);};
const baseTexture=makeTexture(material?.baseColorImage??-1,true),mrTexture=makeTexture(material?.metallicRoughnessImage??-1,false),normalTexture=makeTexture(material?.normalImage??-1,false);
const projection=new Float32Array(16),view=new Float32Array(16),viewProjection=new Float32Array(16),camera=new Float32Array(3),target=new Float32Array(3),up=new Float32Array([0,1,0]);
writeOrbitCamera(camera,target,.55,.2,3.2);mat4Perspective(projection,Math.PI/3,canvas.width/canvas.height,.05,100);mat4LookAt(view,camera,target,up);mat4Multiply(viewProjection,projection,view);
const percentile=(values,fraction)=>{const sorted=values.slice().sort((a,b)=>a-b);return sorted.length===0?Number.NaN:sorted[Math.floor((sorted.length-1)*fraction)];};
const draw=(tier,timer)=>{gl.viewport(0,0,canvas.width,canvas.height);gl.enable(gl.DEPTH_TEST);gl.clearColor(.018,.028,.052,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.useProgram(program.program);gl.uniformMatrix4fv(program.viewProjectionLocation,false,viewProjection);gl.uniformMatrix4fv(program.modelLocation,false,scene.nodes[nodeIndex].localMatrix);gl.uniform3f(program.cameraPositionLocation,camera[0],camera[1],camera[2]);gl.uniform3f(program.lightDirectionLocation,.4,-1,.35);const color=material?.baseColorFactor;gl.uniform4f(program.baseColorFactorLocation,color?.[0]??1,color?.[1]??1,color?.[2]??1,color?.[3]??1);gl.uniform1f(program.metallicFactorLocation,material?.metallicFactor??1);gl.uniform1f(program.roughnessFactorLocation,material?.roughnessFactor??1);gl.uniform1i(program.hasMetallicRoughnessLocation,material!==null&&material.metallicRoughnessImage>=0?1:0);gl.uniform1i(program.hasNormalLocation,material!==null&&material.normalImage>=0?1:0);gl.uniform1i(program.qualityTierLocation,tier);gl.uniform1i(program.baseColorLocation,0);gl.uniform1i(program.metallicRoughnessLocation,1);gl.uniform1i(program.normalLocation,2);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,baseTexture.texture);gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,mrTexture.texture);gl.activeTexture(gl.TEXTURE2);gl.bindTexture(gl.TEXTURE_2D,normalTexture.texture);const begun=timer!==null&&beginGpuTimer(gl,timer);gl.bindVertexArray(mesh.vertexArray);gl.drawElements(gl.TRIANGLES,mesh.indexCount,mesh.indexType,0);if(begun)endGpuTimer(gl,timer);};
const measureTier=async(tier,run)=>{const timer=createGpuTimerPool(gl,8),gpu=[],frames=[];let count=0,previous=NaN;while(count<480&&gpu.length<240){const now=await new Promise(requestAnimationFrame);const value=timer===null?Number.NaN:resolveGpuTimer(gl,timer);if(count>=120&&Number.isFinite(value))gpu.push(value);if(count>=120&&Number.isFinite(previous))frames.push(now-previous);previous=now;draw(tier,timer);count+=1;}if(timer!==null)destroyGpuTimerPool(gl,timer);return{tier,run,frames:frames.length,gpuSamples:gpu.length,frameP50:percentile(frames,.5),frameP95:percentile(frames,.95),frameP99:percentile(frames,.99),frameMax:percentile(frames,1),gpuP50:percentile(gpu,.5),gpuP95:percentile(gpu,.95),gpuP99:percentile(gpu,.99),gpuMax:percentile(gpu,1)};};
const results=[],order=[2,0,1,1,0,2];for(let run=0;run<order.length;run+=1){const tier=order[run];output.textContent=`measuring run ${run+1}/${order.length}, tier ${tier}`;results.push(await measureTier(tier,run));}
output.textContent=JSON.stringify({resolution:[canvas.width,canvas.height],triangles:mesh.indexCount/3,results},null,2);
for(const owner of new Set([baseTexture,mrTexture,normalTexture,fallback]))destroyTexture2D(gl,owner);destroyIndexedMesh(gl,mesh);destroyPbrProgram(gl,program);for(const image of scene.decodedImages)image.close?.();
