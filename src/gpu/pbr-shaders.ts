export const PBR_VERTEX_SHADER = `#version 300 es
precision highp float;layout(location
=0)in vec3 a_position;layout(location=1)in vec3 a_normal;layout(location=2)in vec2 a_uv;layout(location=3)in vec4 a_joints;layout(location
=4)in vec4 a_weights;layout(location=5)in vec4 a_instance0;layout(location=6)in vec4 a_instance1;layout(location=7)in vec4 a_instance2;
layout(location=8)in vec4 a_instance3;uniform mat4 u_viewProjection;uniform mat4 u_model;uniform bool u_skinned;uniform bool u_instanced;
uniform mat4 u_joints[96];out vec3 v_worldPosition;out vec3 v_normal;out vec2 v_uv;void main(){mat4 skin=mat4(1.0);if(u_skinned){uvec4 joints
=uvec4(a_joints);skin=a_weights.x*u_joints[joints.x]+a_weights.y*u_joints[joints.y]+a_weights.z*u_joints[joints.z]+a_weights.w*u_joints
[joints.w];}mat4 model=u_instanced?mat4(a_instance0,a_instance1,a_instance2,a_instance3):u_model;mat4 modelSkin=model*skin;vec4 world=modelSkin*vec4(a_position,
1.0);v_worldPosition=world.xyz;v_normal=transpose(inverse(mat3(modelSkin)))*a_normal;v_uv=a_uv;gl_Position=u_viewProjection*world;}`;
export const PBR_FRAGMENT_SHADER = `#version 300 es
precision highp float;precision highp sampler2DShadow;in vec3 v_worldPosition;in vec3 v_normal;in vec2 v_uv;
uniform vec3 u_cameraPosition;uniform vec3 u_lightDirection;uniform float u_directionalLightIntensity;
uniform int u_pointLightCount;uniform vec4 u_pointPositionRange[3];uniform vec4 u_pointColorIntensity[3];
uniform vec3 u_ambientSky;uniform vec3 u_ambientGround;
uniform vec3 u_fogColor;uniform float u_fogDensity;
uniform sampler2DShadow u_shadowMap;uniform mat4 u_lightViewProjection;uniform bool u_hasShadow;uniform float u_shadowTexel;
uniform vec4 u_baseColorFactor;uniform float u_metallicFactor;uniform float u_roughnessFactor;uniform float u_exposure;
uniform bool u_outputLinear;uniform bool u_hasMetallicRoughness;
uniform bool u_hasNormal;uniform int u_qualityTier;uniform sampler2D u_baseColor;uniform sampler2D u_metallicRoughness;
uniform sampler2D u_normal;uniform float u_alphaCutoff;uniform float u_normalScale;uniform bool u_hasOcclusion;uniform float u_occlusionStrength;
uniform sampler2D u_occlusion;uniform bool u_hasEmissive;uniform vec3 u_emissiveFactor;uniform sampler2D u_emissive;out vec4 outColor;
const float PI=3.14159265359;
vec3 encodeSrgb(vec3 value){
vec3 low=value*12.92;vec3 high=1.055*pow(max(value,vec3(0.0)),vec3(1.0/2.4))-0.055;return mix(low,high,step(vec3(0.0031308),value));}
vec3 surfaceNormal(){vec3 N=normalize(v_normal);if(u_qualityTier<2||!u_hasNormal)return N;
vec3 dp1=dFdx(v_worldPosition),dp2=dFdy(v_worldPosition);vec2 duv1=dFdx(v_uv),duv2=dFdy(v_uv);vec3 T=cross(dp2,N)*duv1.x+cross(N,
dp1)*duv2.x;vec3 B=cross(dp2,N)*duv1.y+cross(N,dp1)*duv2.y;float size=max(dot(T,T),dot(B,B));if(size<1e-12)return N;float inverse=inversesqrt(size);
vec3 mapped=texture(u_normal,v_uv).xyz*2.0-1.0;mapped.xy*=u_normalScale;mapped=normalize(mapped);return normalize(mat3(T*inverse,B*inverse,N)*mapped);}
float distributionGGX(float NdotH,float roughness){float a=roughness*roughness,a2=a*a,d=NdotH*NdotH*(a2-1.0)+1.0;return a2/max(PI*d*d,1e-6);}
float geometrySchlick(float NdotX,float roughness){float k=(roughness+1.0);k=k*k/8.0;return NdotX/max(NdotX*(1.0-k)+k,1e-6);}
vec3 fresnelSchlick(float HdotV,vec3 F0){return F0+(1.0-F0)*pow(1.0-HdotV,5.0);}
vec3 ambientHemisphere(vec3 normal){return mix(u_ambientGround,u_ambientSky,clamp(normal.y*0.5+0.5,0.0,1.0));}
vec3 applyFog(vec3 color){float distanceToCamera=length(u_cameraPosition-v_worldPosition);
float amount=1.0-exp(-u_fogDensity*distanceToCamera);return mix(color,u_fogColor,clamp(amount,0.0,1.0));}
float sunVisibility(vec3 normal,vec3 light){if(!u_hasShadow)return 1.0;vec4 clip=u_lightViewProjection*vec4(v_worldPosition,1.0);
vec3 projected=clip.xyz/clip.w*0.5+0.5;if(any(lessThan(projected,vec3(0.0)))||any(greaterThan(projected,vec3(1.0))))return 1.0;
float bias=max(0.00015,0.0012*(1.0-max(dot(normal,light),0.0)));if(u_qualityTier<=0)
return texture(u_shadowMap,vec3(projected.xy,projected.z-bias));float visibility=0.0;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++)
visibility+=texture(u_shadowMap,vec3(projected.xy+vec2(x,y)*u_shadowTexel,projected.z-bias));return visibility/9.0;}
void main(){vec4 base=texture(u_baseColor,
v_uv)*u_baseColorFactor;if(u_alphaCutoff>=0.0&&base.a<u_alphaCutoff)discard;vec3 geometricNormal=normalize(v_normal),L=normalize(-u_lightDirection);
float ao=u_hasOcclusion?mix(1.0,texture(u_occlusion,v_uv).r,u_occlusionStrength):1.0;vec3 emissive=u_emissiveFactor*(u_hasEmissive?
texture(u_emissive,v_uv).rgb:vec3(1.0));if(u_qualityTier<=0){float lambert=max(dot(geometricNormal,L),0.0)*sunVisibility(geometricNormal,L);
vec3 tierZero=base.rgb*(u_directionalLightIntensity*lambert+ambientHemisphere(geometricNormal)*ao)+emissive;
for(int i=0;i<3;i++){if(i>=u_pointLightCount)break;vec3 toPoint=u_pointPositionRange[i].xyz-v_worldPosition;
float pointD2=max(dot(toPoint,toPoint),1e-4),pointRange=u_pointPositionRange[i].w,pointX=pointD2/(pointRange*pointRange);
float pointCutoff=clamp(1.0-pointX*pointX,0.0,1.0);pointCutoff*=pointCutoff;vec3 pointL=toPoint*inversesqrt(pointD2);
tierZero+=base.rgb*u_pointColorIntensity[i].rgb*u_pointColorIntensity[i].w*pointCutoff/pointD2*max(dot(geometricNormal,pointL),0.0);}
tierZero=applyFog(tierZero);
if(u_outputLinear){outColor=vec4(tierZero,base.a);return;}tierZero*=u_exposure;
tierZero=tierZero/(tierZero+vec3(1.0));
outColor=vec4(encodeSrgb(tierZero),base.a);return;}
vec4 mr=u_hasMetallicRoughness?texture(u_metallicRoughness,v_uv):vec4(1.0);float metallic
=clamp(mr.b*u_metallicFactor,0.0,1.0),roughness=clamp(mr.g*u_roughnessFactor,0.045,1.0);vec3 N=surfaceNormal(),V=normalize(u_cameraPosition
-v_worldPosition),H=normalize(V+L);float NdotL=max(dot(N,L),0.0),NdotV=max(dot(N,V),0.0),NdotH=max(dot(N,H),0.0),HdotV=max(dot(H,
V),0.0);float directionalVisibility=sunVisibility(N,L);vec3 F0=mix(vec3(0.04),base.rgb,metallic),F=fresnelSchlick(HdotV,F0);
float D=distributionGGX(NdotH,roughness),G=geometrySchlick(NdotV,
roughness)*geometrySchlick(NdotL,roughness);vec3 specular=D*G*F/max(4.0*NdotV*NdotL,1e-5),diffuse=(1.0-F)*(1.0-metallic)*base.rgb/PI;vec3 linear
=(diffuse+specular)*NdotL*directionalVisibility*u_directionalLightIntensity+base.rgb*ambientHemisphere(N)*ao+emissive;
for(int i=0;i<3;i++){if(i>=u_pointLightCount)break;vec3 toLight=u_pointPositionRange[i].xyz-v_worldPosition;
float d2=max(dot(toLight,toLight),1e-4),range=u_pointPositionRange[i].w,x=d2/(range*range),cutoff=clamp(1.0-x*x,0.0,1.0);
cutoff*=cutoff;vec3 PL=toLight*inversesqrt(d2),PH=normalize(V+PL);float pNoL=max(dot(N,PL),0.0),pNoH=max(dot(N,PH),0.0),pHoV=max(dot(PH,V),0.0);
vec3 pF=fresnelSchlick(pHoV,F0);float pD=distributionGGX(pNoH,roughness),pG=geometrySchlick(NdotV,roughness)*geometrySchlick(pNoL,roughness);
vec3 pSpec=pD*pG*pF/max(4.0*NdotV*pNoL,1e-5),pDiff=(1.0-pF)*(1.0-metallic)*base.rgb/PI;
linear+=(pDiff+pSpec)*u_pointColorIntensity[i].rgb*u_pointColorIntensity[i].w*cutoff/d2*pNoL;}
linear=applyFog(linear);if(u_outputLinear){outColor=vec4(linear,base.a);return;}linear*=u_exposure;linear=linear/(linear+vec3(1.0));
outColor=vec4(encodeSrgb(linear),base.a);}`;
