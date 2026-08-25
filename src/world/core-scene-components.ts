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
    Object.freeze({ kind: "world.navigation-profile", version: 1, displayName: "Navigation profile", fields: Object.freeze([
        field("profileId", "string", "agent.default"), field("radius", "number", .4, .01, 100, "m"),
        field("height", "number", 1.8, .01, 100, "m"), field("maximumSlope", "number", 45, 0, 89, "deg"),
        field("stepHeight", "number", .3, 0, 10, "m"),
    ]) }),
    Object.freeze({ kind: "world.navigation-modifier", version: 1, displayName: "Navigation modifier", fields: Object.freeze([
        field("area", "string", "walkable"), field("cost", "number", 1, 0, 1000000), field("blocked", "boolean", false),
        field("linkTargetEntityId", "string", ""),
    ]) }),
    Object.freeze({ kind: "world.physics-body", version: 1, displayName: "Physics body", fields: Object.freeze([
        field("motion", "string", "static"), field("layer", "string", "default"), field("materialAssetId", "string", ""),
        field("mass", "number", 1, 0, 1000000, "kg"), field("constraints", "string", "none"),
    ]) }),
    Object.freeze({ kind: "world.physics-joint", version: 1, displayName: "Physics joint", fields: Object.freeze([
        field("jointType", "string", "distance"), field("connectedEntityId", "string", "00000000000000000000000000000000"),
        field("restLength", "number", 1, 0, 10000, "m"), field("compliance", "number", 0, 0, 1),
        field("maximumForce", "number", 0, 0, 1000000000, "N"), field("axisX", "number", 1, -1, 1),
        field("axisY", "number", 0, -1, 1), field("axisZ", "number", 0, -1, 1),
        field("minimumLimit", "number", -180, -100000, 100000), field("maximumLimit", "number", 180, -100000, 100000),
        field("motorSpeed", "number", 0, -100000, 100000),
    ]) }),
    Object.freeze({ kind: "world.camera-rail", version: 1, displayName: "Camera rail / viewport", fields: Object.freeze([
        field("pointsDataId", "string", "camera.rail.points"), field("blend", "string", "ease"), field("shakePreset", "string", "none"),
        field("viewport", "string", "full"), field("playerIndex", "number", 0, 0, 7),
    ]) }),
    Object.freeze({ kind: "world.lighting-probe", version: 1, displayName: "Lighting / reflection probe", fields: Object.freeze([
        field("bakeAssetId", "string", ""), field("radius", "number", 10, .01, 100000, "m"), field("reflection", "boolean", true),
        field("resolution", "number", 128, 16, 4096),
    ]) }),
    Object.freeze({ kind: "world.scene-variant", version: 1, displayName: "Scene variant", fields: Object.freeze([
        field("variantName", "string", "Base"), field("baseSceneId", "string", "00000000000000000000000000000000"),
        field("active", "boolean", true),
    ]) }),
    Object.freeze({ kind: "world.background-compile", version: 1, displayName: "Background compile policy", fields: Object.freeze([
        field("virtualization", "boolean", true), field("cellSize", "number", 100, 1, 10000, "m"),
        field("workerBudget", "number", 1, 1, 32), field("memoryBudgetMb", "number", 512, 16, 65536, "MiB"),
    ]) }),
    Object.freeze({ kind: "world.spawn", version: 1, displayName: "Spawn point", fields: Object.freeze([
        field("active", "boolean", true), field("spawnId", "string", "player.start"),
    ]) }),
]);

const ASSET_ID = /^[0-9a-f]{32}$/u, ENTITY_ID = /^(?:[0-9a-f]{32}|[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12})$/u;
/** AX-WLD-070 */
export function createCoreSceneComponentRecord(kind: "world.camera" | "world.collider" | "world.light" | "world.model" | "world.physics-body"
| "world.physics-joint" | "world.navigation-profile" | "world.navigation-modifier" | "world.camera-rail" | "world.lighting-probe"
| "world.scene-variant" | "world.background-compile" | "world.spawn",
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
    if (kind === "world.physics-body" && payload["materialAssetId"] !== "" && !ASSET_ID.test(payload["materialAssetId"] as string))
        throw new RangeError("Physics material Asset ID is invalid");
    if (kind === "world.physics-joint" && !ENTITY_ID.test(payload["connectedEntityId"] as string))
        throw new RangeError("Physics joint Entity ID is invalid");
    if (kind === "world.physics-joint" && (payload["minimumLimit"] as number) > (payload["maximumLimit"] as number))
        throw new RangeError("Physics joint limits are invalid");
    if (kind === "world.navigation-modifier" && payload["linkTargetEntityId"] !== ""
        && !ENTITY_ID.test(payload["linkTargetEntityId"] as string)) throw new RangeError("Navigation link Entity ID is invalid");
    if (kind === "world.lighting-probe" && payload["bakeAssetId"] !== "" && !ASSET_ID.test(payload["bakeAssetId"] as string))
        throw new RangeError("Lighting bake Asset ID is invalid");
    if (kind === "world.scene-variant" && !ENTITY_ID.test(payload["baseSceneId"] as string))
        throw new RangeError("Scene variant base Scene ID is invalid");
    return Object.freeze({ kind, version: 1, payload });
}
