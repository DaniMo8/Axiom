import { canonicalizeProjectValue, decodeCanonicalProjectValue } from "../project/project-canonical.ts";
export type AuthoredMediaAssetKind = "audio" | "font" | "localization" | "ui" | "shader" | "particle" | "cinematic";
export interface AuthoredMediaAsset {
    readonly id: string;
    readonly kind: AuthoredMediaAssetKind;
    readonly name: string;
    readonly payload: Readonly<Record<string, unknown>>;
}
const id = /^[0-9a-f]{32}$/u, name = /^[A-Za-z][A-Za-z0-9 _.-]{0,127}$/u,
limits = { maximumDepth: 32, maximumNodes: 1000000, maximumStringCodeUnits: 1048576, maximumOutputBytes: 33554432 } as const;
function freezeMediaValue<T>(value: T): T {
    if (Array.isArray(value)) {
        for (let index = 0; index < value.length; index += 1)
            value[index] = freezeMediaValue(value[index]);
        return Object.freeze(value);
    }
    if (typeof value === "object" && value !== null) {
        const record = value as Record<string, unknown>;
        for (const key of Object.keys(record))
            record[key] = freezeMediaValue(record[key]);
        return Object.freeze(record) as T;
    }
    return value;
}
/** AX-AST-105 */
export function compileAuthoredMediaAssets(source: readonly AuthoredMediaAsset[]): readonly AuthoredMediaAsset[] {
    if (!Object.isFrozen(source)
        || source.length < 1 || source.length > 4096)
        throw new RangeError("Authored media assets are invalid");
    let prior = "";
    return Object.freeze(source.map(asset => {
        if (!Object.isFrozen(asset) || !id.test(asset.id) || asset.id <= prior || !name.test(asset.name)
            || !["audio", "font", "localization", "ui", "shader", "particle", "cinematic"].includes(asset.kind)
            || !Object.isFrozen(asset.payload))
            throw new RangeError("Authored media asset is invalid");
        prior = asset.id;
        const keys = Object.keys(asset.payload);
        if (keys.length < 1 || keys.length > 4096)
            throw new RangeError("Authored media payload is invalid");
        const required = { audio: "source", font: "source", localization: "messages", ui: "document", shader: "vertex",
            particle: "emitter", cinematic: "tracks" } as const, requiredValue = asset.payload[required[asset.kind]];
        if (requiredValue === undefined || requiredValue === null)
            throw new RangeError(`${asset.kind} payload is missing its primary authored field`);
        canonicalizeProjectValue(asset.payload, limits);
        const payload = freezeMediaValue({ ...asset.payload });
        return Object.freeze({ ...asset, payload });
    }));
}
/** AX-AST-106 */
export function previewAuthoredMediaAsset(asset: AuthoredMediaAsset): Readonly<{
    kind: AuthoredMediaAssetKind;
    title: string;
    fields: number;
    summary: string;
}> {
    const compiled = compileAuthoredMediaAssets(Object.freeze([asset]))[0]!, fields = Object.keys(compiled.payload).length;
    return Object.freeze({ kind: compiled.kind, title: compiled.name, fields, summary: `${compiled.kind} · ${fields} authored fields` });
}
/** AX-AST-107 */
export function encodeAuthoredMediaAssets(source: readonly AuthoredMediaAsset[]): Uint8Array {
    return new TextEncoder().encode(canonicalizeProjectValue(Object.freeze({ format: "AXMEDIA1", assets: compileAuthoredMediaAssets(source) }), limits));
}
/** AX-AST-108 */
export function decodeAuthoredMediaAssets(bytes: Uint8Array): readonly AuthoredMediaAsset[] {
    const value = freezeMediaValue(decodeCanonicalProjectValue(bytes, limits)) as Readonly<{
        format?: unknown;
        assets?: unknown;
    }>;
    if (value.format !== "AXMEDIA1")
        throw new TypeError("Authored media envelope is invalid");
    return compileAuthoredMediaAssets(value.assets as readonly AuthoredMediaAsset[]);
}
