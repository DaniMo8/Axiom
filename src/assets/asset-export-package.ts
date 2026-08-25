import type { AssetCatalogKind, AssetCatalogRecord, AssetCatalogSnapshot } from "./asset-catalog.ts";
import { sha256AssetBytes, type AssetSha256Adapter } from "./asset-source-store.ts";
export type AssetExportDependencyPolicy = "include-required" | "selected-only";
export interface AssetExportRequest {
    readonly assetIds: readonly string[];
    readonly dependencyPolicy: AssetExportDependencyPolicy;
    readonly maximumPackageBytes: number;
}
export interface AssetExportFinding {
    readonly assetId: string;
    readonly code: string;
    readonly message: string;
}
export interface AssetExportPlanRecord extends AssetCatalogRecord {
    readonly selected: boolean;
    readonly path: string;
}
export interface AssetExportPlan {
    readonly format: "AXASSETEXPORTPLAN1";
    readonly planId: string;
    readonly catalogGeneration: number;
    readonly dependencyPolicy: AssetExportDependencyPolicy;
    readonly maximumPackageBytes: number;
    readonly selectedAssetIds: readonly string[];
    readonly records: readonly AssetExportPlanRecord[];
    readonly findings: readonly AssetExportFinding[];
    readonly selfContained: boolean;
}
export interface AssetExportManifestRecord {
    readonly assetId: string;
    readonly displayName: string;
    readonly kind: AssetCatalogKind;
    readonly sourceHash: string;
    readonly recipeHash: string;
    readonly artifactKey: string;
    readonly dependencyIds: readonly string[];
    readonly selected: boolean;
    readonly path: string;
    readonly offset: number;
    readonly byteLength: number;
}
export interface AssetExportManifest {
    readonly format: "AXIOM_ASSET_PACKAGE";
    readonly version: 1;
    readonly planId: string;
    readonly catalogGeneration: number;
    readonly dependencyPolicy: AssetExportDependencyPolicy;
    readonly selfContained: boolean;
    readonly records: readonly AssetExportManifestRecord[];
}
export interface PreparedAssetExportPackage {
    readonly format: "AXASSETPREPARED1";
    readonly planId: string;
    readonly manifest: AssetExportManifest;
    readonly byteLength: number;
    readonly bytes: Uint8Array;
}
export interface AssetExportVerificationReceipt {
    readonly planId: string;
    readonly assetIds: readonly string[];
    readonly byteLength: number;
    readonly payloadBytes: number;
    readonly selfContained: boolean;
}
export interface OpenedAssetPackageRecord extends AssetExportManifestRecord {
    readonly sourceBytes: Uint8Array;
}
export interface OpenedAssetPackage {
    readonly format: "AXASSETOPENED1";
    readonly receipt: AssetExportVerificationReceipt;
    readonly manifest: AssetExportManifest;
    readonly records: readonly OpenedAssetPackageRecord[];
}
export type AssetExportSourceReader = (assetId: string) => Uint8Array | Promise<Uint8Array>;
const ID = /^[0-9a-f]{32}$/u, HASH = /^[0-9a-f]{64}$/u, MAGIC = new TextEncoder().encode("AXAPKG1\n"),
CONTROL = /[\u0000-\u001f\u007f-\u009f]/u, KINDS = new Set<AssetCatalogKind>(["model", "image", "animation", "material", "audio", "scene"]);
function ownCatalogRecord(input: AssetCatalogRecord, selected: boolean): AssetExportPlanRecord {
    if (input === null || typeof input !== "object" || Object.getPrototypeOf(input) !== Object.prototype || !Object.isFrozen(input))
        throw new TypeError("Asset export catalog record must be a frozen plain object");
    for (const field of ["assetId", "displayName", "kind", "sourceHash", "recipeHash", "artifactKey", "dependencyIds"] as const) {
        const descriptor = Object.getOwnPropertyDescriptor(input, field);
        if (descriptor === undefined || !("value" in descriptor))
            throw new TypeError("Asset export catalog accessors are forbidden");
    }
    if (!ID.test(input.assetId) || !HASH.test(input.sourceHash) || !HASH.test(input.recipeHash) || !HASH.test(input.artifactKey)
        || typeof input.displayName !== "string" || input.displayName !== input.displayName.normalize("NFC")
        || input.displayName.trim() !== input.displayName || input.displayName.length < 1 || Array.from(input.displayName).length > 128
        || CONTROL.test(input.displayName) || !KINDS.has(input.kind) || !Array.isArray(input.dependencyIds)
        || !Object.isFrozen(input.dependencyIds) || input.dependencyIds.length > 256 || new Set(input.dependencyIds).size !== input.dependencyIds.length
        || input.dependencyIds.some(value => typeof value !== "string" || !ID.test(value)))
        throw new RangeError("Asset export catalog record is invalid");
    return Object.freeze({ ...input, dependencyIds: Object.freeze([...input.dependencyIds].sort()), selected,
        path: `assets/${input.assetId}.source` });
}
function planDigest(records: readonly AssetExportPlanRecord[], selected: readonly string[], policy: string, generation: number): string {
    let hash = 14695981039346656037n;
    const text = `${generation}|${policy}|${selected.join(",")}|${records
        .map(value => `${value.assetId}:${value.sourceHash}:${value.artifactKey}`).join("|")}`;
    for (let index = 0; index < text.length; index += 1) {
        hash ^= BigInt(text.charCodeAt(index));
        hash = BigInt.asUintN(64, hash * 1099511628211n);
    }
    return `asset-export-${hash.toString(16).padStart(16, "0")}`;
}
function encodeManifest(manifest: AssetExportManifest): Uint8Array { return new TextEncoder().encode(JSON.stringify(manifest)); }
function sameRecord(left: AssetExportPlanRecord, right: AssetCatalogRecord): boolean {
    return left.assetId === right.assetId
        && left.displayName === right.displayName && left.kind === right.kind && left.sourceHash === right.sourceHash
        && left.recipeHash === right.recipeHash && left.artifactKey === right.artifactKey
        && JSON.stringify(left.dependencyIds) === JSON.stringify([...right.dependencyIds].sort());
}
/** AX-AST-127 */
export function composeAssetExportPlan(snapshot: AssetCatalogSnapshot, request: AssetExportRequest): AssetExportPlan {
    if (snapshot === null || typeof snapshot !== "object" || !Object.isFrozen(snapshot) || !Number.isSafeInteger(snapshot.generation)
        || snapshot.generation < 0 || !Array.isArray(snapshot.records) || !Object.isFrozen(snapshot.records)
        || request === null || typeof request !== "object" || !Object.isFrozen(request)
        || !Array.isArray(request.assetIds) || !Object.isFrozen(request.assetIds) || request.assetIds.length < 1
        || request.assetIds.length > 4096 || new Set(request.assetIds).size !== request.assetIds.length
        || request.assetIds.some(value => typeof value !== "string" || !ID.test(value))
        || !["include-required", "selected-only"].includes(request.dependencyPolicy)
        || !Number.isSafeInteger(request.maximumPackageBytes) || request.maximumPackageBytes < 1024
        || request.maximumPackageBytes > 536870912)
        throw new RangeError("Asset export plan input is invalid");
    const byId = new Map<string, AssetExportPlanRecord>();
    for (const input of snapshot.records) {
        const record = ownCatalogRecord(input, request.assetIds.includes(input.assetId));
        if (byId.has(record.assetId))
            throw new RangeError("Asset export catalog identity is duplicated");
        byId.set(record.assetId, record);
    }
    const selected = [...request.assetIds].sort();
    if (selected.some(value => !byId.has(value)))
        throw new RangeError("Asset export selection is missing");
    const included = new Set(selected), findings: AssetExportFinding[] = [];
    if (request.dependencyPolicy === "include-required") {
        const pending = [...selected];
        while (pending.length > 0) {
            const assetId = pending.pop()!, record = byId.get(assetId)!;
            for (const dependencyId of record.dependencyIds) {
                if (!byId.has(dependencyId))
                    throw new RangeError("Asset export dependency is missing");
                if (!included.has(dependencyId)) {
                    included.add(dependencyId);
                    pending.push(dependencyId);
                }
            }
        }
    }
    else
        for (const assetId of selected)
            for (const dependencyId of byId.get(assetId)!.dependencyIds)
                if (!included.has(dependencyId))
                    findings.push(Object.freeze({ assetId, code: "DEPENDENCY_EXCLUDED",
                        message: `Required Asset ${dependencyId} is outside this package.` }));
    const ordered: AssetExportPlanRecord[] = [], complete = new Set<string>(), active = new Set<string>(), visit = (assetId: string): void => {
        if (complete.has(assetId))
            return;
        if (active.has(assetId))
            throw new RangeError("Asset export dependency cycle is invalid");
        active.add(assetId);
        const record = byId.get(assetId)!;
        for (const dependencyId of record.dependencyIds)
            if (included.has(dependencyId))
                visit(dependencyId);
        active.delete(assetId);
        complete.add(assetId);
        ordered.push(record);
    };
    for (const assetId of [...included].sort())
        visit(assetId);
    findings.sort((a, b) => a.assetId.localeCompare(b.assetId) || a.code.localeCompare(b.code));
    return Object.freeze({ format: "AXASSETEXPORTPLAN1" as const,
        planId: planDigest(ordered, selected, request.dependencyPolicy, snapshot.generation), catalogGeneration: snapshot.generation,
        dependencyPolicy: request.dependencyPolicy, maximumPackageBytes: request.maximumPackageBytes,
        selectedAssetIds: Object.freeze(selected), records: Object.freeze(ordered), findings: Object.freeze(findings),
        selfContained: findings.length === 0 });
}
/** AX-AST-128 */
export async function prepareAssetExportPackage(plan:
AssetExportPlan, current: AssetCatalogSnapshot, reader: AssetExportSourceReader, adapter: AssetSha256Adapter): Promise<PreparedAssetExportPackage> {
    if (plan === null || typeof plan !== "object" || !Object.isFrozen(plan) || plan.format !== "AXASSETEXPORTPLAN1"
        || current === null || typeof current !== "object" || !Object.isFrozen(current) || current.generation !== plan.catalogGeneration
        || typeof reader !== "function" || typeof adapter !== "function")
        throw new RangeError("Asset export preparation input is stale or invalid");
    const currentById
    = new Map(current.records.map(value => [value.assetId, value] as const)), sources: Uint8Array[] = [], manifests: AssetExportManifestRecord[] = [];
    let payloadBytes = 0;
    for (const planned of plan.records) {
        const record = currentById.get(planned.assetId);
        if (record === undefined || !sameRecord(planned, record))
            throw new RangeError("Asset export plan became stale");
        const source = await reader(planned.assetId);
        if (!(source instanceof Uint8Array) || source.byteLength < 1
            || source.byteLength > 268435456)
            throw new RangeError("Asset export source is invalid");
        const owned = source.slice(), hash = await sha256AssetBytes(owned, adapter);
        if (hash !== planned.sourceHash)
            throw new RangeError("Asset export source hash does not match the plan");
        if (payloadBytes + owned.byteLength > plan.maximumPackageBytes)
            throw new RangeError("Asset export package byte budget exceeded");
        manifests.push(Object.freeze({ assetId: planned.assetId, displayName: planned.displayName, kind: planned.kind,
            sourceHash: planned.sourceHash, recipeHash: planned.recipeHash, artifactKey: planned.artifactKey,
            dependencyIds: planned.dependencyIds, selected: planned.selected, path: planned.path, offset: payloadBytes,
            byteLength: owned.byteLength }));
        sources.push(owned);
        payloadBytes += owned.byteLength;
    }
    const manifest = Object.freeze({ format: "AXIOM_ASSET_PACKAGE" as const, version: 1 as const, planId: plan.planId,
        catalogGeneration: plan.catalogGeneration, dependencyPolicy: plan.dependencyPolicy, selfContained: plan.selfContained,
        records: Object.freeze(manifests) }), manifestBytes = encodeManifest(manifest), total = 12 + manifestBytes.byteLength + payloadBytes;
    if (total > plan.maximumPackageBytes || total > 536870912)
        throw new RangeError("Asset export package envelope exceeds its byte budget");
    const bytes = new Uint8Array(total), view = new DataView(bytes.buffer);
    bytes.set(MAGIC);
    view.setUint32(8, manifestBytes.byteLength, true);
    bytes.set(manifestBytes, 12);
    let offset = 12 + manifestBytes.byteLength;
    for (const source of sources) {
        bytes.set(source, offset);
        offset += source.byteLength;
    }
    return Object.freeze({ format: "AXASSETPREPARED1" as const, planId: plan.planId, manifest, byteLength: total, bytes });
}
/** AX-AST-129 */
export async function verifyAssetExportPackage(input: Uint8Array, adapter: AssetSha256Adapter): Promise<AssetExportVerificationReceipt> {
    if (!(input instanceof Uint8Array) || input.byteLength < 14 || input.byteLength > 536870912 || typeof adapter !== "function")
        throw new RangeError("Asset export package is invalid");
    const bytes = input.slice();
    for (let index = 0; index < MAGIC.length; index += 1)
        if (bytes[index] !== MAGIC[index])
            throw new RangeError("Asset export package magic is invalid");
    const length = new DataView(bytes.buffer).getUint32(8, true);
    if (length < 2 || 12 + length > bytes.byteLength)
        throw new RangeError("Asset export manifest bounds are invalid");
    let root: AssetExportManifest;
    try {
        root = JSON.parse(new TextDecoder("utf-8", { fatal: true })
            .decode(bytes.subarray(12, 12 + length))) as AssetExportManifest;
    }
    catch {
        throw new TypeError("Asset export manifest JSON is invalid");
    }
    if (root === null || typeof root !== "object" || root.format !== "AXIOM_ASSET_PACKAGE" || root.version !== 1
        || !Array.isArray(root.records) || root.records.length < 1 || root.records.length > 4096
        || !["include-required", "selected-only"].includes(root.dependencyPolicy) || typeof root.selfContained !== "boolean"
        || !Number.isSafeInteger(root.catalogGeneration) || root.catalogGeneration < 0
        || typeof root.planId !== "string" || !/^asset-export-[0-9a-f]{16}$/u.test(root.planId)
        || Object.keys(root).join(",") !== "format,version,planId,catalogGeneration,dependencyPolicy,selfContained,records"
        || encodeManifest(root).byteLength !== length)
        throw new RangeError("Asset export manifest is invalid");
    const canonical = encodeManifest(root), stored = bytes.subarray(12, 12 + length);
    if (canonical.some((value, index) => value !== stored[index]))
        throw new RangeError("Asset export manifest is not canonical");
    let expectedOffset = 0;
    const ids = new Set<string>(), paths = new Set<string>(), selectedIds: string[] = [];
    for (const item of root.records) {
        if (!ID.test(item.assetId) || ids.has(item.assetId) || !HASH.test(item.sourceHash) || !HASH.test(item.recipeHash)
            || !HASH.test(item.artifactKey) || !KINDS.has(item.kind) || item.path !== `assets/${item.assetId}.source`
            || paths.has(item.path) || item.offset !== expectedOffset || !Number.isSafeInteger(item.byteLength) || item.byteLength < 1
            || typeof item.displayName !== "string" || item.displayName !== item.displayName.normalize("NFC")
            || item.displayName.trim() !== item.displayName || item.displayName.length < 1 || Array.from(item.displayName).length > 128
            || CONTROL.test(item.displayName) || typeof item.selected !== "boolean"
            || Object.keys(item).join(",") !== "assetId,displayName,kind,sourceHash,recipeHash,artifactKey,dependencyIds,selected,path,offset,byteLength"
            || !Array.isArray(item.dependencyIds) || new Set(item.dependencyIds).size !== item.dependencyIds.length
            || item.dependencyIds.some((value: unknown) => typeof value !== "string" || !ID.test(value)))
            throw new RangeError("Asset export manifest record is invalid");
        for (const dependencyId of item.dependencyIds)
            if (!ids.has(dependencyId)
                && (root.selfContained || root.dependencyPolicy === "include-required"))
                throw new RangeError("Asset export manifest dependency order is invalid");
        const start = 12 + length + item.offset, end = start + item.byteLength;
        if (end > bytes.byteLength)
            throw new RangeError("Asset export payload bounds are invalid");
        if (await sha256AssetBytes(bytes.slice(start, end), adapter) !== item.sourceHash)
            throw new RangeError("Asset export payload hash is invalid");
        ids.add(item.assetId);
        paths.add(item.path);
        if (item.selected)
            selectedIds.push(item.assetId);
        expectedOffset += item.byteLength;
    }
    selectedIds.sort();
    if (selectedIds.length < 1
        || root.planId !== planDigest(root.records as readonly AssetExportPlanRecord[], selectedIds, root.dependencyPolicy, root.catalogGeneration))
        throw new RangeError("Asset export plan identity is invalid");
    const actuallyContained = root.records.every(item => item.dependencyIds.every((dependencyId: string) => ids.has(dependencyId)));
    if (root.selfContained !== actuallyContained)
        throw new RangeError("Asset export containment claim is invalid");
    if (12 + length + expectedOffset !== bytes.byteLength)
        throw new RangeError("Asset export package has trailing or missing bytes");
    return Object.freeze({ planId: root.planId, assetIds: Object.freeze([...ids]), byteLength: bytes.byteLength,
        payloadBytes: expectedOffset, selfContained: root.selfContained });
}
/** AX-AST-130 */
export async function openVerifiedAssetPackage(input: Uint8Array, adapter: AssetSha256Adapter): Promise<OpenedAssetPackage> {
    const receipt = await verifyAssetExportPackage(input,
    adapter), bytes = input.slice(), length = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength).getUint32(8, true), manifest
    = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes.subarray(12, 12 + length))) as AssetExportManifest, payloadStart = 12 + length;
    const ownedManifest = Object.freeze({ ...manifest, records: Object.freeze(manifest.records.map(item => Object.freeze({ ...item,
            dependencyIds: Object.freeze([...item.dependencyIds]) }))) });
    const records = ownedManifest.records.map(item => Object.freeze({ ...item,
        sourceBytes: bytes.slice(payloadStart + item.offset, payloadStart + item.offset + item.byteLength) }));
    return Object.freeze({ format: "AXASSETOPENED1" as const, receipt, manifest: ownedManifest,
        records: Object.freeze(records) });
}
