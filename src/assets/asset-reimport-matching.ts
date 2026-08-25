import type { AssetCatalogKind } from "./asset-catalog.ts";
export interface AssetReimportMatchTarget {
    readonly assetId: string;
    readonly displayName: string;
    readonly kind: AssetCatalogKind;
    readonly sourceName: string | null;
}
export interface AssetReimportMatchFile {
    readonly fileId: string;
    readonly name: string;
    readonly mime: string;
    readonly byteLength: number;
    readonly embeddedAssetId: string | null;
}
export interface AssetReimportFileMatch {
    readonly fileId: string;
    readonly assetId: string | null;
    readonly disposition: "ready" | "needs-review" | "unmatched" | "blocked";
    readonly reasonCode: string;
    readonly message: string;
}
export interface AssetReimportMatchingPlan {
    readonly format: "AXASSETMATCH1";
    readonly matches: readonly AssetReimportFileMatch[];
    readonly readyAssetIds: readonly string[];
    readonly reviewFileIds: readonly string[];
    readonly unmatchedFileIds: readonly string[];
    readonly blockedFileIds: readonly string[];
}
const ID = /^[0-9a-f]{32}$/u, CONTROL = /[\u0000-\u001f\u007f-\u009f]/u;
function data<T extends object>(value: T, fields: readonly (keyof T)[], label: string): void {
    if (value === null || typeof value !== "object" || Object.getPrototypeOf(value) !== Object.prototype || !Object.isFrozen(value))
        throw new TypeError(`${label} must be a frozen plain object`);
    for (const field of fields) {
        const descriptor = Object.getOwnPropertyDescriptor(value, field);
        if (descriptor === undefined || !("value" in descriptor))
            throw new TypeError(`${label} accessors are forbidden`);
    }
}
function stem(name: string): string { const dot = name.lastIndexOf("."); return (dot > 0 ? name.slice(0, dot) : name).normalize("NFC"); }
function token(name: string): string { return stem(name).toLocaleLowerCase().replace(/[\s._-]+/gu, ""); }
function compatible(kind: AssetCatalogKind, name: string, mime: string): boolean {
    const extension = name.slice(name.lastIndexOf(".") + 1).toLocaleLowerCase();
    if (kind === "model" || kind === "scene" || kind === "animation")
        return extension === "glb" || mime === "model/gltf-binary";
    if (kind === "image" || kind === "material")
        return ["png", "jpg", "jpeg", "webp", "ktx2"].includes(extension) || mime.startsWith("image/");
    if (kind === "audio")
        return ["wav", "ogg", "mp3", "flac"].includes(extension) || mime.startsWith("audio/");
    return false;
}
function result(fileId:
string, assetId: string | null, disposition: AssetReimportFileMatch["disposition"], reasonCode: string, message: string): AssetReimportFileMatch {
    return Object.freeze({ fileId, assetId, disposition, reasonCode, message });
}
/** AX-AST-117 */
export function matchAssetReimportFiles(targets: readonly AssetReimportMatchTarget[], files: readonly AssetReimportMatchFile[]): AssetReimportMatchingPlan {
    if (!Array.isArray(targets) || !Object.isFrozen(targets) || targets.length < 1 || targets.length > 4096
        || !Array.isArray(files) || !Object.isFrozen(files) || files.length < 1 || files.length > 4096)
        throw new RangeError("Asset replacement matching input is invalid");
    const byId = new Map<string, AssetReimportMatchTarget>(),
    exactSource = new Map<string, string[]>(), foldedSource = new Map<string, string[]>(), displayTokens = new Map<string, string[]>();
    for (const target of targets) {
        data(target, ["assetId", "displayName", "kind", "sourceName"], "Asset replacement target");
        if (!ID.test(target.assetId) || byId.has(target.assetId) || typeof target.displayName !== "string"
            || target.displayName.length < 1 || target.displayName.length > 128 || CONTROL.test(target.displayName)
            || target.sourceName !== null && (target.sourceName.length < 1 || target.sourceName.length > 255 || CONTROL.test(target.sourceName)))
            throw new RangeError("Asset replacement target is invalid");
        byId.set(target.assetId, target);
        if (target.sourceName !== null) {
            exactSource.set(target.sourceName, [...(exactSource.get(target.sourceName) ?? []), target.assetId]);
            const folded = target.sourceName.normalize("NFC").toLocaleLowerCase();
            foldedSource.set(folded, [...(foldedSource.get(folded) ?? []), target.assetId]);
        }
        const display = token(target.displayName);
        displayTokens.set(display, [...(displayTokens.get(display) ?? []), target.assetId]);
    }
    const seenFiles = new Set<string>(), claimed = new Set<string>(), matches: AssetReimportFileMatch[] = [];
    for (const file of files) {
        data(file, ["fileId", "name", "mime", "byteLength", "embeddedAssetId"], "Asset replacement file");
        if (typeof file.fileId !== "string" || file.fileId.length < 1 || file.fileId.length > 80 || CONTROL.test(file.fileId)
            || seenFiles.has(file.fileId) || typeof file.name !== "string" || file.name.length < 1 || file.name.length > 255
            || CONTROL.test(file.name) || typeof file.mime !== "string" || file.mime.length > 127 || CONTROL.test(file.mime)
            || !Number.isSafeInteger(file.byteLength) || file.byteLength < 1 || file.byteLength > 268435456
            || file.embeddedAssetId !== null && !ID.test(file.embeddedAssetId))
            throw new RangeError("Asset replacement file is invalid");
        seenFiles.add(file.fileId);
        let candidate: string | null = null, mode: "embedded" | "exact" | "folded" | "suggested" | null = null;
        if (file.embeddedAssetId !== null) {
            if (!byId.has(file.embeddedAssetId)) {
                matches.push(result(file.fileId, null, "blocked", "embedded-id-outside-selection", "The embedded Asset ID is not in the current selection."));
                continue;
            }
            candidate = file.embeddedAssetId;
            mode = "embedded";
        }
        else {
            const exact = exactSource.get(file.name) ?? [];
            if (exact.length === 1) {
                candidate = exact[0]!;
                mode = "exact";
            }
            else {
                const folded = foldedSource.get(file.name.normalize("NFC").toLocaleLowerCase()) ?? [];
                if (folded.length === 1) {
                    candidate = folded[0]!;
                    mode = "folded";
                }
                else {
                    const suggested = displayTokens.get(token(file.name)) ?? [];
                    if (suggested.length === 1) {
                        candidate = suggested[0]!;
                        mode = "suggested";
                    }
                }
            }
        }
        if (candidate === null) {
            matches.push(result(file.fileId, null, "unmatched", "file-unmatched", "No selected asset has a unique governed match for this file."));
            continue;
        }
        const target = byId.get(candidate)!;
        if (!compatible(target.kind, file.name, file.mime)) {
            matches.push(result(file.fileId, candidate, "blocked", "type-incompatible", `${file.name} cannot replace a ${target.kind} asset.`));
            continue;
        }
        if (claimed.has(candidate)) {
            matches.push(result(file.fileId, candidate, "blocked", "duplicate-target", "More than one replacement file targets this Asset ID."));
            continue;
        }
        claimed.add(candidate);
        if (mode === "suggested")
            matches.push(result(file.fileId,
            candidate, "needs-review", "display-name-suggestion", "The display name suggests this asset; confirm the match before reimporting."));
        else
            matches.push(result(file.fileId, candidate, "ready", mode === "embedded" ? "embedded-id-match"
                : mode === "exact" ? "exact-source-name-match" : "normalized-source-name-match",
                mode === "embedded" ? "Matched by embedded Asset ID." : mode === "exact" ? "Matched by exact source filename."
                : "Matched by unique case-insensitive source filename."));
    }
    matches.sort((a, b) => a.fileId.localeCompare(b.fileId));
    const ids = (disposition: AssetReimportFileMatch["disposition"]): readonly string[] => Object.freeze(matches
        .filter(value => value.disposition === disposition).map(value => value.fileId));
    return Object.freeze({ format: "AXASSETMATCH1" as const, matches: Object.freeze(matches), readyAssetIds: Object.freeze(matches
            .filter(value => value.disposition === "ready").map(value => value.assetId!).sort()), reviewFileIds: ids("needs-review"),
        unmatchedFileIds: ids("unmatched"), blockedFileIds: ids("blocked") });
}
