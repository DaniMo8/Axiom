import type { RigAnimationOverrideSnapshot } from "./rig-animation-override.ts";
export type OverrideArtifactDigest = (bytes: Uint8Array) => Promise<Uint8Array | ArrayBuffer>;
export interface OverrideArtifactResult {
    readonly bytes: Uint8Array;
    readonly digest: string;
    readonly fileName: string;
}
const ID = /^[0-9a-f]{32}$/u, HASH = /^[0-9a-f]{64}$/u, CONTROL = /[\u0000-\u001f\u007f-\u009f]/u;
const MAX_BYTES = 16777216;
function name(value: unknown, empty: boolean): string {
    if (typeof value !== "string" || value !== value.normalize("NFC") || value.trim() !== value || CONTROL.test(value)
        || Array.from(value).length > 64 || !empty && value.length === 0)
        throw new RangeError("artifact name is invalid");
    return value;
}
function finite(value: unknown, minimum: number, maximum: number): number {
    if (typeof value !== "number" || !Number.isFinite(value) || value < minimum || value > maximum)
        throw new RangeError("artifact number is invalid");
    return value === 0 ? 0 : value;
}
function keys(value: unknown, expected: readonly string[]): void {
    if (typeof value !== "object" || value === null || Array.isArray(value)
        || JSON.stringify(Object.keys(value)) !== JSON.stringify(expected))
        throw new RangeError("artifact object shape is invalid");
}
function canonicalOverride(snapshot: RigAnimationOverrideSnapshot): Record<string, unknown> {
    keys(snapshot, ["baseAssetId", "topologyHash", "restHash", "generation", "joints", "clips", "masks", "events"]);
    if (!ID.test(snapshot.baseAssetId) || !HASH.test(snapshot.topologyHash) || !HASH.test(snapshot.restHash)
        || !Number.isSafeInteger(snapshot.generation) || snapshot.generation < 0)
        throw new RangeError("artifact identity is invalid");
    if (!Array.isArray(snapshot.joints) || snapshot.joints.length > 1024 || !Array.isArray(snapshot.clips)
        || snapshot.clips.length > 256 || !Array.isArray(snapshot.masks) || snapshot.masks.length > 262144
        || !Array.isArray(snapshot.events) || snapshot.events.length > 1024)
        throw new RangeError("artifact collection is invalid");
    let priorJoint = -1;
    const joints = snapshot.joints.map(record => {
        keys(record, ["joint", "name", "translation", "rotation", "scale"]);
        if (!Number.isInteger(record.joint) || record.joint <= priorJoint || record.joint > 1023)
            throw new RangeError("joint order is invalid");
        priorJoint = record.joint;
        name(record.name, true);
        if (!Array.isArray(record.translation) || record.translation.length !== 3 || !Array.isArray(record.rotation)
            || record.rotation.length !== 4 || !Array.isArray(record.scale) || record.scale.length !== 3)
            throw new RangeError("joint TRS is invalid");
        const translation = record.translation.map((value: number) => finite(value, -100000, 100000));
        const rotation = record.rotation.map((value: number) => finite(value, -1, 1));
        if (Math.abs(Math.hypot(...rotation) - 1) > .0001)
            throw new RangeError("joint rotation is invalid");
        const scale = record.scale.map((value: number) => {
            const result = finite(value, -1000, 1000);
            if (Math.abs(result) < .001)
                throw new RangeError("joint scale is invalid");
            return result;
        });
        return { joint: record.joint, name: record.name, translation, rotation, scale };
    });
    let priorClip = -1;
    const clips = snapshot.clips.map(record => {
        keys(record, ["clip", "startSeconds", "endSeconds", "loop", "rootMotionAxes"]);
        if (!Number.isInteger(record.clip) || record.clip <= priorClip || record.clip > 255 || typeof record.loop !== "boolean"
            || !Number.isInteger(record.rootMotionAxes) || record.rootMotionAxes < 0 || record.rootMotionAxes > 7)
            throw new RangeError("clip record is invalid");
        priorClip = record.clip;
        const startSeconds = finite(record.startSeconds, 0, 86400);
        const endSeconds = finite(record.endSeconds, 0, 86400);
        if (startSeconds >= endSeconds)
            throw new RangeError("clip trim is invalid");
        return { clip: record.clip, startSeconds, endSeconds, loop: record.loop, rootMotionAxes: record.rootMotionAxes };
    });
    let priorMask = -1;
    const masks = snapshot.masks.map(record => {
        keys(record, ["clip", "joint", "weight"]);
        if (!Number.isInteger(record.clip) || record.clip < 0 || record.clip > 255 || !Number.isInteger(record.joint)
            || record.joint < 0 || record.joint > 1023)
            throw new RangeError("mask identity is invalid");
        const ordinal = record.clip * 1024 + record.joint;
        if (ordinal <= priorMask)
            throw new RangeError("mask order is invalid");
        priorMask = ordinal;
        return { clip: record.clip, joint: record.joint, weight: finite(record.weight, 0, 1) };
    });
    let priorEvent = "";
    const events = snapshot.events.map(record => {
        keys(record, ["eventId", "clip", "timeSeconds", "name"]);
        if (!ID.test(record.eventId) || record.eventId <= priorEvent || !Number.isInteger(record.clip) || record.clip < 0
            || record.clip > 255)
            throw new RangeError("event identity is invalid");
        priorEvent = record.eventId;
        name(record.name, false);
        return { eventId: record.eventId, clip: record.clip, timeSeconds: finite(record.timeSeconds, 0, 86400), name: record.name };
    });
    return { baseAssetId: snapshot.baseAssetId, topologyHash: snapshot.topologyHash, restHash: snapshot.restHash,
        generation: snapshot.generation, joints, clips, masks, events };
}
function hex(bytes: Uint8Array): string { return Array.from(bytes, value => value.toString(16).padStart(2, "0")).join(""); }
function requireDigest(value: Uint8Array | ArrayBuffer): Uint8Array {
    const bytes = value instanceof ArrayBuffer ? new Uint8Array(value) : value;
    if (!(bytes instanceof Uint8Array) || bytes.length !== 32)
        throw new RangeError("artifact digest is invalid");
    return bytes.slice();
}
/** AX-ADB-045 */
export async function encodeRigAnimationOverrideArtifact(snapshot:
RigAnimationOverrideSnapshot, digestAdapter: OverrideArtifactDigest): Promise<OverrideArtifactResult> {
    if (typeof digestAdapter !== "function")
        throw new TypeError("artifact digest adapter is invalid");
    const override = canonicalOverride(snapshot), payload = { format: "axiom-animation-override", version: 1,
        policy: "lossless-sparse-v1", override };
    const payloadBytes = new TextEncoder().encode(JSON.stringify(payload));
    if (payloadBytes.length > MAX_BYTES)
        throw new RangeError("artifact payload is too large");
    const digest = hex(requireDigest(await digestAdapter(payloadBytes.slice())));
    const envelope = { ...payload, provenance: { algorithm: "SHA-256", digest } };
    const bytes = new TextEncoder().encode(JSON.stringify(envelope));
    if (bytes.length > MAX_BYTES)
        throw new RangeError("artifact envelope is too large");
    return Object.freeze({ bytes, digest, fileName: `${snapshot.baseAssetId}-${digest.slice(0, 12)}.axiom-animation.json` });
}
/** AX-ADB-046 */
export async function verifyRigAnimationOverrideArtifact(source: Uint8Array, digestAdapter: OverrideArtifactDigest): Promise<{
    readonly snapshot: RigAnimationOverrideSnapshot;
    readonly digest: string;
}> {
    if (!(source instanceof Uint8Array) || source.length < 2 || source.length > MAX_BYTES || typeof digestAdapter !== "function")
        throw new RangeError("artifact verification input is invalid");
    let parsed: unknown;
    try {
        parsed = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(source));
    }
    catch {
        throw new TypeError("artifact JSON is invalid");
    }
    keys(parsed, ["format", "version", "policy", "override", "provenance"]);
    const envelope = parsed as Record<string, unknown>;
    if (envelope["format"] !== "axiom-animation-override" || envelope["version"] !== 1 || envelope["policy"] !== "lossless-sparse-v1")
        throw new RangeError("artifact format is unsupported");
    keys(envelope["provenance"], ["algorithm", "digest"]);
    const provenance = envelope["provenance"] as Record<string, unknown>;
    if (provenance["algorithm"] !== "SHA-256" || typeof provenance["digest"] !== "string"
        || !HASH.test(provenance["digest"]))
        throw new RangeError("artifact provenance is invalid");
    const override = canonicalOverride(envelope["override"] as RigAnimationOverrideSnapshot);
    const payload = { format: "axiom-animation-override", version: 1, policy: "lossless-sparse-v1", override };
    const payloadBytes = new TextEncoder().encode(JSON.stringify(payload));
    const digest = hex(requireDigest(await digestAdapter(payloadBytes.slice())));
    if (digest !== provenance["digest"])
        throw new Error("artifact provenance mismatch");
    const canonical = new TextEncoder().encode(JSON.stringify({ ...payload, provenance: { algorithm: "SHA-256", digest } }));
    if (canonical.length !== source.length || canonical.some((value, index) => value !== source[index]))
        throw new RangeError("artifact bytes are not canonical");
    return Object.freeze({ snapshot: Object.freeze(override) as unknown as RigAnimationOverrideSnapshot, digest });
}
