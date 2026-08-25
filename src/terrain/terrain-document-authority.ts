export type TerrainDocumentOperation = "import" | "erosion" | "hole" | "water" | "foliage" | "biome-material";
export interface TerrainDocumentCommand {
    readonly operation: TerrainDocumentOperation;
    readonly x: number;
    readonly z: number;
    readonly radius: number;
    readonly strength: number;
    readonly value: string;
    readonly lod: number;
}
export interface TerrainDocument {
    readonly version: 1;
    readonly source: string;
    readonly commands: readonly TerrainDocumentCommand[];
}
export interface TerrainDocumentReceipt {
    readonly generation: number;
    readonly operation: TerrainDocumentOperation;
    readonly dirtyChunks: readonly string[];
    readonly minimumLod: number;
    readonly productHash: number;
}
const operations = ["import", "erosion", "hole", "water", "foliage", "biome-material"];
/** AX-TER-037 */
export function compileTerrainDocument(value: TerrainDocument): TerrainDocument {
    if (!Object.isFrozen(value) || value.version !== 1
        || typeof value.source !== "string" || value.source.length < 1 || value.source.length > 4096 || !Object.isFrozen(value.commands)
        || value.commands.length > 65536)
        throw new RangeError("terrain document is invalid");
    const commands = value.commands.map(command => {
        if (!Object.isFrozen(command) || !operations.includes(command.operation)
            || !Number.isSafeInteger(command.x) || !Number.isSafeInteger(command.z) || Math.abs(command.x) > 1000000 || Math.abs(command.z) > 1000000
            || !Number.isSafeInteger(command.radius) || command.radius < 0 || command.radius > 4096 || !Number.isFinite(command.strength)
            || Math.abs(command.strength) > 1000000 || typeof command.value !== "string" || command.value.length > 1024
            || !Number.isSafeInteger(command.lod) || command.lod < 0 || command.lod > 16)
            throw new RangeError("terrain document command is invalid");
        return Object.freeze({ ...command });
    });
    return Object.freeze({ version: 1 as const, source: value.source, commands: Object.freeze(commands) });
}
/** AX-TER-038 */
export function applyTerrainDocumentCommand(document: TerrainDocument, command: TerrainDocumentCommand): Readonly<{
    document: TerrainDocument;
    receipt: TerrainDocumentReceipt;
}> {
    const current = compileTerrainDocument(document), candidate = compileTerrainDocument(Object.freeze({ ...current,
        commands: Object.freeze([...current.commands, command]) })),
        size = 32 << command.lod, minX = Math.floor((command.x - command.radius) / size), maxX = Math.floor((command.x + command.radius) / size),
        minZ = Math.floor((command.z - command.radius) / size), maxZ = Math.floor((command.z + command.radius) / size), dirty: string[] = [];
    let hash = 2166136261;
    for (let z = minZ; z <= maxZ; z += 1)
        for (let x = minX; x <= maxX; x += 1) {
            const key = `${command.lod}:${x}:${z}`;
            dirty.push(key);
            for (const unit of key)
                hash = Math.imul(hash ^ unit.charCodeAt(0), 16777619) >>> 0;
        }
    return Object.freeze({ document: candidate, receipt: Object.freeze({ generation: candidate.commands.length, operation: command.operation,
            dirtyChunks: Object.freeze(dirty), minimumLod: command.lod, productHash: hash }) });
}
/** AX-TER-039 */
export function encodeTerrainDocument(document: TerrainDocument): Uint8Array {
    return new TextEncoder().encode(JSON.stringify(compileTerrainDocument(document)));
}
/** AX-TER-040 */
export function decodeTerrainDocument(bytes: Uint8Array): TerrainDocument {
    if (!(bytes instanceof Uint8Array) || bytes.length < 2 || bytes.length > 33554432)
        throw new RangeError("terrain document bytes are invalid");
    let value: unknown;
    try {
        value = JSON.parse(new TextDecoder().decode(bytes));
    }
    catch {
        throw new SyntaxError("terrain document encoding is invalid");
    }
    const draft = value as TerrainDocument;
    return compileTerrainDocument(Object.freeze({ ...draft, commands: Object.freeze(draft.commands.map(command => Object.freeze(command))) }));
}
