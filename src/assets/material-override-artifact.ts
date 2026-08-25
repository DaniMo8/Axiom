import { canonicalizeProjectValue, decodeCanonicalProjectValue } from "../project/project-canonical.ts";
export interface MaterialFactorOverrideRecord {
    readonly materialIndex: number;
    readonly baseColor: readonly [
        number,
        number,
        number,
        number
    ];
    readonly metallic: number;
    readonly roughness: number;
    readonly emissive: readonly [
        number,
        number,
        number
    ];
}
export interface MaterialOverrideArtifact {
    readonly sourceName: string;
    readonly records: readonly MaterialFactorOverrideRecord[];
}
const limits = { maximumDepth: 8, maximumNodes: 8192, maximumStringCodeUnits: 262144, maximumOutputBytes: 1048576 } as const;
function ownArtifact(value: MaterialOverrideArtifact): MaterialOverrideArtifact {
    if (typeof value !== "object" || value === null || !Object.isFrozen(value) || typeof value.sourceName !== "string"
        || value.sourceName !== value.sourceName.normalize("NFC") || value.sourceName.trim() !== value.sourceName
        || Array.from(value.sourceName).length < 1 || Array.from(value.sourceName).length > 255
        || /[\u0000-\u001f\u007f-\u009f]/u.test(value.sourceName) || !Array.isArray(value.records)
        || !Object.isFrozen(value.records) || value.records.length > 4096)
        throw new RangeError("material override artifact is invalid");
    let prior = -1;
    return Object.freeze({ sourceName: value.sourceName, records: Object.freeze(value.records.map(record => {
            if (!Object.isFrozen(record) || !Number.isInteger(record.materialIndex) || record.materialIndex <= prior
                || record.materialIndex > 4095 || !Array.isArray(record.baseColor) || record.baseColor.length !== 4
                || record.baseColor.some((item: number) => !Number.isFinite(item) || item < 0 || item > 1)
                || !Number.isFinite(record.metallic) || record.metallic < 0 || record.metallic > 1
                || !Number.isFinite(record.roughness) || record.roughness < 0 || record.roughness > 1
                || !Array.isArray(record.emissive) || record.emissive.length !== 3
                || record.emissive.some((item: number) => !Number.isFinite(item) || item < 0 || item > 100))
                throw new RangeError("material override record is invalid");
            prior = record.materialIndex;
            return Object.freeze({ materialIndex: record.materialIndex,
                baseColor: Object.freeze([...record.baseColor]) as readonly [
                    number,
                    number,
                    number,
                    number
                ],
                metallic: record.metallic, roughness: record.roughness,
                emissive: Object.freeze([...record.emissive]) as readonly [
                    number,
                    number,
                    number
                ] });
        })) });
}
/** AX-ADB-060 */
export function encodeMaterialOverrideArtifact(value: MaterialOverrideArtifact): Uint8Array {
    return new TextEncoder().encode(canonicalizeProjectValue(Object.freeze({ format: "AXMATOVR1", ...ownArtifact(value) }), limits));
}
/** AX-ADB-061 */
export function decodeMaterialOverrideArtifact(bytes: Uint8Array): MaterialOverrideArtifact {
    if (!(bytes instanceof Uint8Array) || bytes.byteLength < 1 || bytes.byteLength > limits.maximumOutputBytes)
        throw new RangeError("material override artifact bytes are invalid");
    const value = decodeCanonicalProjectValue(bytes.slice(), limits) as Record<string, unknown>;
    if (typeof value !== "object" || value === null || Array.isArray(value) || value["format"] !== "AXMATOVR1"
        || Object.keys(value).sort().join("\0") !== "format\0records\0sourceName" || !Array.isArray(value["records"]))
        throw new TypeError("material override artifact envelope is invalid");
    const records = Object.freeze(value["records"].map(item => {
        const row = item as Record<string, unknown>;
        if (typeof item !== "object" || item === null || Array.isArray(item)
            || Object.keys(row).sort().join("\0") !== "baseColor\0emissive\0materialIndex\0metallic\0roughness")
            throw new TypeError("material override artifact record fields are invalid");
        return Object.freeze({ materialIndex: row["materialIndex"], baseColor: Object.freeze([...(row["baseColor"] as number[])]),
            metallic: row["metallic"], roughness: row["roughness"], emissive: Object.freeze([...(row["emissive"] as number[])]) });
    })) as readonly MaterialFactorOverrideRecord[];
    return ownArtifact(Object.freeze({ sourceName: value["sourceName"] as string, records }));
}
