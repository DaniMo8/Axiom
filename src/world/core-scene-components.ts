import type { ComponentSchema, SceneComponentRecord } from "./component-schema-registry.ts";

const field = (name: string, type: "boolean" | "number" | "string", defaultValue: boolean | number | string,
minimum?: number, maximum?: number, unit?: string) => Object.freeze({ name, type, required: true, defaultValue,
    ...(minimum === undefined ? {} : { minimum }), ...(maximum === undefined ? {} : { maximum }),
    ...(unit === undefined ? {} : { unit }) });

/** Minimal durable Scene components shared by editor authoring and standalone compilation. */
export const CORE_SCENE_COMPONENT_SCHEMAS: readonly ComponentSchema[] = Object.freeze([
    Object.freeze({ kind: "world.camera", version: 1, displayName: "Camera", fields: Object.freeze([
        field("active", "boolean", false), field("fieldOfView", "number", 60, 10, 150, "deg"),
        field("nearClip", "number", .1, .001, 1000, "m"), field("farClip", "number", 1000, .01, 1000000, "m"),
    ]) }),
    Object.freeze({ kind: "world.collider", version: 1, displayName: "Collider", fields: Object.freeze([
        field("shape", "string", "box"), field("assetId", "string", ""), field("isTrigger", "boolean", false),
    ]) }),
    Object.freeze({ kind: "world.light", version: 1, displayName: "Light", fields: Object.freeze([
        field("active", "boolean", true), field("lightType", "string", "directional"),
        field("intensity", "number", 1, 0, 100000), field("color", "string", "#ffffff"),
        field("range", "number", 10, 0, 100000, "m"),
    ]) }),
    Object.freeze({ kind: "world.model", version: 1, displayName: "Model", fields: Object.freeze([
        field("assetId", "string", "00000000000000000000000000000000"), field("visible", "boolean", true),
    ]) }),
    Object.freeze({ kind: "world.spawn", version: 1, displayName: "Spawn point", fields: Object.freeze([
        field("active", "boolean", true), field("spawnId", "string", "player.start"),
    ]) }),
]);

const ASSET_ID = /^[0-9a-f]{32}$/u;
/** AX-WLD-070 */
export function createCoreSceneComponentRecord(kind: "world.camera" | "world.collider" | "world.light" | "world.model" | "world.spawn",
values: Readonly<Record<string, boolean | number | string>> = Object.freeze({})): SceneComponentRecord {
    const schema = CORE_SCENE_COMPONENT_SCHEMAS.find(value => value.kind === kind);
    if (schema === undefined || !Object.isFrozen(values) || Object.getPrototypeOf(values) !== Object.prototype)
        throw new TypeError("Core Scene component request is invalid");
    const allowed = new Set(schema.fields.map(value => value.name));
    if (Object.keys(values).some(name => !allowed.has(name)))
        throw new RangeError("Core Scene component field is unknown");
    const payload = Object.freeze(Object.fromEntries(schema.fields.map(value => [value.name,
        Object.hasOwn(values, value.name) ? values[value.name] : value.defaultValue])));
    if (kind === "world.model" && !ASSET_ID.test(payload["assetId"] as string)
        || kind === "world.collider" && payload["assetId"] !== "" && !ASSET_ID.test(payload["assetId"] as string))
        throw new RangeError("Core Scene Asset ID is invalid");
    return Object.freeze({ kind, version: 1, payload });
}
