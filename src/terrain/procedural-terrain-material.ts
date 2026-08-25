export interface ProceduralTerrainMaterialDefinition {
    readonly roughness: number;
    readonly metallic: number;
    readonly normalStrength: number;
    readonly tint: readonly [
        number,
        number,
        number
    ];
}
export interface ProceduralTerrainMaterial {
    readonly closed: boolean;
}
export interface ProceduralTerrainMaterialBakeReceipt {
    readonly resolution: number;
    readonly lod: number;
    readonly pixelCount: number;
    readonly byteLength: number;
    readonly roughness: number;
    readonly metallic: number;
}
const states = new WeakMap<ProceduralTerrainMaterial, ProceduralTerrainMaterialDefinition>();
/** AX-TER-041 */
export function compileProceduralTerrainMaterial(definition: ProceduralTerrainMaterialDefinition): ProceduralTerrainMaterial {
    if (!Object.isFrozen(definition) || !Object.isFrozen(definition.tint) || definition.tint.length !== 3
        || !Number.isFinite(definition.roughness) || definition.roughness < 0 || definition.roughness > 1
        || !Number.isFinite(definition.metallic) || definition.metallic < 0 || definition.metallic > 1
        || !Number.isFinite(definition.normalStrength) || definition.normalStrength < 0 || definition.normalStrength > 4
        || definition.tint.some(value => !Number.isInteger(value) || value < 0 || value > 255))
        throw new RangeError("Procedural terrain material definition is invalid");
    const owned = Object.freeze({ ...definition, tint: Object.freeze([...definition.tint]) as readonly [
            number,
            number,
            number
        ] });
    let owner: ProceduralTerrainMaterial;
    owner = Object.freeze(Object.defineProperty({}, "closed", { enumerable: true,
        get: () => !states.has(owner) })) as ProceduralTerrainMaterial;
    states.set(owner, owned);
    return owner;
}
/** AX-TER-042 */
export function bakeProceduralTerrainMaterial(owner: ProceduralTerrainMaterial,
resolution: number, lod: number, baseColor: Uint8Array, orm: Uint8Array, normal: Uint8Array): ProceduralTerrainMaterialBakeReceipt {
    const definition = states.get(owner), length = resolution * resolution * 4;
    if (definition === undefined || !Number.isInteger(resolution) || resolution < 16 || resolution > 1024
        || (resolution & (resolution - 1)) !== 0 || !Number.isInteger(lod) || lod < 0 || lod > 6
        || baseColor.length !== length || orm.length !== length || normal.length !== length)
        throw new RangeError("Procedural terrain material bake is invalid");
    const roughness = Math.round(definition
        .roughness * 255), metallic = Math.round(definition.metallic * 255), normalOffset = Math.round(Math.min(1, definition.normalStrength / 4) * 31);
    for (let offset = 0; offset < length; offset += 4) {
        baseColor[offset] = definition.tint[0];
        baseColor[offset + 1] = definition.tint[1];
        baseColor[offset + 2] = definition.tint[2];
        baseColor[offset + 3] = 255;
        orm[offset] = 255;
        orm[offset + 1] = roughness;
        orm[offset + 2] = metallic;
        orm[offset + 3] = 255;
        const pixel = offset / 4, xSign = pixel % 2 === 0 ? 1 : -1, ySign = Math.floor(pixel / resolution) % 2 === 0 ? 1 : -1;
        normal[offset] = 128 + xSign * normalOffset;
        normal[offset + 1] = 128 + ySign * normalOffset;
        normal[offset + 2] = 255;
        normal[offset + 3] = 255;
    }
    return Object.freeze({ resolution, lod, pixelCount: resolution * resolution, byteLength: length * 3,
        roughness: definition.roughness, metallic: definition.metallic });
}
/** AX-TER-043 */
export function copyProceduralTerrainMaterialDefinition(owner: ProceduralTerrainMaterial): ProceduralTerrainMaterialDefinition {
    const definition = states.get(owner);
    if (definition === undefined)
        throw new TypeError("Procedural terrain material is unavailable");
    return Object.freeze({ ...definition, tint: Object.freeze([...definition.tint]) as readonly [
            number,
            number,
            number
        ] });
}
/** AX-TER-044 */
export function destroyProceduralTerrainMaterial(owner: ProceduralTerrainMaterial): void {
    if (!Object.isFrozen(owner))
        throw new TypeError("Procedural terrain material is foreign");
    states.delete(owner);
}
