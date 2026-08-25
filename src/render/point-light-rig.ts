export interface ScenePointLightDefinition {
    readonly position: readonly [
        number,
        number,
        number
    ];
    readonly colorSrgb: readonly [
        number,
        number,
        number
    ];
    readonly intensityCandela: number;
    readonly range: number;
}
function linearSrgb(value: number): number {
    return value <= .04045 ? value / 12.92 : ((value + .055) / 1.055) ** 2.4;
}
/** AX-LGT-001 */
export function writePointLightRig(output: Float32Array, lights: readonly ScenePointLightDefinition[]): Float32Array {
    if (!(output instanceof Float32Array) || output.length !== 24 || !Array.isArray(lights) || lights.length > 3)
        throw new RangeError("point-light rig shape is invalid");
    const packed = new Float32Array(24);
    for (let index = 0; index < lights.length; index += 1) {
        const light = lights[index];
        if (light === null || typeof light !== "object" || !Object.isFrozen(light)
            || JSON.stringify(Object.keys(light).sort()) !== '["colorSrgb","intensityCandela","position","range"]'
            || !Array.isArray(light.position) || light.position.length !== 3 || !Array.isArray(light.colorSrgb) || light.colorSrgb.length !== 3
            || !light.position.every((value: number) => Number.isFinite(value) && Math.abs(value) <= 1e9)
            || !light.colorSrgb.every((value: number) => Number.isFinite(value) && value >= 0 && value <= 1)
            || !Number.isFinite(light.intensityCandela) || light.intensityCandela < 0 || light.intensityCandela > 1e7
            || !Number.isFinite(light.range) || light.range <= 0 || light.range > 1e6)
            throw new RangeError("point-light definition is invalid");
        const offset = index * 4, colorOffset = 12 + offset;
        for (let axis = 0; axis < 3; axis += 1) {
            packed[offset + axis] = Math.fround(Object.is(light.position[axis], -0) ? 0 : light.position[axis]!);
            packed[colorOffset + axis] = Math.fround(linearSrgb(light.colorSrgb[axis]!));
        }
        packed[offset + 3] = Math.fround(light.range);
        packed[colorOffset + 3] = Math.fround(light.intensityCandela);
    }
    output.set(packed);
    return output;
}
/** AX-LGT-002 */
export function writeOrbitPointLightRig(output:
Float32Array, centerX: number, centerY: number, centerZ: number, radius: number, elapsedSeconds: number, reducedMotion: boolean): Float32Array {
    if (!(output instanceof Float32Array) || output.length !== 24 || ![centerX, centerY, centerZ, radius, elapsedSeconds].every(Number.isFinite)
        || [centerX, centerY, centerZ].some(value => Math.abs(value) > 1e9) || radius <= 0 || radius > 1e6
        || Math.abs(elapsedSeconds) > 1e12 || typeof reducedMotion !== "boolean")
        throw new RangeError("orbit point-light inputs are invalid");
    const time = reducedMotion ? 0 : elapsedSeconds, colors = [[1, .48, .16], [.16, .72, 1]] as const;
    const lights = [];
    for (let index = 0; index < 2; index += 1) {
        const phase = time * Math.PI * 2 / 23 + index * Math.PI, orbit = radius * (index === 0 ? 1 : 1.12);
        lights.push(Object.freeze({ position: Object.freeze([centerX + Math.cos(phase) * orbit,
                centerY + Math.sin(phase * .73) * radius * .58, centerZ + Math.sin(phase) * orbit]) as readonly [
                number,
                number,
                number
            ],
            colorSrgb: Object.freeze(colors[index]) as readonly [
                number,
                number,
                number
            ], intensityCandela: index === 0 ? 24 : 20,
            range: radius * 3.2 }));
    }
    return writePointLightRig(output, Object.freeze(lights));
}
