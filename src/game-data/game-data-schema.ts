export type GameNumericKind = "i32" | "u32" | "f32" | "f64";
export type GameRoundingMode = "floor" | "ceil" | "nearest-even" | "truncate";
export type GameDataScope = "entity" | "scene" | "campaign" | "profile" | "transient";
export type GameBlackboardKind = "boolean" | "i32" | "f64" | "entity";
export interface GameNumericDefinition {
    readonly id: string;
    readonly kind: GameNumericKind;
    readonly scope: GameDataScope;
    readonly minimum: number;
    readonly maximum: number;
    readonly defaultValue: number;
    readonly rounding: GameRoundingMode;
}
export interface GameItemDefinition {
    readonly id: string;
    readonly maximumStack: number;
    readonly scope: GameDataScope;
}
export interface GameBlackboardDefinition {
    readonly id: string;
    readonly kind: GameBlackboardKind;
    readonly defaultValue: boolean | number | string | null;
    readonly scope: GameDataScope;
}
export interface GameDataSchemaSnapshot {
    readonly numeric: readonly GameNumericDefinition[];
    readonly items: readonly GameItemDefinition[];
    readonly blackboard: readonly GameBlackboardDefinition[];
    readonly byteLength: number;
}
export interface GameDataSchema {
    readonly numericCount: number;
    readonly itemCount: number;
    readonly blackboardCount: number;
    readonly byteLength: number;
    readonly closed: boolean;
}
interface SchemaState {
    numeric: readonly GameNumericDefinition[];
    items: readonly GameItemDefinition[];
    blackboard: readonly GameBlackboardDefinition[];
    byteLength: number;
    closed: boolean;
}
const schemas = new WeakMap<GameDataSchema, SchemaState>(), durable = /^[0-9a-f]{32}$/u;
const numericKeys = ["defaultValue", "id", "kind", "maximum", "minimum", "rounding", "scope"];
const itemKeys = ["id", "maximumStack", "scope"], blackboardKeys = ["defaultValue", "id", "kind", "scope"];
function gameDataPlainFrozenRecord(value: unknown, keys: readonly string[]): value is Record<string, unknown> {
    if (typeof value !== "object" || value === null || Array.isArray(value) || !Object.isFrozen(value))
        return false;
    const descriptors = Object.getOwnPropertyDescriptors(value);
    return JSON.stringify(Object.keys(descriptors).sort()) === JSON.stringify(keys)
        && Object.values(descriptors).every(descriptor => "value" in descriptor && descriptor.enumerable);
}
function gameDataNearestEven(value: number): number {
    const floor = Math.floor(value), fraction = value - floor;
    return fraction < .5 ? floor : fraction > .5 ? floor + 1 : floor % 2 === 0 ? floor : floor + 1;
}
function gameDataKindRange(kind: GameNumericKind): readonly [
    number,
    number
] {
    if (kind === "i32")
        return [-0x80000000, 0x7fffffff];
    if (kind === "u32")
        return [0, 0xffffffff];
    if (kind === "f32")
        return [-3.4028234663852886e38, 3.4028234663852886e38];
    if (kind === "f64")
        return [-Number.MAX_VALUE, Number.MAX_VALUE];
    throw new TypeError("numeric kind is invalid");
}
function gameDataExactForKind(kind: GameNumericKind, value: number): boolean {
    return Number.isFinite(value) && (kind === "i32" || kind === "u32" ? Number.isInteger(value)
        : kind === "f32" ? Object.is(Math.fround(value), value) : true);
}
/** AX-DAT-003 */
export function canonicalizeGameDataNumber(kind: GameNumericKind, value: number, minimum: number, maximum: number, rounding: GameRoundingMode): number {
    const intrinsic = gameDataKindRange(kind);
    if (!gameDataExactForKind(kind, minimum) || !gameDataExactForKind(kind, maximum) || minimum > maximum
        || minimum < intrinsic[0] || maximum > intrinsic[1] || !Number.isFinite(value))
        throw new RangeError("numeric input is invalid");
    let result = Math.min(maximum, Math.max(minimum, value));
    if (kind === "i32" || kind === "u32") {
        if (rounding === "floor")
            result = Math.floor(result);
        else if (rounding === "ceil")
            result = Math.ceil(result);
        else if (rounding === "nearest-even")
            result = gameDataNearestEven(result);
        else if (rounding === "truncate")
            result = Math.trunc(result);
        else
            throw new TypeError("rounding mode is invalid");
        result = Math.min(maximum, Math.max(minimum, result));
    }
    else if (rounding !== "truncate")
        throw new TypeError("floating definitions require truncate rounding");
    if (kind === "f32")
        result = Math.fround(result);
    return Object.is(result, -0) ? 0 : result;
}
function cloneGameNumericDefinition(value: unknown): GameNumericDefinition {
    if (!gameDataPlainFrozenRecord(value, numericKeys))
        throw new TypeError("numeric definition shape is invalid");
    const record = value as unknown as GameNumericDefinition;
    if (!durable.test(record.id) || !["entity", "scene", "campaign", "profile", "transient"].includes(record.scope))
        throw new TypeError("numeric definition identity or scope is invalid");
    const canonical = canonicalizeGameDataNumber(record.kind, record.defaultValue, record.minimum, record.maximum, record.rounding);
    if (!Object.is(canonical, Object.is(record.defaultValue, -0) ? 0 : record.defaultValue))
        throw new RangeError("numeric default is not canonical");
    return Object.freeze({ id: record.id, kind: record.kind, scope: record.scope, minimum: record.minimum,
        maximum: record.maximum, defaultValue: canonical, rounding: record.rounding });
}
function cloneGameItemDefinition(value: unknown): GameItemDefinition {
    if (!gameDataPlainFrozenRecord(value, itemKeys))
        throw new TypeError("item definition shape is invalid");
    const record = value as unknown as GameItemDefinition;
    if (!durable.test(record.id) || !Number.isSafeInteger(record.maximumStack) || record.maximumStack < 1 || record.maximumStack > 0x7fffffff
        || !["entity", "scene", "campaign", "profile", "transient"].includes(record.scope))
        throw new RangeError("item definition is invalid");
    return Object.freeze({ id: record.id, maximumStack: record.maximumStack, scope: record.scope });
}
function cloneGameBlackboardDefinition(value: unknown): GameBlackboardDefinition {
    if (!gameDataPlainFrozenRecord(value, blackboardKeys))
        throw new TypeError("blackboard definition shape is invalid");
    const record = value as unknown as GameBlackboardDefinition;
    const scopeValid = ["entity", "scene", "campaign", "profile", "transient"].includes(record.scope);
    const valueValid = record.kind === "boolean" ? typeof record.defaultValue === "boolean"
        : record.kind === "i32" ? Number.isInteger(record.defaultValue) && (record.defaultValue as number) >= -0x80000000
            && (record.defaultValue as number) <= 0x7fffffff
            : record.kind === "f64" ? typeof record.defaultValue === "number" && Number.isFinite(record.defaultValue)
                : record.kind === "entity" && (record.defaultValue === null || typeof record.defaultValue === "string" && durable.test(record.defaultValue));
    if (!durable.test(record.id) || !scopeValid || !valueValid)
        throw new TypeError("blackboard definition is invalid");
    const canonical = typeof record.defaultValue === "number" && Object.is(record.defaultValue, -0) ? 0 : record.defaultValue;
    return Object.freeze({ id: record.id, kind: record.kind, defaultValue: canonical, scope: record.scope });
}
function canonicalGameDataDomain<T extends {
    readonly id: string;
}>(input: readonly unknown[], clone: (value: unknown) => T): readonly T[] {
    if (!Array.isArray(input) || !Object.isFrozen(input) || input.length > 65535)
        throw new RangeError("definition domain is invalid");
    const output = input.map(clone).sort((left, right) => left.id.localeCompare(right.id));
    for (let index = 1; index < output.length; index += 1)
        if (output[index - 1]!.id === output[index]!.id)
            throw new Error("duplicate definition ID");
    return Object.freeze(output);
}
/** AX-DAT-001 */
export function createGameDataSchema(numeric:
readonly GameNumericDefinition[], items: readonly GameItemDefinition[], blackboard: readonly GameBlackboardDefinition[]): GameDataSchema {
    const numericOwned = canonicalGameDataDomain(numeric, cloneGameNumericDefinition),
    itemOwned = canonicalGameDataDomain(items, cloneGameItemDefinition), blackboardOwned = canonicalGameDataDomain(blackboard,
    cloneGameBlackboardDefinition), all = [...numericOwned, ...itemOwned, ...blackboardOwned].map(definition => definition.id).sort();
    for (let index = 1; index < all.length; index += 1)
        if (all[index - 1] === all[index])
            throw new Error("definition ID aliases another domain");
    const byteLength = numericOwned.length * 64 + itemOwned.length * 40 + blackboardOwned.length * 56;
    const state: SchemaState = { numeric: numericOwned, items: itemOwned, blackboard: blackboardOwned, byteLength, closed: false };
    let facade: GameDataSchema;
    facade = Object.freeze(Object.defineProperties({}, { numericCount: { enumerable: true, get: () => state.closed ? 0 : state.numeric.length },
        itemCount: { enumerable: true, get: () => state.closed ? 0 : state.items.length },
        blackboardCount: { enumerable: true, get: () => state.closed ? 0 : state.blackboard.length },
        byteLength: { enumerable: true, get: () => state.closed ? 0 : state.byteLength }, closed: { enumerable: true, get: () => state.closed },
    })) as GameDataSchema;
    schemas.set(facade, state);
    return facade;
}
function requireGameDataSchema(schema: GameDataSchema): SchemaState {
    const state = schemas.get(schema);
    if (state === undefined || !Object.isFrozen(schema) || state.closed)
        throw new TypeError("game-data schema is closed or foreign");
    return state;
}
/** AX-DAT-002 */
export function readGameDataSchemaSnapshot(schema: GameDataSchema): GameDataSchemaSnapshot {
    const state = requireGameDataSchema(schema);
    return Object.freeze({ numeric: Object.freeze(state.numeric.map(value => Object.freeze({ ...value }))),
        items: Object.freeze(state.items.map(value => Object.freeze({ ...value }))),
        blackboard: Object.freeze(state.blackboard.map(value => Object.freeze({ ...value }))), byteLength: state.byteLength });
}
/** AX-DAT-004 */
export function destroyGameDataSchema(schema: GameDataSchema): void {
    const state = schemas.get(schema);
    if (state === undefined || !Object.isFrozen(schema))
        throw new TypeError("game-data schema is foreign");
    if (state.closed)
        return;
    state.numeric = Object.freeze([]);
    state.items = Object.freeze([]);
    state.blackboard = Object.freeze([]);
    state.byteLength = 0;
    state.closed = true;
}
