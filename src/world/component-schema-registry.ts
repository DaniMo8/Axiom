import { canonicalizeProjectValue, decodeCanonicalProjectValue } from "../project/project-canonical.ts";
export type ComponentFieldType = "boolean" | "number" | "string" | "entity";
export interface ComponentFieldSchema {
    readonly name: string;
    readonly type: ComponentFieldType;
    readonly required: boolean;
    readonly defaultValue: unknown;
    readonly minimum?: number;
    readonly maximum?: number;
    readonly unit?: string;
    readonly entityComponent?: string;
}
export interface ComponentSchema {
    readonly kind: string;
    readonly version: number;
    readonly displayName: string;
    readonly fields: readonly ComponentFieldSchema[];
}
export interface SceneComponentRecord {
    readonly kind: string;
    readonly version: number;
    readonly payload: unknown;
}
export interface ValidatedSceneComponentRecord extends SceneComponentRecord {
    readonly known: boolean;
}
export interface ComponentMigration {
    readonly kind: string;
    readonly fromVersion: number;
    readonly toVersion: number;
    readonly migrate: (payload: unknown) => unknown;
}
export interface ComponentSchemaRegistry {
    readonly schemaCount: number;
    readonly byteLength: number;
    readonly closed: boolean;
}
interface State {
    schemas: ComponentSchema[];
    keys: string[];
    byteLength: number;
    closed: boolean;
}
const states = new WeakMap<ComponentSchemaRegistry, State>(), kindPattern = /^[a-z][a-z0-9-]*(?:\.[a-z][a-z0-9-]*)*$/u;
const fieldPattern = /^[a-z][A-Za-z0-9]*(?:\.[a-z][A-Za-z0-9]*)*$/u;
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/u;
const limits = { maximumDepth: 32, maximumNodes: 65536, maximumStringCodeUnits: 1048576, maximumOutputBytes: 8388608 } as const;
function clone(value: unknown): unknown {
    const text = canonicalizeProjectValue(value, limits);
    if (typeof value !== "object" || value === null)
        return typeof value === "number" && Object.is(value, -0) ? 0 : value;
    return decodeCanonicalProjectValue(new TextEncoder().encode(text), limits);
}
function freeze(value: unknown): unknown {
    if (typeof value !== "object" || value === null || Object.isFrozen(value))
        return value;
    for (const child of Object.values(value))
        freeze(child);
    return Object.freeze(value);
}
function exact(value: unknown, required: readonly string[], optional: readonly string[], label: string): Record<string, unknown> {
    if (typeof value !== "object" || value === null || Array.isArray(value) || !Object.isFrozen(value)
        || Object.getPrototypeOf(value) !== Object.prototype || Object.getOwnPropertySymbols(value).length > 0)
        throw new TypeError(`${label} is invalid`);
    const descriptors = Object.getOwnPropertyDescriptors(value), keys = Object.keys(descriptors), allowed = new Set([...required, ...optional]);
    if (required.some(key => !keys.includes(key)) || keys.some(key => !allowed.has(key))
        || Object.values(descriptors).some(descriptor => !("value" in descriptor) || !descriptor.enumerable))
        throw new TypeError(`${label} fields are invalid`);
    return value as Record<string, unknown>;
}
function requireRegistry(registry: ComponentSchemaRegistry): State {
    const state = states.get(registry);
    if (state === undefined || state.closed || !Object.isFrozen(registry))
        throw new TypeError("component schema registry is unavailable");
    return state;
}
/** AX-WLD-001 */
export function createComponentSchemaRegistry(input: readonly ComponentSchema[]): ComponentSchemaRegistry {
    if (!Array.isArray(input) || !Object.isFrozen(input) || input.length < 1 || input.length > 4096 || Object.keys(input).length !== input.length)
        throw new RangeError("component schema registry input is invalid");
    const schemas: ComponentSchema[] = [];
    for (const source of input) {
        const schema = exact(source, ["kind", "version", "displayName", "fields"], [], "component schema"), fields = schema["fields"];
        if (typeof schema["kind"] !== "string" || !kindPattern.test(schema["kind"]) || schema["kind"].length > 64
            || !Number.isInteger(schema["version"]) || (schema["version"] as number) < 1 || (schema["version"] as number) > 65535
            || typeof schema["displayName"] !== "string" || schema["displayName"].length < 1 || schema["displayName"].length > 128
            || !Array.isArray(fields) || !Object.isFrozen(fields) || fields.length > 256 || Object.keys(fields).length !== fields.length)
            throw new RangeError("component schema values are invalid");
        const names = new Set<string>();
        for (const sourceField of fields) {
            const field
            = exact(sourceField, ["name", "type", "required", "defaultValue"], ["minimum", "maximum", "unit", "entityComponent"], "component field");
            const name = field["name"], type = field["type"], minimum = field["minimum"], maximum = field["maximum"];
            if (typeof name !== "string" || !fieldPattern.test(name) || name.length > 64 || names.has(name)
                || !["boolean", "number", "string", "entity"].includes(type as string) || typeof field["required"] !== "boolean"
                || minimum !== undefined && (typeof minimum !== "number" || !Number.isFinite(minimum))
                || maximum !== undefined && (typeof maximum !== "number" || !Number.isFinite(maximum))
                || typeof minimum === "number" && typeof maximum === "number" && minimum > maximum
                || field["unit"] !== undefined && (typeof field["unit"] !== "string" || field["unit"].length < 1 || field["unit"].length > 32)
                || field["entityComponent"] !== undefined && (typeof field["entityComponent"] !== "string" || !kindPattern.test(field["entityComponent"])))
                throw new RangeError("component field values are invalid");
            names.add(name);
            clone(field["defaultValue"]);
        }
        schemas.push(freeze(clone(source)) as ComponentSchema);
    }
    schemas.sort((a, b) => a.kind < b.kind ? -1 : a.kind > b.kind ? 1 : a.version - b.version);
    for (let index = 0; index < schemas.length; index += 1) {
        const current = schemas[index]!, prior = schemas[index - 1];
        if (prior?.kind === current.kind ? current.version !== prior.version + 1 : current.version !== 1)
            throw new RangeError("component schema versions are duplicated or non-contiguous");
    }
    const keys = schemas
        .map(schema => `${schema.kind}\0${schema.version}`), byteLength = new TextEncoder().encode(canonicalizeProjectValue(schemas, limits)).byteLength;
    const state: State = { schemas, keys, byteLength, closed: false }, facade = Object.freeze(Object
        .defineProperties({}, { schemaCount: { enumerable: true, get: () => state.closed ? 0 : state.schemas.length }, byteLength: { enumerable: true,
            get: () => state.closed ? 0 : state.byteLength }, closed: { enumerable: true, get: () => state.closed } })) as ComponentSchemaRegistry;
    states.set(facade, state);
    return facade;
}
/** AX-WLD-002 */
export function resolveComponentSchema(registry: ComponentSchemaRegistry, kind: string, version: number): ComponentSchema | null {
    const state = requireRegistry(registry);
    if (typeof kind !== "string" || !kindPattern.test(kind) || !Number.isInteger(version) || version < 1 || version > 65535)
        throw new RangeError("component schema identity is invalid");
    const key = `${kind}\0${version}`;
    let low = 0, high = state.keys.length - 1;
    while (low <= high) {
        const middle = low + high >>> 1, value = state.keys[middle]!;
        if (value === key)
            return freeze(clone(state.schemas[middle])) as ComponentSchema;
        if (value < key)
            low = middle + 1;
        else
            high = middle - 1;
    }
    return null;
}
/** AX-WLD-003 */
export function validateSceneComponentRecord(registry: ComponentSchemaRegistry, record: SceneComponentRecord): ValidatedSceneComponentRecord {
    const data = exact(record, ["kind", "version", "payload"], [], "scene component"), kind = data["kind"], version = data["version"];
    if (typeof kind !== "string" || !kindPattern.test(kind) || !Number.isInteger(version) || typeof version !== "number" || version < 1 || version > 65535)
        throw new RangeError("scene component identity is invalid");
    const payload = clone(data["payload"]), schema = resolveComponentSchema(registry, kind, version);
    if (schema !== null) {
        if (typeof payload !== "object" || payload === null || Array.isArray(payload))
            throw new TypeError("known payload is invalid");
        const values = payload as Record<string, unknown>, fields = new Map(schema.fields.map(field => [field.name, field]));
        if (Object.keys(values).some(key => !fields.has(key)))
            throw new RangeError("known payload has unknown fields");
        for (const field of schema.fields) {
            const present = Object.hasOwn(values, field.name), value = present ? values[field.name] : field.defaultValue;
            if (!present && field.required)
                throw new RangeError("required component field is missing");
            if (field.type === "boolean" && typeof value !== "boolean" || field.type === "number" && (typeof value !== "number" || !Number.isFinite(value))
                || field.type === "string" && typeof value !== "string" || field.type === "entity" && (typeof value !== "string" || !uuidPattern.test(value)))
                throw new RangeError("component field type is invalid");
            if (typeof value === "number" && (field.minimum !== undefined && value < field.minimum || field.maximum !== undefined && value > field.maximum))
                throw new RangeError("component field range is invalid");
        }
    }
    return Object.freeze({ kind, version, payload: freeze(payload), known: schema !== null });
}
/** AX-WLD-041 */
export function migrateSceneComponentRecord(registry: ComponentSchemaRegistry,
record: SceneComponentRecord, targetVersion: number, migrations: readonly ComponentMigration[]): ValidatedSceneComponentRecord {
    const source = validateSceneComponentRecord(registry, record);
    if (!source.known || !Number.isInteger(targetVersion) || targetVersion < source.version || targetVersion > 65535
        || !Array.isArray(migrations) || !Object.isFrozen(migrations)
        || migrations.length !== targetVersion - source.version)
        throw new RangeError("component migration request is invalid");
    let current = source;
    for (let index = 0; index < migrations.length; index += 1) {
        const step = migrations[index]!, expectedFrom = source.version + index;
        if (typeof step !== "object" || step === null || !Object.isFrozen(step)
            || Object.keys(step).sort().join("\0") !== "fromVersion\0kind\0migrate\0toVersion"
            || step.kind !== source.kind || step.fromVersion !== expectedFrom || step.toVersion !== expectedFrom + 1
            || typeof step.migrate !== "function")
            throw new RangeError("component migration path is invalid");
        current = validateSceneComponentRecord(registry, Object.freeze({ kind: source.kind,
            version: step.toVersion, payload: step.migrate(current.payload) }));
        if (!current.known)
            throw new RangeError("component migration target schema is unknown");
    }
    return current;
}
/** AX-WLD-004 */
export function destroyComponentSchemaRegistry(registry: ComponentSchemaRegistry): void {
    const state = states.get(registry);
    if (state === undefined || !Object.isFrozen(registry))
        throw new TypeError("component schema registry is foreign");
    if (!state.closed) {
        state.closed = true;
        state.schemas = [];
        state.keys = [];
        state.byteLength = 0;
    }
}
