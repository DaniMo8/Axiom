import { canonicalizeProjectValue, decodeCanonicalProjectValue } from "../project/project-canonical.ts";
import { sha256ProjectBytes, type ProjectSha256Adapter } from "../project/project-digest.ts";
export interface SceneRollbackFlag {
    readonly id: string;
    readonly value: boolean;
}
export interface SceneRollbackTokenV2 {
    readonly magic: "AXIOM_SCENE_ROLLBACK";
    readonly schemaVersion: 2;
    readonly sceneId: string;
    readonly generation: number;
    readonly flags: readonly Readonly<SceneRollbackFlag>[];
}
const limits = { maximumDepth: 8, maximumNodes: 262150,
    maximumStringCodeUnits: 128, maximumOutputBytes: 1048576 } as const;
const uuidV7 = /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/u;
const flagId = /^[a-z][a-z0-9._-]{0,127}$/u;
const digestPattern = /^[0-9a-f]{64}$/u;
const encoder = new TextEncoder();
function rollbackObject(value: unknown, label: string): Record<string, unknown> {
    if (typeof value !== "object" || value === null || Array.isArray(value)
        || (Object.getPrototypeOf(value) !== Object.prototype && Object.getPrototypeOf(value) !== null)
        || Object.getOwnPropertySymbols(value).length !== 0)
        throw new TypeError(`${label} must be a plain object`);
    const descriptors = Object.getOwnPropertyDescriptors(value);
    for (const descriptor of Object.values(descriptors))
        if (!("value" in descriptor) || !descriptor.enumerable)
            throw new TypeError(`${label} must contain enumerable data properties`);
    return value as Record<string, unknown>;
}
function exactRollbackKeys(value: Record<string, unknown>, keys: readonly string[], label: string): void {
    const actual = Object.keys(value).sort(), expected = [...keys].sort();
    if (actual.length !== expected.length || actual.some((key, index) => key !== expected[index]))
        throw new TypeError(`${label} fields are invalid`);
}
function rollbackFlags(value: unknown, requireFrozen: boolean): readonly Readonly<SceneRollbackFlag>[] {
    if (!Array.isArray(value) || value.length > 65535 || Object.keys(value).length !== value.length
        || Reflect.ownKeys(Object.getOwnPropertyDescriptors(value)).length !== value.length + 1
        || (requireFrozen && !Object.isFrozen(value)))
        throw new TypeError("scene rollback flags must be a bounded dense array");
    const owned = new Array<Readonly<SceneRollbackFlag>>(value.length), seen = new Set<string>();
    for (let index = 0; index < value.length; index += 1) {
        const source = rollbackObject(value[index], "scene rollback flag");
        exactRollbackKeys(source, ["id", "value"], "scene rollback flag");
        if (requireFrozen && !Object.isFrozen(source))
            throw new TypeError("scene rollback flag must be frozen");
        if (typeof source["id"] !== "string" || !flagId.test(source["id"]))
            throw new RangeError("scene rollback flag ID is invalid");
        if (typeof source["value"] !== "boolean")
            throw new TypeError("scene rollback flag value is invalid");
        if (seen.has(source["id"]))
            throw new RangeError("scene rollback flag ID is duplicated");
        seen.add(source["id"]);
        owned[index] = Object.freeze({ id: source["id"], value: source["value"] });
    }
    owned.sort((left, right) => left.id < right.id ? -1 : left.id > right.id ? 1 : 0);
    return Object.freeze(owned);
}
function createOwnedRollbackToken(sceneId: unknown, generation: unknown, flags: unknown, requireFrozen: boolean): SceneRollbackTokenV2 {
    if (typeof sceneId !== "string" || !uuidV7.test(sceneId))
        throw new RangeError("scene rollback scene ID is invalid");
    if (typeof generation !== "number" || !Number.isSafeInteger(generation) || generation < 0)
        throw new RangeError("scene rollback generation is invalid");
    return Object.freeze({ magic: "AXIOM_SCENE_ROLLBACK", schemaVersion: 2,
        sceneId, generation, flags: rollbackFlags(flags, requireFrozen) });
}
function validateRollbackToken(value: unknown): SceneRollbackTokenV2 {
    const token = rollbackObject(value, "scene rollback token");
    exactRollbackKeys(token, ["magic", "schemaVersion", "sceneId", "generation", "flags"], "scene rollback token");
    if (token["magic"] !== "AXIOM_SCENE_ROLLBACK" || token["schemaVersion"] !== 2)
        throw new Error("scene rollback token schema is unsupported");
    const owned = createOwnedRollbackToken(token["sceneId"], token["generation"], token["flags"], false);
    for (let index = 1; index < (token["flags"] as unknown[]).length; index += 1)
        if (((token["flags"] as Record<string, unknown>[])[index - 1]?.["id"] as string)
            >= ((token["flags"] as Record<string, unknown>[])[index]?.["id"] as string))
            throw new Error("scene rollback flags are not canonical");
    return owned;
}
/** AX-FLW-001 */
export function createSceneRollbackToken(sceneId: string, generation: number, flags: readonly Readonly<SceneRollbackFlag>[]): SceneRollbackTokenV2 {
    return createOwnedRollbackToken(sceneId, generation, flags, true);
}
/** AX-FLW-002 */
export async function encodeSceneRollbackToken(token: SceneRollbackTokenV2, adapter: ProjectSha256Adapter): Promise<Uint8Array> {
    const owned = validateRollbackToken(token), payloadText = canonicalizeProjectValue(owned, limits);
    const digest = await sha256ProjectBytes(encoder.encode(payloadText), adapter);
    const envelope = { digest, magic: "AXIOM_SCENE_ROLLBACK_TOKEN", payload: owned };
    return encoder.encode(canonicalizeProjectValue(envelope, limits));
}
/** AX-FLW-003 */
export async function decodeSceneRollbackToken(bytes: Uint8Array, adapter: ProjectSha256Adapter): Promise<SceneRollbackTokenV2> {
    if (!(bytes instanceof Uint8Array) || bytes.byteLength < 2 || bytes.byteLength > 1048576)
        throw new RangeError("scene rollback token bytes are invalid");
    const snapshot = bytes.slice(), envelope = rollbackObject(decodeCanonicalProjectValue(snapshot, limits), "scene rollback envelope");
    exactRollbackKeys(envelope, ["digest", "magic", "payload"], "scene rollback envelope");
    if (envelope["magic"] !== "AXIOM_SCENE_ROLLBACK_TOKEN" || typeof envelope["digest"] !== "string"
        || !digestPattern.test(envelope["digest"]))
        throw new Error("scene rollback envelope is invalid");
    const payload = rollbackObject(envelope["payload"], "scene rollback payload");
    const payloadText = canonicalizeProjectValue(payload, limits);
    const actualDigest = await sha256ProjectBytes(encoder.encode(payloadText), adapter);
    if (actualDigest !== envelope["digest"])
        throw new Error("scene rollback digest mismatch");
    if (payload["schemaVersion"] === 1) {
        exactRollbackKeys(payload, ["magic", "schemaVersion", "sceneId", "flags"], "scene rollback v1 payload");
        if (payload["magic"] !== "AXIOM_SCENE_ROLLBACK")
            throw new Error("scene rollback token schema is unsupported");
        return createOwnedRollbackToken(payload["sceneId"], 0, payload["flags"], false);
    }
    return validateRollbackToken(payload);
}
