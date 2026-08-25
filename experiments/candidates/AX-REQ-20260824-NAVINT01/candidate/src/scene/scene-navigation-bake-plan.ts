export type NavigationIntentKind = "bounds" | "surface" | "modifier" | "obstacle" | "link";

export interface Point3 { readonly x: number; readonly y: number; readonly z: number }
export interface Box3 { readonly min: Point3; readonly max: Point3 }
export interface SceneNavigationIntent {
    readonly id: string;
    readonly kind: NavigationIntentKind;
    readonly enabled: boolean;
    readonly bounds?: Box3;
    readonly inclusion?: "include" | "exclude";
    readonly areaKey?: string;
    readonly blocking?: boolean;
    readonly start?: Point3;
    readonly end?: Point3;
    readonly direction?: "one-way" | "bidirectional";
    readonly traversalCost?: number;
}
export interface NavigationAgentProfile {
    readonly id: string; readonly hash: string; readonly radius: number; readonly height: number;
    readonly maxSlopeDegrees: number; readonly maxStepHeight: number;
    readonly abilities: readonly string[];
}
export interface NavigationAreaCostTable {
    readonly id: string; readonly revision: number; readonly hash: string;
    readonly costs: readonly { readonly areaKey: string; readonly cost: number }[];
}
export interface SceneNavigationBakeInput {
    readonly sceneId: string; readonly sceneRevision: number; readonly geometryHash: string; readonly physicsHash: string;
    readonly agentProfile: NavigationAgentProfile; readonly areaCosts: NavigationAreaCostTable | null;
    readonly intents: readonly SceneNavigationIntent[];
}
export interface SceneNavigationBakePlan extends SceneNavigationBakeInput {
    readonly format: "AXNAVBAKEPLAN1"; readonly plannerVersion: 1; readonly intentCount: number;
    readonly productKey: string;
}
export type NavigationPlanDigest = (canonicalJson: string) => string | Promise<string>;

const UUID7 = /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/u;
const HASH = /^[0-9a-f]{64}$/u;
const KEY = /^[a-z][a-z0-9.-]{0,63}$/u;
const KINDS = new Set<NavigationIntentKind>(["bounds", "surface", "modifier", "obstacle", "link"]);
const ownKeys = (value: object): string[] => Reflect.ownKeys(value).map(String);
interface CandidateRecord extends Record<string, unknown> {
    x?: unknown; y?: unknown; z?: unknown; min?: unknown; max?: unknown; id?: unknown; kind?: unknown; enabled?: unknown;
    bounds?: unknown; inclusion?: unknown; areaKey?: unknown; blocking?: unknown; start?: unknown; end?: unknown;
    direction?: unknown; traversalCost?: unknown; hash?: unknown; radius?: unknown; height?: unknown;
    maxSlopeDegrees?: unknown; maxStepHeight?: unknown; abilities?: unknown; revision?: unknown; cost?: unknown; costs?: unknown;
    sceneId?: unknown; sceneRevision?: unknown; geometryHash?: unknown; physicsHash?: unknown; agentProfile?: unknown;
    areaCosts?: unknown; intents?: unknown;
}

function record(value: unknown, name: string, fields: readonly string[]): CandidateRecord {
    if (value === null || typeof value !== "object" || Object.getPrototypeOf(value) !== Object.prototype || !Object.isFrozen(value))
        throw new TypeError(`${name} must be a frozen plain record`);
    const descriptors = Object.getOwnPropertyDescriptors(value);
    if (Object.values(descriptors).some(d => d.get !== undefined || d.set !== undefined))
        throw new TypeError(`${name} cannot contain accessors`);
    const keys = ownKeys(value);
    if (keys.some(key => !fields.includes(key))) throw new RangeError(`${name} contains an unknown field`);
    return value as CandidateRecord;
}
function array(value: unknown, name: string, max: number): readonly unknown[] {
    if (!Array.isArray(value) || !Object.isFrozen(value) || value.length > max) throw new TypeError(`${name} must be a bounded frozen array`);
    for (let index = 0; index < value.length; index += 1) if (!(index in value)) throw new TypeError(`${name} cannot be sparse`);
    return value;
}
function uuid(value: unknown, name: string): string {
    if (typeof value !== "string" || !UUID7.test(value)) throw new RangeError(`${name} must be a lowercase UUIDv7`);
    return value;
}
function hash(value: unknown, name: string): string {
    if (typeof value !== "string" || !HASH.test(value)) throw new RangeError(`${name} must be a lowercase SHA-256 digest`);
    return value;
}
function finite(value: unknown, name: string, min: number, max: number): number {
    if (typeof value !== "number" || !Number.isFinite(value) || value < min || value > max)
        throw new RangeError(`${name} is outside its finite range`);
    return value;
}
function revision(value: unknown, name: string): number {
    if (!Number.isSafeInteger(value) || (value as number) < 1) throw new RangeError(`${name} must be a positive safe integer`);
    return value as number;
}
function key(value: unknown, name: string): string {
    if (typeof value !== "string" || !KEY.test(value)) throw new RangeError(`${name} must be a canonical area or ability key`);
    return value;
}
function point(value: unknown, name: string): Readonly<Point3> {
    const source = record(value, name, ["x", "y", "z"]);
    return Object.freeze({ x: finite(source.x, `${name}.x`, -1e9, 1e9),
        y: finite(source.y, `${name}.y`, -1e9, 1e9), z: finite(source.z, `${name}.z`, -1e9, 1e9) });
}
function box(value: unknown, name: string): Readonly<Box3> {
    const source = record(value, name, ["min", "max"]), min = point(source.min, `${name}.min`), max = point(source.max, `${name}.max`);
    if (min.x >= max.x || min.y >= max.y || min.z >= max.z) throw new RangeError(`${name} must have positive volume`);
    return Object.freeze({ min, max });
}
function samePoint(a: Point3, b: Point3): boolean { return a.x === b.x && a.y === b.y && a.z === b.z; }

function intent(value: unknown, rank: number): Readonly<SceneNavigationIntent> {
    const name = `intents[${rank}]`, source = record(value, name,
        ["id", "kind", "enabled", "bounds", "inclusion", "areaKey", "blocking", "start", "end", "direction", "traversalCost"]);
    const id = uuid(source.id, `${name}.id`), kind = source.kind;
    if (typeof kind !== "string" || !KINDS.has(kind as NavigationIntentKind)) throw new RangeError(`${name}.kind is invalid`);
    if (typeof source.enabled !== "boolean") throw new TypeError(`${name}.enabled must be boolean`);
    const common = { id, kind: kind as NavigationIntentKind, enabled: source.enabled };
    if (kind === "bounds") {
        if (ownKeys(source).some(k => !["id", "kind", "enabled", "bounds"].includes(k))) throw new RangeError(`${name} has fields invalid for bounds`);
        return Object.freeze({ ...common, bounds: box(source.bounds, `${name}.bounds`) });
    }
    if (kind === "surface") {
        if (source.inclusion !== "include" && source.inclusion !== "exclude") throw new RangeError(`${name}.inclusion is invalid`);
        if (ownKeys(source).some(k => !["id", "kind", "enabled", "bounds", "inclusion"].includes(k)))
            throw new RangeError(`${name} has fields invalid for surface`);
        return Object.freeze({ ...common, bounds: box(source.bounds, `${name}.bounds`), inclusion: source.inclusion });
    }
    if (kind === "modifier") {
        if (ownKeys(source).some(k => !["id", "kind", "enabled", "bounds", "areaKey"].includes(k)))
            throw new RangeError(`${name} has fields invalid for modifier`);
        return Object.freeze({ ...common, bounds: box(source.bounds, `${name}.bounds`), areaKey: key(source.areaKey, `${name}.areaKey`) });
    }
    if (kind === "obstacle") {
        if (typeof source.blocking !== "boolean") throw new TypeError(`${name}.blocking must be boolean`);
        if (ownKeys(source).some(k => !["id", "kind", "enabled", "bounds", "blocking"].includes(k)))
            throw new RangeError(`${name} has fields invalid for obstacle`);
        return Object.freeze({ ...common, bounds: box(source.bounds, `${name}.bounds`), blocking: source.blocking });
    }
    if (source.direction !== "one-way" && source.direction !== "bidirectional") throw new RangeError(`${name}.direction is invalid`);
    if (ownKeys(source).some(k => !["id", "kind", "enabled", "start", "end", "direction", "areaKey", "traversalCost"].includes(k)))
        throw new RangeError(`${name} has fields invalid for link`);
    const start = point(source.start, `${name}.start`), end = point(source.end, `${name}.end`);
    if (samePoint(start, end)) throw new RangeError(`${name} endpoints must differ`);
    return Object.freeze({ ...common, start, end, direction: source.direction, areaKey: key(source.areaKey, `${name}.areaKey`),
        traversalCost: finite(source.traversalCost, `${name}.traversalCost`, Number.MIN_VALUE, 1_000_000) });
}

function profile(value: unknown): Readonly<NavigationAgentProfile> {
    const source = record(value, "agentProfile", ["id", "hash", "radius", "height", "maxSlopeDegrees", "maxStepHeight", "abilities"]);
    const abilities = array(source.abilities, "agentProfile.abilities", 256).map((v, i) => key(v, `agentProfile.abilities[${i}]`)).sort();
    if (new Set(abilities).size !== abilities.length) throw new RangeError("agentProfile abilities must be unique");
    return Object.freeze({ id: uuid(source.id, "agentProfile.id"), hash: hash(source.hash, "agentProfile.hash"),
        radius: finite(source.radius, "agentProfile.radius", 0.001, 10_000), height: finite(source.height, "agentProfile.height", 0.001, 10_000),
        maxSlopeDegrees: finite(source.maxSlopeDegrees, "agentProfile.maxSlopeDegrees", 0, 89.999),
        maxStepHeight: finite(source.maxStepHeight, "agentProfile.maxStepHeight", 0, 10_000), abilities: Object.freeze(abilities) });
}
function costs(value: unknown): Readonly<NavigationAreaCostTable> | null {
    if (value === null) return null;
    const source = record(value, "areaCosts", ["id", "revision", "hash", "costs"]);
    const owned = array(source.costs, "areaCosts.costs", 4096).map((v, i) => {
        const row = record(v, `areaCosts.costs[${i}]`, ["areaKey", "cost"]);
        return Object.freeze({ areaKey: key(row.areaKey, `areaCosts.costs[${i}].areaKey`),
            cost: finite(row.cost, `areaCosts.costs[${i}].cost`, Number.MIN_VALUE, 1_000_000) });
    }).sort((a, b) => a.areaKey.localeCompare(b.areaKey));
    if (new Set(owned.map(v => v.areaKey)).size !== owned.length) throw new RangeError("areaCosts keys must be unique");
    return Object.freeze({ id: uuid(source.id, "areaCosts.id"), revision: revision(source.revision, "areaCosts.revision"),
        hash: hash(source.hash, "areaCosts.hash"), costs: Object.freeze(owned) });
}

/** Candidate AX-REQ-20260824-NAVINT01; production import forbidden. */
export function createSceneNavigationBakePlanner(digest: NavigationPlanDigest): Readonly<{
    plan(input: SceneNavigationBakeInput): Promise<SceneNavigationBakePlan>;
}> {
    if (typeof digest !== "function") throw new TypeError("digest must be a function");
    return Object.freeze({ async plan(input: SceneNavigationBakeInput): Promise<SceneNavigationBakePlan> {
        const source = record(input, "input", ["sceneId", "sceneRevision", "geometryHash", "physicsHash", "agentProfile", "areaCosts", "intents"]);
        const intents = array(source.intents, "intents", 100_000).map(intent).sort((a, b) => a.id.localeCompare(b.id));
        if (new Set(intents.map(v => v.id)).size !== intents.length) throw new RangeError("intent IDs must be unique");
        const authoritative = Object.freeze({ format: "AXNAVBAKEPLAN1" as const, plannerVersion: 1 as const,
            sceneId: uuid(source.sceneId, "sceneId"), sceneRevision: revision(source.sceneRevision, "sceneRevision"),
            geometryHash: hash(source.geometryHash, "geometryHash"), physicsHash: hash(source.physicsHash, "physicsHash"),
            agentProfile: profile(source.agentProfile), areaCosts: costs(source.areaCosts), intents: Object.freeze(intents), intentCount: intents.length });
        const productKey = await digest(JSON.stringify(authoritative));
        hash(productKey, "productKey");
        return Object.freeze({ ...authoritative, productKey });
    } });
}
