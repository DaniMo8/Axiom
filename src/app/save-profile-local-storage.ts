import { copyProfileStorageRecords,
replaceProfileStorageRecords, type SaveProfileAuthority, type SaveProfileStorageRecord } from "../game-data/save-profile-authority.ts";
export interface SaveProfileKeyValueStorage {
    getItem(key: string): string | null;
    setItem(key: string, value: string): void;
}
const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
const keyPattern = /^axiom\.save\.[a-z][a-z0-9.-]{0,63}$/u, maximumCharacters = 5000000;
function encode(bytes: Uint8Array): string {
    let output = "";
    for (let index = 0; index < bytes.length; index += 3) {
        const a = bytes[index]!, b = bytes[index + 1], c = bytes[index + 2], word = a << 16 | (b ?? 0) << 8 | (c ?? 0);
        output += alphabet[word >>> 18 & 63]! + alphabet[word >>> 12 & 63]!
            + (b === undefined ? "=" : alphabet[word >>> 6 & 63]!) + (c === undefined ? "=" : alphabet[word & 63]!);
    }
    return output;
}
function decode(text: string): Uint8Array {
    if (text.length % 4 !== 0 || !/^[A-Za-z0-9+/]*={0,2}$/u.test(text))
        throw new TypeError("save profile storage bytes are invalid");
    const bytes: number[] = [];
    for (let index = 0; index < text.length; index += 4) {
        const chars = text.slice(index, index + 4), values = [...chars].map(char => char === "=" ? 0 : alphabet.indexOf(char));
        if (values.some(value => value < 0))
            throw new TypeError("save profile storage bytes are invalid");
        const word = values[0]! << 18
            | values[1]! << 12 | values[2]! << 6 | values[3]!;
        bytes.push(word >>> 16 & 255);
        if (chars[2] !== "=")
            bytes.push(word >>> 8 & 255);
        if (chars[3] !== "=")
            bytes.push(word & 255);
    }
    return Uint8Array.from(bytes);
}
function storage(owner: SaveProfileKeyValueStorage, key: string): void {
    if (owner === null || typeof owner !== "object"
        || typeof owner.getItem !== "function" || typeof owner.setItem !== "function" || !keyPattern.test(key))
        throw new TypeError("save profile local storage input is invalid");
}
/** AX-SLS-001 */
export function persistProfilesToLocalStorage(owner: SaveProfileAuthority, target: SaveProfileKeyValueStorage, key: string): number {
    storage(target, key);
    const text = JSON.stringify(copyProfileStorageRecords(owner)
        .map(record => ({ ...record, bytes: encode(record.bytes) })));
    if (text.length > maximumCharacters)
        throw new RangeError("save profile local storage budget is exceeded");
    target.setItem(key, text);
    return text.length;
}
/** AX-SLS-002 */
export async function restoreProfilesFromLocalStorage(owner: SaveProfileAuthority, target: SaveProfileKeyValueStorage, key: string): Promise<boolean> {
    storage(target, key);
    const text = target.getItem(key);
    if (text === null)
        return false;
    if (text.length < 2 || text.length > maximumCharacters)
        throw new RangeError("save profile local storage budget is exceeded");
    const parsed = JSON.parse(text) as unknown;
    if (!Array.isArray(parsed))
        throw new TypeError("save profile local storage payload is invalid");
    const records = Object.freeze(parsed.map(value => {
        if (typeof value !== "object" || value === null || Array.isArray(value))
            throw new TypeError("save profile local storage record is invalid");
        const record = value as Record<string, unknown>;
        return Object.freeze({ id: record["id"], revision: record["revision"], schemaVersion: record["schemaVersion"],
            savedAtMs: record["savedAtMs"], byteLength: record["byteLength"], digest: record["digest"],
            bytes: decode(record["bytes"] as string) }) as SaveProfileStorageRecord;
    }));
    await replaceProfileStorageRecords(owner, records);
    return true;
}
