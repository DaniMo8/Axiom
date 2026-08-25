export type BlackboardKind = "boolean" | "i32" | "f64" | "entity";
export interface InventoryDefinition {
    readonly id: string;
    readonly maximumStack: number;
}
export interface InventoryMutation {
    readonly itemId: string;
    readonly quantityDelta: number;
}
export interface BlackboardDefinition {
    readonly id: string;
    readonly kind: BlackboardKind;
    readonly defaultValue: boolean | number | string | null;
}
export interface BlackboardWrite {
    readonly id: string;
    readonly value: boolean | number | string | null;
}
export interface InventoryBlackboardResult {
    readonly inventoryExact: boolean;
    readonly inventoryRollbackExact: boolean;
    readonly inventoryOrderExact: boolean;
    readonly blackboardExact: boolean;
    readonly blackboardRollbackExact: boolean;
    readonly blackboardOrderExact: boolean;
    readonly inventoryStacks: number;
    readonly blackboardOwners: number;
    readonly encodedBytes: number;
}
const durable = /^[0-9a-f]{32}$/u;
function canonicalInventory(definitions: readonly InventoryDefinition[], mutations: readonly InventoryMutation[]): readonly (readonly [
    string,
    number
])[] {
    const limits = new Map<string, number>();
    for (const definition of definitions) {
        if (!Object.isFrozen(definition) || !durable.test(definition.id) || !Number.isSafeInteger(definition.maximumStack)
            || definition.maximumStack < 1 || definition.maximumStack > 0x7fffffff || limits.has(definition.id))
            throw new TypeError("inventory definition is invalid");
        limits.set(definition.id, definition.maximumStack);
    }
    const quantities = new Map<string, number>();
    for (const mutation of mutations) {
        if (!Object.isFrozen(mutation) || !durable.test(mutation.itemId) || !Number.isSafeInteger(mutation.quantityDelta))
            throw new TypeError("inventory mutation is invalid");
        const maximum = limits.get(mutation.itemId);
        if (maximum === undefined)
            throw new Error("inventory item is unknown");
        const next = (quantities.get(mutation.itemId) ?? 0) + mutation.quantityDelta;
        if (!Number.isSafeInteger(next) || next < 0 || next > maximum)
            throw new RangeError("inventory quantity is invalid");
        if (next === 0)
            quantities.delete(mutation.itemId);
        else
            quantities.set(mutation.itemId, next);
    }
    return Object.freeze([...quantities].sort(([left], [right]) => left.localeCompare(right))
        .map(([id, quantity]) => Object.freeze([id, quantity] as const)));
}
function validBlackboardValue(kind: BlackboardKind, value: unknown): boolean {
    if (kind === "boolean")
        return typeof value === "boolean";
    if (kind === "i32")
        return Number.isInteger(value) && (value as number) >= -0x80000000 && (value as number) <= 0x7fffffff;
    if (kind === "f64")
        return typeof value === "number" && Number.isFinite(value);
    return value === null || typeof value === "string" && durable.test(value);
}
function canonicalBlackboard(definitions: readonly BlackboardDefinition[], writes: readonly BlackboardWrite[]): readonly (readonly [
    string,
    unknown
])[] {
    const schema = new Map<string, BlackboardDefinition>();
    for (const definition of definitions) {
        if (!Object.isFrozen(definition) || !durable.test(definition.id) || !validBlackboardValue(definition.kind, definition.defaultValue)
            || schema.has(definition.id))
            throw new TypeError("blackboard definition is invalid");
        schema.set(definition.id, definition);
    }
    const values = new Map<string, unknown>();
    for (const [id, definition] of schema)
        values.set(id, definition.defaultValue);
    for (const write of writes) {
        const definition = schema.get(write.id);
        if (!Object.isFrozen(write) || definition === undefined || !validBlackboardValue(definition.kind, write.value))
            throw new TypeError("blackboard write is invalid");
        values.set(write.id, typeof write.value === "number" && Object.is(write.value, -0) ? 0 : write.value);
    }
    return Object.freeze([...values].sort(([left], [right]) => left.localeCompare(right))
        .map(([id, value]) => Object.freeze([id, value] as const)));
}
/** M24 inventory/blackboard experiment; never imported by production. */
export function measureInventoryBlackboardOracle(stackCount = 20000, blackboardOwners = 1000): InventoryBlackboardResult {
    if (!Number.isSafeInteger(stackCount) || stackCount < 1 || stackCount > 50000
        || !Number.isSafeInteger(blackboardOwners) || blackboardOwners < 1 || blackboardOwners > 10000)
        throw new RangeError("experiment limits are invalid");
    const definitions = Object.freeze(Array.from({ length: stackCount }, (_, index) => Object.freeze({
        id: index.toString(16).padStart(32, "0"), maximumStack: 999,
    })));
    const mutations = Object.freeze(definitions.map((definition, index) => Object.freeze({
        itemId: definition.id, quantityDelta: index % 999 + 1,
    })));
    const forward = canonicalInventory(definitions, mutations), reverse = canonicalInventory(definitions, Object.freeze([...mutations].reverse()));
    let inventoryRollbackExact = false;
    try {
        canonicalInventory(definitions, Object.freeze([...mutations, Object.freeze({ itemId: definitions[0]!.id, quantityDelta: 999 })]));
    }
    catch {
        inventoryRollbackExact = JSON.stringify(forward) === JSON.stringify(canonicalInventory(definitions, mutations));
    }
    const boardDefinitions = Object.freeze([
        Object.freeze({ id: "f".repeat(32), kind: "boolean" as const, defaultValue: false }),
        Object.freeze({ id: "e".repeat(32), kind: "i32" as const, defaultValue: 0 }),
        Object.freeze({ id: "d".repeat(32), kind: "f64" as const, defaultValue: 0 }),
        Object.freeze({ id: "c".repeat(32), kind: "entity" as const, defaultValue: null }),
    ]);
    const writes = Object.freeze([Object.freeze({ id: "f".repeat(32), value: true }), Object.freeze({ id: "e".repeat(32), value: 7 }),
        Object.freeze({ id: "d".repeat(32), value: -0 }), Object.freeze({ id: "c".repeat(32), value: "a".repeat(32) })]);
    const board = canonicalBlackboard(boardDefinitions, writes), boardReverse = canonicalBlackboard(boardDefinitions, Object.freeze([...writes].reverse()));
    let blackboardRollbackExact = false;
    try {
        canonicalBlackboard(boardDefinitions, Object.freeze([...writes, Object.freeze({ id: "e".repeat(32), value: 2 ** 40 })]));
    }
    catch {
        blackboardRollbackExact = JSON.stringify(board) === JSON.stringify(canonicalBlackboard(boardDefinitions, writes));
    }
    const encoded = new TextEncoder().encode(JSON.stringify({ inventory: forward, blackboard: board, owners: blackboardOwners }));
    return Object.freeze({ inventoryExact: forward.length === stackCount, inventoryRollbackExact,
        inventoryOrderExact: JSON.stringify(forward) === JSON.stringify(reverse), blackboardExact: board.length === 4,
        blackboardRollbackExact, blackboardOrderExact: JSON.stringify(board) === JSON.stringify(boardReverse),
        inventoryStacks: stackCount, blackboardOwners, encodedBytes: encoded.length });
}
