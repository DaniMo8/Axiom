export type WorldMediaEmitterKind = "audio" | "vfx";
export interface WorldMediaComponentFieldSchema {
    readonly name: string;
    readonly type: "boolean" | "number" | "string";
    readonly required: boolean;
    readonly defaultValue: unknown;
    readonly minimum?: number;
    readonly maximum?: number;
}
export interface WorldMediaComponentSchema {
    readonly kind: string;
    readonly version: number;
    readonly displayName: string;
    readonly fields: readonly WorldMediaComponentFieldSchema[];
}
export interface WorldMediaComponentRecord {
    readonly kind: string;
    readonly version: number;
    readonly payload: unknown;
}
export interface WorldMediaEntity {
    readonly id: string;
    readonly name: string;
    readonly parentId: string | null;
    readonly siblingOrder: number;
    readonly enabled: boolean;
    readonly visible: boolean;
    readonly locked: boolean;
    readonly components: readonly WorldMediaComponentRecord[];
}
export interface WorldMediaSceneSnapshot {
    readonly sceneId: string;
    readonly revision: number;
    readonly entities: readonly WorldMediaEntity[];
}
export interface WorldMediaEmitterPlacementDraft {
    readonly name: string;
    readonly count: number;
    readonly x: number;
    readonly y: number;
    readonly z: number;
    readonly stepX: number;
    readonly stepY: number;
    readonly stepZ: number;
}
export interface WorldMediaEmitterPlacementReceipt {
    readonly firstEntityId: string;
    readonly entityIds: readonly string[];
    readonly entityCount: number;
    readonly revision: number;
}
export type WorldMediaEmitterPlacementOutcome = Readonly<{
    readonly status: "outcome";
    readonly receipt: WorldMediaEmitterPlacementReceipt;
}> | Readonly<{
    readonly status: "no-outcome";
}> | Readonly<{
    readonly status: "unknown";
}>;
export type WorldMediaSceneReadAdapter = (session: object) => WorldMediaSceneSnapshot;
export type WorldMediaSceneCreateAdapter = (session: object, expectedRevision: number, entities: readonly WorldMediaEntity[]) => void;
export interface WorldMediaEmitterPlacementCommand {
    readonly place: (intentDigest:
    string, assetId: string, kind: WorldMediaEmitterKind, draft: WorldMediaEmitterPlacementDraft, sceneId: string, expectedRevision: number) => void;
    readonly lookup: (intentDigest: string) => WorldMediaEmitterPlacementOutcome;
}
export interface WorldMediaEmitterPlacementDefinition {
    readonly schemas: readonly WorldMediaComponentSchema[];
    readonly bind: (session: object, id: () => string) => WorldMediaEmitterPlacementCommand;
}
const HASH = /^[0-9a-f]{64}$/u, ASSET_ID
= /^[0-9a-f]{32}$/u, UUID7 = /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/u, CONTROL = /[\u0000-\u001f\u007f-\u009f]/u;
function field(name: string,
type: "boolean" | "number" | "string", defaultValue: unknown, required = true, minimum?: number, maximum?: number): WorldMediaComponentFieldSchema {
    return Object.freeze({ name, type, required, defaultValue,
        ...(minimum === undefined ? {} : { minimum }), ...(maximum === undefined ? {} : { maximum }) });
}
function createSchemas(): readonly WorldMediaComponentSchema[] {
    return Object.freeze([
        Object.freeze({ kind: "world.placement-intent", version: 1, displayName: "Placement intent", fields: Object.freeze([
                field("intentDigest", "string", "0".repeat(64)), field("assetId", "string", "0".repeat(32)), field("assetKind", "string", "audio"),
                field("placementIndex", "number", 0, true, 0, 4095), field("placementCount", "number", 1, true, 1, 4096),
                field("createdRevision", "number", 1, true, 1, Number.MAX_SAFE_INTEGER)
            ]) }),
        Object.freeze({ kind: "audio.source", version: 1, displayName: "Audio source", fields: Object.freeze([
                field("enabled", "boolean", true), field("autoplay", "boolean", false), field("loop", "boolean", false),
                field("bus", "string", "effects"), field("gain", "number", 1, true, 0, 4), field("pitch", "number", 1, true, .125, 8),
                field("spatialMode", "string", "hrtf"), field("referenceDistance", "number", 1, true, .001, 100000),
                field("maximumDistance", "number", 100, true, .001, 100000)
            ]) }),
        Object.freeze({ kind: "vfx.emitter", version: 1, displayName: "VFX emitter", fields: Object.freeze([
                field("enabled", "boolean", true), field("autoplay", "boolean", true), field("loop", "boolean", true),
                field("intensity", "number", 1, true, 0, 1000), field("qualityPolicy", "string", "game-default")
            ]) })
    ]);
}
function ownDraft(input: unknown): WorldMediaEmitterPlacementDraft {
    if (input === null || typeof input !== "object"
        || Object.getPrototypeOf(input) !== Object.prototype || !Object.isFrozen(input))
        throw new TypeError("Media emitter placement draft is invalid");
    const keys = ["name", "count", "x", "y", "z", "stepX", "stepY", "stepZ"], descriptors = Object.getOwnPropertyDescriptors(input);
    if (Reflect.ownKeys(descriptors).length !== keys.length || Reflect.ownKeys(descriptors).some(key => typeof key !== "string")
        || keys.some(key => descriptors[key] === undefined || !("value" in descriptors[key]!)))
        throw new TypeError("Media emitter draft shape is invalid");
    const value = input as WorldMediaEmitterPlacementDraft, numbers = [value.x, value.y, value.z, value.stepX, value.stepY, value.stepZ];
    if (typeof value.name !== "string" || value.name !== value.name.normalize("NFC") || value.name.trim() !== value.name
        || value.name.length < 1 || Array.from(value.name).length > 128 || CONTROL.test(value.name) || !Number.isSafeInteger(value.count)
        || value.count < 1 || value.count > 4096 || numbers.some(number => typeof number !== "number" || !Number.isFinite(number)
        || Math.abs(number) > 100000) || [[value.x,
            value.stepX], [value.y, value.stepY], [value.z, value.stepZ]].some(([origin, step]) => Math.abs(origin! + step! * (value.count - 1)) > 100000))
        throw new RangeError("Media emitter draft value is invalid");
    return Object.freeze({ name: value.name, count: value.count, x: value.x, y: value.y, z: value.z,
        stepX: value.stepX, stepY: value.stepY, stepZ: value.stepZ });
}
function component(kind: string, payload: Readonly<Record<string, unknown>>): WorldMediaComponentRecord {
    return Object.freeze({ kind, version: 1, payload });
}
function compose(ids: readonly string[], intentDigest: string, assetId:
string, kind: WorldMediaEmitterKind, draft: WorldMediaEmitterPlacementDraft, siblingOrder: number, revision: number): readonly WorldMediaEntity[] {
    return Object.freeze(ids.map((id, index) => {
        const media = kind === "audio" ? component("audio.source", Object.freeze({ enabled: true, autoplay: false, loop: false, bus: "effects",
            gain: 1, pitch: 1, spatialMode: "hrtf", referenceDistance: 1, maximumDistance: 100 })) :
            component("vfx.emitter", Object.freeze({ enabled: true, autoplay: true, loop: true, intensity: 1, qualityPolicy: "game-default" }));
        return Object.freeze({ id, name: draft.count === 1 ? draft.name : `${draft.name} ${index + 1}`, parentId: null,
            siblingOrder: siblingOrder + index, enabled: true, visible: true, locked: false, components: Object.freeze([
                component("world.identity", Object.freeze({ enabled: true })), component("world.transform", Object.freeze({
                    positionX: draft.x + draft.stepX * index, positionY: draft.y + draft.stepY * index, positionZ: draft.z + draft.stepZ * index,
                    rotationX: 0, rotationY: 0, rotationZ: 0, scaleX: 1, scaleY: 1, scaleZ: 1
                })),
                component("world.placement-intent", Object.freeze({ intentDigest, assetId, assetKind: kind, placementIndex: index,
                    placementCount: draft.count, createdRevision: revision })), media
            ]) });
    }));
}
function lookup(read: WorldMediaSceneReadAdapter, session: object, intentDigest: string): WorldMediaEmitterPlacementOutcome {
    if (!HASH.test(intentDigest))
        throw new TypeError("Media emitter intent is invalid");
    const matches: Array<{
        id: string;
        index: number;
        count: number;
        revision: number;
        assetId: string;
        kind: string;
        media: boolean;
    }> = [];
    for (const entity of read(session).entities) {
        const intent = entity.components.find(value => value.kind === "world.placement-intent");
        if (intent === undefined || typeof intent.payload !== "object" || intent.payload === null)
            continue;
        const value = intent.payload as Record<string, unknown>;
        if (value["intentDigest"] !== intentDigest)
            continue;
        const kind = value["assetKind"] as string;
        matches.push({ id: entity.id, index: value["placementIndex"] as number,
            count: value["placementCount"] as number, revision: value["createdRevision"] as number, assetId: value["assetId"] as string,
            kind, media: entity.components.some(item => item.kind === (kind === "audio" ? "audio.source" : kind === "vfx" ? "vfx.emitter" : "")) });
    }
    if (matches.length === 0)
        return Object.freeze({ status: "no-outcome" });
    matches.sort((a, b) => a.index - b.index);
    const first = matches[0]!, valid = Number.isSafeInteger(first.count) && matches.length === first.count && first.count >= 1 && first.count <= 4096
        && ASSET_ID.test(first.assetId) && (first.kind === "audio" || first.kind === "vfx") && Number.isSafeInteger(first.revision) && first.revision >= 1
        && matches.every((value, index) => value.index === index && value.count === first.count && value.revision === first.revision
            && value.assetId === first.assetId && value.kind === first.kind && value.media);
    if (!valid)
        return Object.freeze({ status: "unknown" });
    const entityIds = Object.freeze(matches.map(value => value.id));
    return Object.freeze({ status: "outcome", receipt: Object.freeze({ firstEntityId: entityIds[0]!, entityIds,
            entityCount: entityIds.length, revision: first.revision }) });
}
function bind(read: WorldMediaSceneReadAdapter, create: WorldMediaSceneCreateAdapter, session: object, id: () => string): WorldMediaEmitterPlacementCommand {
    if (session === null || typeof session !== "object" || !Object.isFrozen(session)
        || typeof id !== "function" || !Object.isFrozen(id))
        throw new TypeError("Media emitter binding is invalid");
    return Object.freeze({ place: Object.freeze((intentDigest:
    string, assetId: string, kind: WorldMediaEmitterKind, draftInput: WorldMediaEmitterPlacementDraft, sceneId: string, expectedRevision: number) => {
            if (!HASH.test(intentDigest) || !ASSET_ID.test(assetId) || kind !== "audio" && kind !== "vfx" || !UUID7.test(sceneId)
                || !Number.isSafeInteger(expectedRevision) || expectedRevision < 0)
                throw new TypeError("Media emitter placement input is invalid");
            const draft = ownDraft(draftInput), current = read(session);
            if (current.sceneId !== sceneId || current.revision !== expectedRevision)
                throw new RangeError("The active Scene changed before media placement");
            if (lookup(read, session, intentDigest).status !== "no-outcome")
                throw new RangeError("Media emitter placement intent already exists");
            const ids = Object.freeze(Array.from({ length: draft.count }, () => id()));
            if (new Set(ids).size !== ids.length || ids.some(value => !UUID7.test(value)))
                throw new RangeError("Media emitter identity is invalid");
            create(session, expectedRevision, compose(ids,
            intentDigest, assetId, kind, draft, current.entities.filter(entity => entity.parentId === null).length, expectedRevision + 1));
        }), lookup: Object.freeze((intentDigest: string) => lookup(read, session, intentDigest)) });
}
/** AX-WLD-068 */
export function createWorldMediaEmitterPlacementDefinition(read:
WorldMediaSceneReadAdapter, create: WorldMediaSceneCreateAdapter): WorldMediaEmitterPlacementDefinition {
    if (typeof read !== "function" || typeof create !== "function" || !Object.isFrozen(read) || !Object.isFrozen(create))
        throw new TypeError("Media emitter Scene adapters must be frozen functions");
    const schemaValues = createSchemas();
    return Object.freeze({ schemas: schemaValues, bind: Object.freeze((session: object, id: () => string) => bind(read, create, session, id)) });
}
