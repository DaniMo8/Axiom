import { compileShader, linkProgram } from "./webgl-resources.ts";
const OUTLINE_VERTEX = `#version 300 es
precision highp float;layout(location=0)in vec3 a_position;layout(location=1)in vec3 a_normal;layout(location=3)in vec4 a_joints;
layout(location=4)in vec4 a_weights;uniform mat4 u_viewProjection;uniform mat4 u_model;uniform bool u_skinned;uniform mat4 u_joints[96];
uniform vec2 u_viewport;uniform float u_width;void main(){mat4 skin=mat4(1.0);if(u_skinned){uvec4 joints=uvec4(a_joints);
skin=a_weights.x*u_joints[joints.x]+a_weights.y*u_joints[joints.y]+a_weights.z*u_joints[joints.z]+a_weights.w*u_joints[joints.w];}
mat4 modelSkin=u_model*skin;vec4 world=modelSkin*vec4(a_position,1.0);vec3 normal=normalize(transpose(inverse(mat3(modelSkin)))*a_normal);
vec4 clip=u_viewProjection*world;vec4 tip=u_viewProjection*vec4(world.xyz+normal,1.0);vec2 delta=tip.xy/max(abs(tip.w),1e-6)-clip.xy/max(abs(clip.w),1e-6);
vec2 pixel=delta*u_viewport;float lengthSquared=dot(pixel,pixel);if(lengthSquared>1e-12){vec2 offset=pixel*inversesqrt(lengthSquared)*2.0*u_width/u_viewport;
clip.xy+=offset*clip.w;}gl_Position=clip;}`;
const OUTLINE_FRAGMENT = `#version 300 es
precision mediump float;uniform vec4 u_color;out vec4 outColor;void main(){outColor=u_color;}`;
export interface SelectionOutlineProgram {
    program: WebGLProgram | null;
    readonly viewProjectionLocation: WebGLUniformLocation;
    readonly modelLocation: WebGLUniformLocation;
    readonly skinnedLocation: WebGLUniformLocation;
    readonly jointsLocation: WebGLUniformLocation;
    readonly viewportLocation: WebGLUniformLocation;
    readonly widthLocation: WebGLUniformLocation;
    readonly colorLocation: WebGLUniformLocation;
}
function selectionOutlineLocation(gl: WebGL2RenderingContext, program: WebGLProgram, name: string): WebGLUniformLocation {
    const location = gl.getUniformLocation(program, name);
    if (location === null)
        throw new Error(`outline program is missing ${name}`);
    return location;
}
/** AX-GPU-029 */
export function createSelectionOutlineProgram(gl: WebGL2RenderingContext): SelectionOutlineProgram {
    let vertex: WebGLShader | null = null, fragment: WebGLShader | null = null, program: WebGLProgram | null = null;
    try {
        vertex = compileShader(gl, gl.VERTEX_SHADER, OUTLINE_VERTEX);
        fragment = compileShader(gl, gl.FRAGMENT_SHADER, OUTLINE_FRAGMENT);
        program = linkProgram(gl, vertex, fragment);
        return { program, viewProjectionLocation: selectionOutlineLocation(gl, program, "u_viewProjection"),
            modelLocation: selectionOutlineLocation(gl, program, "u_model"), skinnedLocation: selectionOutlineLocation(gl, program, "u_skinned"),
            jointsLocation: selectionOutlineLocation(gl, program, "u_joints[0]"), viewportLocation: selectionOutlineLocation(gl, program, "u_viewport"),
            widthLocation: selectionOutlineLocation(gl, program, "u_width"), colorLocation: selectionOutlineLocation(gl, program, "u_color") };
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
/** AX-GPU-030 */
export function destroySelectionOutlineProgram(gl: WebGL2RenderingContext, owner: SelectionOutlineProgram): void {
    if (owner.program !== null) {
        gl.deleteProgram(owner.program);
        owner.program = null;
    }
}
