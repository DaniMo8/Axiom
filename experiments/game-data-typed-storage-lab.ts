export interface TypedGameDataStorageResult {
    readonly owners: number;
    readonly definitions: number;
    readonly updates: number;
    readonly typedBytes: number;
    readonly modeledMapBytes: number;
    readonly byteReduction: number;
    readonly checksum: number;
    readonly writeMilliseconds: number;
    readonly readMilliseconds: number;
    readonly adopted: boolean;
}
/** M24 typed-layout experiment; never imported by production. */
export function measureTypedGameDataStorage(owners = 10000, definitions = 32, updates = 100000): TypedGameDataStorageResult {
    if (!Number.isSafeInteger(owners) || owners < 1 || owners > 100000 || !Number.isSafeInteger(definitions)
        || definitions < 1 || definitions > 65535 || !Number.isSafeInteger(updates) || updates < 1 || updates > 1000000)
        throw new RangeError("typed game-data experiment limits are invalid");
    const valueCount = owners * definitions;
    if (!Number.isSafeInteger(valueCount) || valueCount > 16777216)
        throw new RangeError("typed game-data value ceiling is exceeded");
    const base = new Float64Array(valueCount), current = new Float64Array(valueCount), generations = new Uint32Array(owners), live = new Uint8Array(owners);
    generations.fill(1);
    live.fill(1);
    let random = 0x9e3779b9;
    const next = (): number => { random ^= random << 13; random ^= random >>> 17; random ^= random << 5; return random >>> 0; };
    const writeStarted = performance.now();
    for (let update = 0; update < updates; update += 1) {
        const owner = next() % owners, definition = next() % definitions, offset = owner * definitions + definition;
        const value = (update % 1001) / 10;
        base[offset] = value;
        current[offset] = value;
    }
    const writeMilliseconds = performance.now() - writeStarted;
    random = 0x9e3779b9;
    let checksum = 0;
    const readStarted = performance.now();
    for (let update = 0; update < updates; update += 1) {
        const owner = next() % owners, definition = next() % definitions;
        checksum += current[owner * definitions + definition]!;
    }
    const readMilliseconds = performance.now() - readStarted, typedBytes = base.byteLength + current.byteLength + generations.byteLength + live.byteLength;
    const modeledMapBytes = valueCount * 2 * 48 + owners * 8, byteReduction = 1 - typedBytes / modeledMapBytes;
    return Object.freeze({ owners, definitions, updates, typedBytes, modeledMapBytes, byteReduction, checksum,
        writeMilliseconds, readMilliseconds, adopted: byteReduction >= .7 && writeMilliseconds <= 50 && readMilliseconds <= 50 });
}
