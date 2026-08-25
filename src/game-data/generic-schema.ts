import { canonicalizeProjectValue, decodeCanonicalProjectValue } from "../project/project-canonical.ts";
type ScalarDefault = boolean | number | string;
interface Base {
    readonly docs: string;
}
export type GenericSchemaDescriptor = Readonly<Base & {
    kind: "boolean";
    defaultValue: boolean;
}> | Readonly<Base & {
    kind: "number";
    minimum: number;
    maximum: number;
    unit: string;
    defaultValue: number;
}> | Readonly<Base & {
    kind: "string";
    maximumLength: number;
    defaultValue: string;
}> | Readonly<Base & {
    kind: "vector2" | "vector3" | "vector4";
    minimum: number;
    maximum: number;
    unit: string;
    defaultValue: readonly number[];
}> | Readonly<Base & {
    kind: "enum";
    values: readonly string[];
    defaultValue: string;
}> | Readonly<Base & {
    kind: "reference";
    namespace: string;
    nullable: boolean;
    defaultValue: string | null;
}> | Readonly<Base & {
    kind: "record";
    fields: readonly Readonly<{
        id: string;
        schema: GenericSchemaDescriptor;
    }>[];
}> | Readonly<Base & {
    kind: "array";
    minimumLength: number;
    maximumLength: number;
    item: GenericSchemaDescriptor;
    defaultValue: readonly unknown[];
}>;
export interface GenericSchemaMigration {
    readonly fromVersion: number;
    readonly toVersion: number;
    readonly migrate: (value: unknown) => unknown;
}
export interface GenericSchemaDefinition {
    readonly id: string;
    readonly version: number;
    readonly root: GenericSchemaDescriptor;
    readonly migrations: readonly GenericSchemaMigration[];
}
export interface GenericSchema {
    readonly version: number;
    readonly closed: boolean;
}
type VectorDescriptor = Extract<GenericSchemaDescriptor, {
    kind: "vector2" | "vector3" | "vector4";
}>;
type ArrayDescriptor = Extract<GenericSchemaDescriptor, {
    kind: "array";
}>;
interface State {
    definition: GenericSchemaDefinition | null;
    closed: boolean;
}
const states = new WeakMap<GenericSchema, State>(), idPattern = /^[a-z][a-z0-9]*(?:[.-][a-z0-9]+)*$/u;
const limits = Object.freeze({ maximumDepth: 64, maximumNodes: 1000000, maximumStringCodeUnits: 1048576, maximumOutputBytes: 16777216 });
function isVector(value: GenericSchemaDescriptor): value is VectorDescriptor {
    return value.kind === "vector2" || value.kind === "vector3" || value.kind === "vector4";
}
function deepFreeze<T>(value: T): T {
    if (Array.isArray(value))
        return Object.freeze(value.map(deepFreeze)) as T;
    if (typeof value === "object" && value !== null) {
        const out: Record<string, unknown> = {};
        for (const [key, child] of Object.entries(value))
            out[key] = deepFreeze(child);
        return Object.freeze(out) as T;
    }
    return value;
}
function requireSchema(owner: GenericSchema): GenericSchemaDefinition {
    const state = states.get(owner);
    if (state === undefined || state.closed || state.definition === null
        || !Object.isFrozen(owner)) {
        throw new TypeError("generic schema is closed or foreign");
    }
    return state.definition;
}
function validateDescriptor(descriptor: GenericSchemaDescriptor, depth: number, budget: {
    count: number;
}): void {
    if (!Object.isFrozen(descriptor) || depth > 32 || ++budget.count > 4096 || typeof descriptor.docs !== "string"
        || descriptor.docs.length > 4096)
        throw new TypeError("generic schema descriptor is invalid");
    if (descriptor.kind === "boolean") {
        if (typeof descriptor.defaultValue !== "boolean")
            throw new TypeError("boolean default is invalid");
        return;
    }
    if (descriptor.kind === "number") {
        if (![descriptor.minimum, descriptor.maximum, descriptor.defaultValue].every(Number.isFinite)
            || descriptor.minimum > descriptor.maximum || descriptor.defaultValue < descriptor.minimum || descriptor.defaultValue > descriptor.maximum
            || typeof descriptor.unit !== "string" || descriptor.unit.length > 32)
            throw new RangeError("number descriptor is invalid");
        return;
    }
    if (isVector(descriptor)) {
        const size = Number(descriptor.kind.slice(-1));
        if (!Number.isFinite(descriptor.minimum) || !Number.isFinite(descriptor.maximum) || descriptor.minimum > descriptor.maximum
            || !Object.isFrozen(descriptor.defaultValue) || descriptor.defaultValue.length !== size
            || descriptor.defaultValue.some(value => !Number.isFinite(value) || value < descriptor.minimum || value > descriptor.maximum)
            || typeof descriptor.unit !== "string" || descriptor.unit.length > 32)
            throw new RangeError("vector descriptor is invalid");
        return;
    }
    if (descriptor.kind === "string") {
        if (!Number.isSafeInteger(descriptor.maximumLength) || descriptor.maximumLength < 0
            || descriptor.maximumLength > 1048576 || typeof descriptor.defaultValue !== "string"
            || descriptor.defaultValue.length > descriptor.maximumLength)
            throw new RangeError("string descriptor is invalid");
        return;
    }
    if (descriptor.kind === "enum") {
        if (!Object.isFrozen(descriptor.values) || descriptor.values.length < 1 || descriptor.values.length > 1024
            || new Set(descriptor.values).size !== descriptor.values.length || descriptor.values.some(value => !idPattern.test(value))
            || !descriptor.values.includes(descriptor.defaultValue))
            throw new RangeError("enum descriptor is invalid");
        return;
    }
    if (descriptor.kind === "reference") {
        if (!idPattern.test(descriptor.namespace) || typeof descriptor.nullable !== "boolean"
            || descriptor.defaultValue !== null && (typeof descriptor.defaultValue !== "string" || !idPattern.test(descriptor.defaultValue))
            || !descriptor.nullable && descriptor.defaultValue === null)
            throw new RangeError("reference descriptor is invalid");
        return;
    }
    if (descriptor.kind === "record") {
        if (!Object.isFrozen(descriptor.fields) || descriptor.fields.length > 1024) {
            throw new RangeError("record fields are invalid");
        }
        const ids = new Set<string>();
        for (const field of descriptor.fields) {
            if (!Object.isFrozen(field) || !idPattern.test(field.id) || ids.has(field.id))
                throw new TypeError("record field is invalid");
            ids.add(field.id);
            validateDescriptor(field.schema, depth + 1, budget);
        }
        return;
    }
    const array = descriptor as ArrayDescriptor;
    if (!Number.isSafeInteger(array.minimumLength) || !Number.isSafeInteger(array.maximumLength) || array.minimumLength < 0
        || array.maximumLength < array.minimumLength || array.maximumLength > 100000 || !Object.isFrozen(array.defaultValue)
        || array.defaultValue.length < array.minimumLength || array.defaultValue.length > array.maximumLength)
        throw new RangeError("array descriptor is invalid");
    validateDescriptor(array.item, depth + 1, budget);
    for (const value of array.defaultValue)
        validateValue(array.item, value);
}
function validateValue(schema: GenericSchemaDescriptor, value: unknown): unknown {
    if (schema.kind === "boolean") {
        if (typeof value !== "boolean")
            throw new TypeError("boolean value is invalid");
        return value;
    }
    if (schema.kind === "number") {
        if (typeof value !== "number" || !Number.isFinite(value) || value < schema.minimum || value > schema.maximum)
            throw new RangeError("number value is invalid");
        return Object.is(value, -0) ? 0 : value;
    }
    if (isVector(schema)) {
        const expected = Number(schema.kind.slice(-1));
        if (!Array.isArray(value) || value.length !== expected)
            throw new RangeError("vector value is invalid");
        return Object.freeze(value.map(item => {
            if (typeof item !== "number" || !Number.isFinite(item) || item < schema.minimum || item > schema.maximum)
                throw new RangeError("vector component is invalid");
            return Object.is(item, -0) ? 0 : item;
        }));
    }
    if (schema.kind === "string") {
        if (typeof value !== "string" || value.length > schema.maximumLength) {
            throw new RangeError("string value is invalid");
        }
        return value;
    }
    if (schema.kind === "enum") {
        if (typeof value !== "string" || !schema.values.includes(value)) {
            throw new RangeError("enum value is invalid");
        }
        return value;
    }
    if (schema.kind === "reference") {
        if (value === null && schema.nullable)
            return null;
        if (typeof value !== "string" || !idPattern.test(value))
            throw new RangeError("reference value is invalid");
        return value;
    }
    if (schema.kind === "record") {
        if (typeof value !== "object" || value === null || Array.isArray(value))
            throw new TypeError("record value is invalid");
        const record = value as Record<string, unknown>, expected = schema.fields.map(field => field.id).sort();
        if (JSON.stringify(Object.keys(record).sort()) !== JSON.stringify(expected))
            throw new TypeError("record fields are not exact");
        return Object.freeze(Object.fromEntries(schema.fields.map(field => [field.id, validateValue(field.schema, record[field.id])])));
    }
    const array = schema as ArrayDescriptor;
    if (!Array.isArray(value) || value.length < array.minimumLength || value.length > array.maximumLength)
        throw new RangeError("array value is invalid");
    return Object.freeze(value.map(item => validateValue(array.item, item)));
}
/** AX-GSC-001 */
export function compileGenericSchema(definition: GenericSchemaDefinition): GenericSchema {
    if (!Object.isFrozen(definition) || !idPattern.test(definition.id)
        || !Number.isSafeInteger(definition.version) || definition.version < 1 || definition.version > 256 || !Object.isFrozen(definition.migrations))
        throw new RangeError("generic schema definition is invalid");
    validateDescriptor(definition.root, 0, { count: 0 });
    for (let index = 0; index < definition.migrations.length; index += 1) {
        const step = definition.migrations[index]!;
        if (!Object.isFrozen(step) || step.fromVersion !== index + 1 || step.toVersion !== index + 2 || typeof step.migrate !== "function")
            throw new TypeError("generic schema migration path is invalid");
    }
    if (definition.migrations.length !== definition.version - 1)
        throw new Error("generic schema migration path is incomplete");
    const owned = deepFreeze({ ...definition, migrations: Object.freeze([...definition.migrations]) });
    const state: State = { definition: owned, closed: false }, facade = Object.freeze(Object.defineProperties({}, {
        version: { enumerable: true, value: definition.version }, closed: { enumerable: true, get: () => state.closed }
    })) as GenericSchema;
    states.set(facade, state);
    return facade;
}
/** AX-GSC-002 */
export function validateGenericSchemaValue(owner: GenericSchema, value: unknown): unknown { return validateValue(requireSchema(owner).root, value); }
/** AX-GSC-003 */
export function copyGenericSchemaDefinition(owner: GenericSchema): GenericSchemaDefinition { return deepFreeze(requireSchema(owner)); }
/** AX-GSC-004 */
export function migrateGenericSchemaValue(owner: GenericSchema, sourceVersion: number, value: unknown): unknown {
    const definition = requireSchema(owner);
    if (!Number.isSafeInteger(sourceVersion) || sourceVersion < 1
        || sourceVersion > definition.version) {
        throw new RangeError("generic migration version is invalid");
    }
    let candidate = deepFreeze(value);
    for (let version = sourceVersion; version < definition.version; version += 1)
        candidate = deepFreeze(definition.migrations[version - 1]!.migrate(deepFreeze(candidate)));
    return validateValue(definition.root, candidate);
}
/** AX-GSC-005 */
export function encodeGenericSchemaValue(owner: GenericSchema, value: unknown): Uint8Array {
    return new TextEncoder().encode(canonicalizeProjectValue(validateGenericSchemaValue(owner, value), limits));
}
/** AX-GSC-006 */
export function decodeGenericSchemaValue(owner: GenericSchema, bytes: Uint8Array): unknown {
    if (!(bytes instanceof Uint8Array)
        || bytes.byteLength < 1 || bytes.byteLength > limits.maximumOutputBytes)
        throw new RangeError("generic schema bytes are invalid");
    return validateGenericSchemaValue(owner, decodeCanonicalProjectValue(bytes.slice(), limits));
}
/** AX-GSC-007 */
export function destroyGenericSchema(owner: GenericSchema): void {
    const state = states.get(owner);
    if (state === undefined || !Object.isFrozen(owner))
        throw new TypeError("generic schema is foreign");
    if (state.closed)
        return;
    state.definition = null;
    state.closed = true;
}
