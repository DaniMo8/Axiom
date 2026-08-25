import { hash as oneShotHash } from "node:crypto";
const HASH = /^[a-f0-9]{64}$/u, CONTRACT = /^AX-[A-Z0-9]+-\d{3}$/u, UUID7 =
    /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/u;
const MAX_RELEASES = 256, MAX_ROWS = 4096, MAX_FILE = 67108864, MAX_BYTES = 1073741824, encoder = new TextEncoder();
export interface ExperimentalAuthorityStandInFactory {
    readonly factoryId: string;
}
export interface ExperimentalManifestOwner {
    readonly kind: "manifest-stand-in";
}
export interface ExperimentalEvidenceOwner {
    readonly kind: "evidence-stand-in";
}
export interface ExperimentalPublicationSnapshotOwner {
    readonly kind: "publication-snapshot-stand-in";
}
export interface ProjectCapabilityLockSnapshotOwner {
    readonly kind: "project-lock-snapshot-stand-in";
}
export interface CompletePublicationInventoryOwner {
    readonly inventoryId: string;
    readonly generation: number;
    readonly membershipSha256: string;
}
export interface ConsumedPublicationInventoryReadOwner {
    readonly inventoryId: string;
    readonly membershipSha256: string;
}
type FileLease = {
    path: string;
    sha256: string;
    bytes: Uint8Array;
    length: number;
};
type Release = {
    contractId: string;
    releaseId: string;
    files: readonly FileLease[];
    evidenceSha256: string;
};
type FactoryState = {
    id: string;
    generation: number;
    leases: number;
    leasedBytes: number;
    owners: number;
    readers: number;
    releasedBytes: number;
};
type Nominal<T> = {
    factory: ExperimentalAuthorityStandInFactory;
    generation: number;
    value: T;
};
const factories = new WeakMap<object, FactoryState>(), manifests = new WeakMap<object,
    Nominal<readonly Omit<Release, "evidenceSha256">[]>>(), evidences = new WeakMap<object, Nominal<readonly {
    contractId: string;
    releaseId: string;
    evidenceSha256: string;
}[]>>(), snapshots = new WeakMap<object, Nominal<{
    releaseSetId: string;
    members: readonly string[];
    files: readonly {
        path: string;
        sha256: string;
        length: number;
    }[];
}>>(), locks = new WeakMap<object, Nominal<{
    projectId: string;
    revision: number;
    pins: readonly {
        contractId: string;
        evidenceSha256: string;
    }[];
}>>(), inventories = new WeakMap<object, {
    factory: ExperimentalAuthorityStandInFactory;
    generation: number;
    releases: readonly Release[];
    lock: ProjectCapabilityLockSnapshotOwner;
    consumed: boolean;
    released: boolean;
    membershipSha256: string;
    inventoryId: string;
    leaseCount: number;
    bytes: number;
}>(), readers = new WeakMap<object, {
    inventory: CompletePublicationInventoryOwner;
    released: boolean;
}>();
function own(o: object, k: string, l: string) { const d = Object.getOwnPropertyDescriptor(o, k); if (!d
    || !("value" in d))
    throw new TypeError(`${l}.${k} accessor`); return d.value; }
function exact(v: unknown, keys: readonly string[], label: string): Record<string, unknown> { if (!v || typeof v !==
    "object" || Array.isArray(v) || Object.getPrototypeOf(v) !== Object.prototype || !Object.isFrozen(v)
    || Object.getOwnPropertySymbols(v).length || Object.getOwnPropertyNames(v).length !== keys.length)
    throw new TypeError(`${label} shape`); for (const k of keys)
    own(v, k, label); return v as Record<string, unknown>; }
function dense(v: unknown, max: number, label: string, empty = false): readonly unknown[] { if (!Array.isArray(v)
    || Object.getPrototypeOf(v) !== Array.prototype || !Object.isFrozen(v)
    || Object.getOwnPropertySymbols(v).length)
    throw new TypeError(`${label} array`); const n = own(v, "length", label); if (!Number.isSafeInteger(n)
    || (n as number) < (empty ? 0 : 1) || (n as number) > max || Object.getOwnPropertyNames(v).length !==
    (n as number) + 1)
    throw new RangeError(`${label} count`); for (let i = 0; i < (n as number); i++)
    own(v, String(i), label); return v; }
function path(v: unknown) { if (typeof v !== "string" || v !== v.normalize("NFC") || v.length < 1 || v.length > 512
    || v.startsWith("/") || v.includes("\\") || v.includes(":") || v.split("/").some(p => !p || p === "." || p ===
    ".."))
    throw new RangeError("portable path"); return v; }
const sha = (b: Uint8Array) => oneShotHash("sha256", b, "hex"),
  token = <T extends object>(body: T) => Object.freeze(body);
function state(factory: ExperimentalAuthorityStandInFactory) { const s = factories.get(factory as object); if (!s)
    throw new TypeError("foreign factory"); return s; }
export function createExperimentalAuthorityStandInFactory(factoryId: string, generation =
    0): ExperimentalAuthorityStandInFactory { if (!UUID7.test(factoryId) || !Number.isSafeInteger(generation)
    || generation < 0)
    throw new RangeError("factory identity"); const factory = token({ factoryId }); factories.set(factory, {
    id: factoryId, generation, leases: 0, leasedBytes: 0, owners: 0, readers: 0, releasedBytes: 0 });
    return factory; }
export function advanceExperimentalFactoryGeneration(factory: ExperimentalAuthorityStandInFactory, expected: number)
    { const s = state(factory); if (s.generation !== expected || expected === Number.MAX_SAFE_INTEGER)
    throw new RangeError("generation stale"); s.generation++; return s.generation; }
export function issueExperimentalManifestStandIn(factory: ExperimentalAuthorityStandInFactory,
    input: unknown): ExperimentalManifestOwner {
    const s = state(factory), root = exact(input, ["generation", "releases"], "manifest"), rows =
    dense(root["releases"], MAX_RELEASES, "releases");
    if (root["generation"] !== s.generation)
        throw new RangeError("generation stale");
    let total = 0, count = 0, prior = "";
    for (let i = 0; i < rows.length; i++) {
        const r = exact(rows[i], ["contractId", "releaseId", "files"], `release[${i}]`), fs = dense(r["files"],
    MAX_ROWS, "files");
        if (typeof r["contractId"] !== "string" || !CONTRACT.test(r["contractId"]) || typeof r["releaseId"] !==
    "string" || !UUID7.test(r["releaseId"]) || r["contractId"] <= prior)
            throw new RangeError("release identity");
        prior = r["contractId"];
        count += fs.length;
        if (count > MAX_ROWS)
            throw new RangeError("row limit");
        for (const f of fs) {
            const x = exact(f, ["path", "sha256", "bytes"], "file"), b = x["bytes"];
            if (!(b instanceof Uint8Array) || Object.getPrototypeOf(b) !== Uint8Array.prototype
    || Object.getPrototypeOf(b.buffer) !== ArrayBuffer.prototype || b.byteLength < 1 || b.byteLength > MAX_FILE
    || typeof x["sha256"] !== "string" || !HASH.test(x["sha256"]))
                throw new RangeError("file bytes");
            path(x["path"]);
            total += b.byteLength;
            if (!Number.isSafeInteger(total) || total > MAX_BYTES)
                throw new RangeError("byte limit");
        }
    }
    const releases = new Array<Omit<Release, "evidenceSha256">>(rows.length);
    let leases = 0;
    for (let i = 0; i < rows.length; i++) {
        const r = rows[i] as Record<string, unknown>, fs = r["files"] as readonly Record<string, unknown>[], owned =
    new Array<FileLease>(fs.length);
        for (let j = 0; j < fs.length; j++) {
            const f = fs[j]!, bytes = Uint8Array.prototype.slice.call(f["bytes"]) as Uint8Array;
            if (sha(bytes) !== f["sha256"])
                throw new RangeError("file hash stale");
            owned[j] = Object.freeze({ path: f["path"] as string, sha256: f["sha256"] as string, bytes,
    length: bytes.length });
            leases++;
        }
        releases[i] = Object.freeze({ contractId: r["contractId"] as string, releaseId: r["releaseId"] as string,
    files: Object.freeze(owned) });
    }
    const owner = token({ kind: "manifest-stand-in" as const });
    manifests.set(owner, { factory, generation: s.generation, value: Object.freeze(releases) });
    s.leases += leases;
    s.leasedBytes += total;
    return owner;
}
export function issueExperimentalEvidenceStandIn(factory: ExperimentalAuthorityStandInFactory,
    input: unknown): ExperimentalEvidenceOwner { const s = state(factory), root = exact(input, ["generation",
    "releases"], "evidence"), rows = dense(root["releases"], MAX_RELEASES, "releases"), out = [];
    for (const row of rows) {
    const r = exact(row, ["contractId", "releaseId", "evidenceSha256"], "evidence release");
    if (!CONTRACT.test(r["contractId"] as string) || !UUID7.test(r["releaseId"] as string)
    || !HASH.test(r["evidenceSha256"] as string))
        throw new RangeError("evidence identity");
    out.push(Object.freeze({ ...r }) as {
        contractId: string;
        releaseId: string;
        evidenceSha256: string;
    });
} if (root["generation"] !== s.generation)
    throw new RangeError("generation stale"); const owner = token({ kind: "evidence-stand-in" as const });
    evidences.set(owner, { factory, generation: s.generation, value: Object.freeze(out) }); return owner; }
export function issueExperimentalPublicationSnapshotStandIn(factory: ExperimentalAuthorityStandInFactory,
    input: unknown): ExperimentalPublicationSnapshotOwner { const s = state(factory), r = exact(input,
    ["generation", "releaseSetId", "members", "files"], "snapshot"), members = dense(r["members"], MAX_RELEASES,
    "members"), files = dense(r["files"], MAX_ROWS, "snapshot files"), m = members.map(x => { if (typeof x !==
    "string" || !CONTRACT.test(x))
    throw new RangeError("member"); return x; }), f = files.map(x => { const v = exact(x, ["path", "sha256",
    "length"], "snapshot file"); if (typeof v["sha256"] !== "string" || !HASH.test(v["sha256"])
    || !Number.isSafeInteger(v["length"]) || (v["length"] as number) < 1 || (v["length"] as number) > MAX_FILE)
    throw new RangeError("snapshot file"); return Object.freeze({ path: path(v["path"]), sha256: v["sha256"],
    length: v["length"] }) as {
    path: string;
    sha256: string;
    length: number;
}; }); if (r["generation"] !== s.generation || typeof r["releaseSetId"] !== "string"
    || !UUID7.test(r["releaseSetId"]))
    throw new RangeError("snapshot identity"); const owner = token({
    kind: "publication-snapshot-stand-in" as const }); snapshots.set(owner, { factory, generation: s.generation,
    value: { releaseSetId: r["releaseSetId"], members: Object.freeze(m), files: Object.freeze(f) } }); return owner;
    }
export function issueExperimentalProjectLockSnapshotStandIn(factory: ExperimentalAuthorityStandInFactory,
    input: unknown): ProjectCapabilityLockSnapshotOwner { const s = state(factory), r = exact(input, ["generation",
    "projectId", "revision", "pins"], "lock"), pins = dense(r["pins"], MAX_RELEASES, "pins"), p = pins.map(x => {
    const v = exact(x, ["contractId", "evidenceSha256"], "pin"); if (typeof v["contractId"] !== "string"
    || !CONTRACT.test(v["contractId"]) || typeof v["evidenceSha256"] !== "string"
    || !HASH.test(v["evidenceSha256"]))
    throw new RangeError("pin"); return Object.freeze({ contractId: v["contractId"],
    evidenceSha256: v["evidenceSha256"] }) as {
    contractId: string;
    evidenceSha256: string;
}; }); if (r["generation"] !== s.generation || typeof r["projectId"] !== "string" || !UUID7.test(r["projectId"])
    || !Number.isSafeInteger(r["revision"]) || (r["revision"] as number) < 0)
    throw new RangeError("lock identity"); const owner = token({ kind: "project-lock-snapshot-stand-in" as const });
    locks.set(owner, { factory, generation: s.generation, value: { projectId: r["projectId"],
    revision: r["revision"] as number, pins: Object.freeze(p) } }); return owner; }
export function createCompletePublicationInventoryOwner(factory: ExperimentalAuthorityStandInFactory,
    manifest: ExperimentalManifestOwner, evidence: ExperimentalEvidenceOwner,
    snapshot: ExperimentalPublicationSnapshotOwner,
    lock: ProjectCapabilityLockSnapshotOwner): CompletePublicationInventoryOwner { const s = state(factory), m =
    manifests.get(manifest as object), e = evidences.get(evidence as object), p = snapshots.get(snapshot as object),
    l = locks.get(lock as object); if (!m || !e || !p || !l || [m, e, p, l].some(x => x.factory !== factory) || [m,
    e, p, l].some(x => x.generation !== s.generation))
    throw new TypeError("foreign mixed or stale authority"); if (m.value.length !== e.value.length
    || m.value.length !== p.value.members.length || m.value.length !== l.value.pins.length)
    throw new RangeError("partial membership"); const releases = new Array<Release>(m.value.length), files = [];
    for (let i = 0; i < m.value.length; i++) {
    const a = m.value[i]!, b = e.value[i]!, pin = l.value.pins[i];
    if (a.contractId !== b.contractId || a.releaseId !== b.releaseId || p.value.members[i] !== a.contractId
    || pin?.contractId !== a.contractId || pin.evidenceSha256 !== b.evidenceSha256)
        throw new RangeError("membership mismatch");
    releases[i] = Object.freeze({ ...a, evidenceSha256: b.evidenceSha256 });
    for (const f of a.files)
        files.push(`${f.path}\0${f.sha256}\0${f.length}`);
} const expectedFiles = [...p.value.files].map(f => `${f.path}\0${f.sha256}\0${f.length}`);
    if (JSON.stringify(files) !== JSON.stringify(expectedFiles))
    throw new RangeError("publication snapshot incomplete"); const canonical = encoder.encode(JSON.stringify({
    generation: s.generation, releaseSetId: p.value.releaseSetId, releases: releases.map(r => ({
    contractId: r.contractId, releaseId: r.releaseId, evidenceSha256: r.evidenceSha256, files: r.files.map(f => ({
    path: f.path, sha256: f.sha256, length: f.length })) })), project: { projectId: l.value.projectId,
    revision: l.value.revision } })), membershipSha256 = sha(canonical), inventoryId =
    sha(encoder.encode(`${s.id}\0${s.generation}\0${membershipSha256}`)),
    leaseCount = releases.reduce((n, r) => n + r.files.length, 0),
    bytes = releases.reduce((n, r) => n + r.files.reduce((x, f) => x + f.length, 0), 0),
    owner = token({ inventoryId, generation: s.generation, membershipSha256 }); inventories.set(owner, { factory,
    generation: s.generation, releases: Object.freeze(releases), lock, consumed: false, released: false,
    membershipSha256, inventoryId, leaseCount, bytes }); s.owners++; return owner; }
export function consumeCompletePublicationInventory(owner: CompletePublicationInventoryOwner):
    ConsumedPublicationInventoryReadOwner { const v = inventories.get(owner as object); if (!v || v.consumed
    || v.released)
    throw new TypeError("foreign released or consumed inventory"); const s = state(v.factory); if (v.generation !==
    s.generation)
    throw new RangeError("generation stale"); const reader = token({ inventoryId: v.inventoryId,
    membershipSha256: v.membershipSha256 }); readers.set(reader, { inventory: owner, released: false });
    v.consumed = true; s.readers++; return reader; }
export function copyImmutablePublicationLease(reader: ConsumedPublicationInventoryReadOwner, releaseIndex: number,
    fileIndex: number): Uint8Array { const r = readers.get(reader as object); if (!r || r.released)
    throw new TypeError("foreign or released reader"); const v = inventories.get(r.inventory as object)!;
    if (v.generation !== state(v.factory).generation)
    throw new RangeError("generation stale"); if (!Number.isSafeInteger(releaseIndex)
    || !Number.isSafeInteger(fileIndex) || !v.releases[releaseIndex]?.files[fileIndex])
    throw new RangeError("lease index");
    return Uint8Array.prototype.slice.call(v.releases[releaseIndex]!.files[fileIndex]!.bytes) as Uint8Array; }
export function releaseConsumedPublicationInventory(reader: ConsumedPublicationInventoryReadOwner): void { const r =
    readers.get(reader as object); if (!r || r.released)
    throw new TypeError("foreign or released reader"); const v = inventories.get(r.inventory as object)!;
    r.released = true; v.released = true; const s = state(v.factory); s.readers--; s.owners--; s.leases -=
    v.leaseCount; s.leasedBytes -= v.bytes; s.releasedBytes += v.bytes; }
export function inspectExperimentalInventoryLedger(factory: ExperimentalAuthorityStandInFactory) { const s =
    state(factory); return Object.freeze({ generation: s.generation, leases: s.leases, leasedBytes: s.leasedBytes,
    owners: s.owners, readers: s.readers, releasedBytes: s.releasedBytes }); }
