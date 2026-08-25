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
    leases: number;
}
const schemas = new WeakMap<GameDataSchema, SchemaState>(), durable = /^[0-9a-f]{32}$/u;
const numericKeys = ["defaultValue", "id", "kind", "maximum", "minimum", "rounding", "scope"];
const itemKeys = ["id", "maximumStack", "scope"], blackboardKeys = ["defaultValue", "id", "kind", "scope"];
function plainFrozenRecord(value: unknown, keys: readonly string[]): value is Record<string, unknown> {
    if (typeof value !== "object" || value === null || Array.isArray(value) || !Object.isFrozen(value))
        return false;
    const descriptors = Object.getOwnPropertyDescriptors(value);
    return JSON.stringify(Object.keys(descriptors).sort()) === JSON.stringify(keys)
        && Object.values(descriptors).every(descriptor => "value" in descriptor && descriptor.enumerable);
}
function nearestEven(value: number): number {
    const floor = Math.floor(value), fraction = value - floor;
    return fraction < .5 ? floor : fraction > .5 ? floor + 1 : floor % 2 === 0 ? floor : floor + 1;
}
function kindRange(kind: GameNumericKind): readonly [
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
function exactForKind(kind: GameNumericKind, value: number): boolean {
    return Number.isFinite(value) && (kind === "i32" || kind === "u32" ? Number.isInteger(value)
        : kind === "f32" ? Object.is(Math.fround(value), value) : true);
}
/** Candidate AX-DAT-003; experiment-only until approval. */
export function candidateCanonicalizeGameDataNumber(kind:
GameNumericKind, value: number, minimum: number, maximum: number, rounding: GameRoundingMode): number {
    const intrinsic = kindRange(kind);
    if (!exactForKind(kind, minimum) || !exactForKind(kind, maximum) || minimum > maximum
        || minimum < intrinsic[0] || maximum > intrinsic[1] || !Number.isFinite(value))
        throw new RangeError("numeric input is invalid");
    let result = Math.min(maximum, Math.max(minimum, value));
    if (kind === "i32" || kind === "u32") {
        if (rounding === "floor")
            result = Math.floor(result);
        else if (rounding === "ceil")
            result = Math.ceil(result);
        else if (rounding === "nearest-even")
            result = nearestEven(result);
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
function cloneNumeric(value: unknown): GameNumericDefinition {
    if (!plainFrozenRecord(value, numericKeys))
        throw new TypeError("numeric definition shape is invalid");
    const record = value as unknown as GameNumericDefinition;
    if (!durable.test(record.id) || !["entity", "scene", "campaign", "profile", "transient"].includes(record.scope))
        throw new TypeError("numeric definition identity or scope is invalid");
    const canonical = candidateCanonicalizeGameDataNumber(record.kind, record.defaultValue, record.minimum, record.maximum, record.rounding);
    if (!Object.is(canonical, Object.is(record.defaultValue, -0) ? 0 : record.defaultValue))
        throw new RangeError("numeric default is not canonical");
    return Object.freeze({ id: record.id, kind: record.kind, scope: record.scope, minimum: record.minimum,
        maximum: record.maximum, defaultValue: canonical, rounding: record.rounding });
}
function cloneItem(value: unknown): GameItemDefinition {
    if (!plainFrozenRecord(value, itemKeys))
        throw new TypeError("item definition shape is invalid");
    const record = value as unknown as GameItemDefinition;
    if (!durable.test(record.id) || !Number.isSafeInteger(record.maximumStack) || record.maximumStack < 1 || record.maximumStack > 0x7fffffff
        || !["entity", "scene", "campaign", "profile", "transient"].includes(record.scope))
        throw new RangeError("item definition is invalid");
    return Object.freeze({ id: record.id, maximumStack: record.maximumStack, scope: record.scope });
}
function cloneBlackboard(value: unknown): GameBlackboardDefinition {
    if (!plainFrozenRecord(value, blackboardKeys))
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
function canonicalDomain<T extends {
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
/** Candidate AX-DAT-001; experiment-only until approval. */
export function candidateCreateGameDataSchema(numeric:
readonly GameNumericDefinition[], items: readonly GameItemDefinition[], blackboard: readonly GameBlackboardDefinition[]): GameDataSchema {
    const numericOwned = canonicalDomain(numeric, cloneNumeric), itemOwned = canonicalDomain(items,
    cloneItem), blackboardOwned = canonicalDomain(blackboard, cloneBlackboard), all = [...numericOwned, ...itemOwned, ...blackboardOwned]
        .map(definition => definition.id).sort();
    for (let index = 1; index < all.length; index += 1)
        if (all[index - 1] === all[index])
            throw new Error("definition ID aliases another domain");
    const byteLength = numericOwned.length * 64 + itemOwned.length * 40 + blackboardOwned.length * 56;
    const state: SchemaState = { numeric: numericOwned, items: itemOwned, blackboard: blackboardOwned, byteLength, closed: false, leases: 0 };
    let facade: GameDataSchema;
    facade = Object.freeze(Object.defineProperties({}, { numericCount: { enumerable: true, get: () => state.closed ? 0 : state.numeric.length },
        itemCount: { enumerable: true, get: () => state.closed ? 0 : state.items.length },
        blackboardCount: { enumerable: true, get: () => state.closed ? 0 : state.blackboard.length },
        byteLength: { enumerable: true, get: () => state.closed ? 0 : state.byteLength },
        closed: { enumerable: true, get: () => state.closed } })) as GameDataSchema;
    schemas.set(facade, state);
    return facade;
}
function requireSchema(schema: GameDataSchema): SchemaState {
    const state = schemas.get(schema);
    if (state === undefined || !Object.isFrozen(schema) || state.closed)
        throw new TypeError("game-data schema is closed or foreign");
    return state;
}
/** Candidate AX-DAT-002; experiment-only until approval. */
export function candidateReadGameDataSchemaSnapshot(schema: GameDataSchema): GameDataSchemaSnapshot {
    const state = requireSchema(schema);
    return Object.freeze({ numeric: Object.freeze(state.numeric.map(value => Object.freeze({ ...value }))),
        items: Object.freeze(state.items.map(value => Object.freeze({ ...value }))),
        blackboard: Object.freeze(state.blackboard.map(value => Object.freeze({ ...value }))), byteLength: state.byteLength });
}
/** Candidate AX-DAT-004; experiment-only until approval. */
export function candidateDestroyGameDataSchema(schema: GameDataSchema): void {
    const state = schemas.get(schema);
    if (state === undefined || !Object.isFrozen(schema))
        throw new TypeError("game-data schema is foreign");
    if (state.closed)
        return;
    if (state.leases > 0)
        throw new Error("game-data schema has live store leases");
    state.numeric = Object.freeze([]);
    state.items = Object.freeze([]);
    state.blackboard = Object.freeze([]);
    state.byteLength = 0;
    state.closed = true;
}
export interface CandidateGameDataStore {
    readonly ownerCount: number;
    readonly generation: number;
    readonly closed: boolean;
}
export interface CandidateGameDataTransaction {
    readonly tick: number;
    readonly closed: boolean;
}
export interface CandidateGameDataOwnerSnapshot {
    readonly entityId: string;
    readonly numericBase: Readonly<Record<string, number>>;
    readonly numericCurrent: Readonly<Record<string, number>>;
    readonly inventory: Readonly<Record<string, number>>;
    readonly blackboard: Readonly<Record<string, boolean | number | string | null>>;
}
export type CandidateGameDataChangeBatch = Readonly<{
    readonly kind: "changes";
    readonly records: readonly Readonly<{
        readonly owner: number;
        readonly domain: "numeric" | "inventory" | "blackboard";
        readonly id: string;
        readonly oldValue: boolean | number | string | null;
        readonly newValue: boolean | number | string | null;
    }>[];
}> | Readonly<{
    readonly kind: "resync";
    readonly requiredRecords: number;
}>;
export interface CandidateGameDataCommit {
    readonly generation: number;
    readonly tick: number;
    readonly changes: CandidateGameDataChangeBatch;
}
export interface CandidateGameDataModifier {
    readonly id: string;
    readonly targetId: string;
    readonly sourceId: string;
    readonly operation: "override" | "add" | "multiply";
    readonly value: number;
    readonly priority: number;
    readonly expiryTick: number | null;
}
interface CandidateOwner {
    entityId: string;
    numericBase: Map<string, number>;
    numericCurrent: Map<string, number>;
    modifiers: Map<string, CandidateGameDataModifier>;
    inventory: Map<string, number>;
    blackboard: Map<string, boolean | number | string | null>;
}
interface StoreState {
    schema: SchemaState;
    ownerCapacity: number;
    modifierCapacity: number;
    stackCapacity: number;
    stagedCapacity: number;
    changeCapacity: number;
    slots: (CandidateOwner | null)[];
    slotGenerations: number[];
    free: number[];
    transaction: TransactionState | null;
    entityHandles: Map<string, number>;
    generation: number;
    closed: boolean;
}
interface StagedWrite {
    owner: number;
    domain: "numeric" | "inventory" | "blackboard";
    id: string;
    value: boolean | number | string | null;
}
interface TransactionState {
    store: StoreState;
    tick: number;
    writes: StagedWrite[];
    indices: Map<string, number>;
    modifierWrites: Map<string, Readonly<{
        owner: number;
        modifierId: string;
        modifier: CandidateGameDataModifier | null;
    }>>;
    closed: boolean;
}
const stores = new WeakMap<CandidateGameDataStore, StoreState>(), transactions = new WeakMap<CandidateGameDataTransaction, TransactionState>();
const handleStride = 100001;
function requireStore(store: CandidateGameDataStore): StoreState {
    const state = stores.get(store);
    if (state === undefined || !Object.isFrozen(store) || state.closed)
        throw new TypeError("game-data store is closed or foreign");
    return state;
}
function decodeOwner(state: StoreState, handle: number): readonly [
    number,
    CandidateOwner
] {
    if (!Number.isSafeInteger(handle) || handle < 1)
        throw new RangeError("owner handle is invalid");
    const generation = Math.floor((handle - 1) / handleStride), slot = (handle - 1) % handleStride;
    const owner = state.slots[slot];
    if (slot >= state.ownerCapacity || generation < 1 || state.slotGenerations[slot] !== generation || owner === null || owner === undefined)
        throw new Error("owner handle is stale");
    return [slot, owner];
}
function encodeOwner(slot: number, generation: number): number {
    const handle = generation * handleStride + slot + 1;
    if (!Number.isSafeInteger(handle))
        throw new RangeError("owner generation is exhausted");
    return handle;
}
/** Candidate AX-DAT-005; experiment-only until approval. */
export function candidateCreateGameDataStore(schema: GameDataSchema,
ownerCapacity: number, modifierCapacity: number, stackCapacity: number, stagedCapacity: number, changeCapacity: number): CandidateGameDataStore {
    const schemaState = requireSchema(schema);
    for (const [value, minimum, maximum] of [[ownerCapacity, 1, 100000], [modifierCapacity, 0, 1000000], [stackCapacity, 0, 1000000],
        [stagedCapacity, 1, 1000000], [changeCapacity, 0, 1000000]] as const)
        if (!Number.isSafeInteger(value) || value < minimum || value > maximum)
            throw new RangeError("store capacity is invalid");
    const state: StoreState = { schema: schemaState, ownerCapacity, modifierCapacity, stackCapacity, stagedCapacity, changeCapacity,
        slots: [], slotGenerations: [], free: [], transaction: null, entityHandles: new Map(), generation: 1, closed: false };
    schemaState.leases += 1;
    let facade: CandidateGameDataStore;
    facade = Object.freeze(Object.defineProperties({}, { ownerCount: { enumerable: true, get: () => state.closed ? 0
                : state.slots.reduce((count, owner) => count + (owner === null ? 0 : 1), 0) },
        generation: { enumerable: true, get: () => state.closed ? 0 : state.generation },
        closed: { enumerable: true, get: () => state.closed } })) as CandidateGameDataStore;
    stores.set(facade, state);
    return facade;
}
/** Candidate AX-DAT-006. */
export function candidateAllocateGameDataOwner(store: CandidateGameDataStore, entityId: string): number {
    const state = requireStore(store);
    if (!durable.test(entityId) || state.transaction !== null)
        throw new TypeError("owner allocation input is invalid");
    if (state.entityHandles.has(entityId))
        throw new Error("owner entity ID is duplicate");
    const slot = state.free.length > 0 ? state.free.pop()! : state.slots.length;
    if (slot >= state.ownerCapacity)
        throw new RangeError("owner capacity is exhausted");
    const generation = state.slotGenerations[slot] ?? 1;
    const numeric = new Map(state.schema.numeric.map(definition => [definition.id, definition.defaultValue] as const));
    const blackboard = new Map(state.schema.blackboard.map(definition => [definition.id, definition.defaultValue] as const));
    state.slots[slot] = { entityId, numericBase: new Map(numeric), numericCurrent: numeric, modifiers: new Map(),
        inventory: new Map(), blackboard };
    state.slotGenerations[slot] = generation;
    const handle = encodeOwner(slot, generation);
    state.entityHandles.set(entityId, handle);
    state.generation += 1;
    return handle;
}
/** Candidate AX-DAT-007. */
export function candidateReleaseGameDataOwner(store: CandidateGameDataStore, handle: number): void {
    const state = requireStore(store);
    if (state.transaction !== null)
        throw new Error("cannot release an owner during a transaction");
    const [slot, owner] = decodeOwner(state, handle), generation = state.slotGenerations[slot]!;
    state.entityHandles.delete(owner.entityId);
    state.slots[slot] = null;
    if (generation < Math.floor((Number.MAX_SAFE_INTEGER - slot - 1) / handleStride)) {
        state.slotGenerations[slot] = generation + 1;
        state.free.push(slot);
    }
    state.generation += 1;
}
/** Candidate AX-DAT-008. */
export function candidateBeginGameDataTransaction(store: CandidateGameDataStore, tick: number): CandidateGameDataTransaction {
    const state = requireStore(store);
    if (!Number.isSafeInteger(tick) || tick < 0 || state.transaction !== null)
        throw new RangeError("transaction input is invalid");
    const transactionState: TransactionState = { store: state, tick, writes: [], indices: new Map(), modifierWrites: new Map(), closed: false };
    let facade: CandidateGameDataTransaction;
    facade = Object.freeze(Object.defineProperties({}, { tick: { enumerable: true, get: () => transactionState.tick },
        closed: { enumerable: true, get: () => transactionState.closed } })) as CandidateGameDataTransaction;
    transactions.set(facade, transactionState);
    state.transaction = transactionState;
    return facade;
}
function requireTransaction(transaction: CandidateGameDataTransaction): TransactionState {
    const state = transactions.get(transaction);
    if (state === undefined || !Object.isFrozen(transaction) || state.closed || state.store.closed || state.store.transaction !== state)
        throw new TypeError("game-data transaction is closed or foreign");
    return state;
}
function stage(transaction: CandidateGameDataTransaction, write: StagedWrite): void {
    const state = requireTransaction(transaction);
    decodeOwner(state.store, write.owner);
    const key = `${write.owner}|${write.domain}|${write.id}`, existing = state.indices.get(key);
    if (existing === undefined) {
        if (state.writes.length >= state.store.stagedCapacity)
            throw new RangeError("staged-write capacity is exhausted");
        state.indices.set(key, state.writes.length);
        state.writes.push(write);
    }
    else
        state.writes[existing] = write;
}
/** Candidate AX-DAT-009. */
export function candidateSetGameDataBaseValue(transaction: CandidateGameDataTransaction, owner: number, id: string, value: number): void {
    const state = requireTransaction(transaction), definition = state.store.schema.numeric.find(candidate => candidate.id === id);
    if (definition === undefined)
        throw new Error("numeric definition is unknown");
    stage(transaction, { owner, domain: "numeric", id,
        value: candidateCanonicalizeGameDataNumber(definition.kind, value, definition.minimum, definition.maximum, definition.rounding) });
}
/** Candidate AX-DAT-012. */
export function candidateMutateGameDataInventory(transaction: CandidateGameDataTransaction, owner: number, id: string, delta: number): void {
    const state = requireTransaction(transaction), definition = state.store.schema.items.find(candidate => candidate.id === id);
    if (definition === undefined || !Number.isSafeInteger(delta))
        throw new TypeError("inventory mutation is invalid");
    const [, currentOwner] = decodeOwner(state.store, owner), staged = state.indices.get(`${owner}|inventory|${id}`);
    const current = staged === undefined ? currentOwner.inventory.get(id) ?? 0 : state.writes[staged]!.value as number;
    const next = current + delta;
    if (!Number.isSafeInteger(next) || next < 0 || next > definition.maximumStack)
        throw new RangeError("inventory quantity is invalid");
    stage(transaction, { owner, domain: "inventory", id, value: next });
}
/** Candidate AX-DAT-013. */
export function candidateWriteGameDataBlackboard(transaction:
CandidateGameDataTransaction, owner: number, id: string, value: boolean | number | string | null): void {
    const state = requireTransaction(transaction), definition = state.store.schema.blackboard.find(candidate => candidate.id === id);
    if (definition === undefined)
        throw new Error("blackboard definition is unknown");
    const valid = definition.kind === "boolean" ? typeof value === "boolean" : definition.kind === "i32" ? Number.isInteger(value)
        && (value as number) >= -0x80000000 && (value as number) <= 0x7fffffff : definition.kind === "f64" ? typeof value === "number"
        && Number.isFinite(value) : value === null || typeof value === "string" && durable.test(value);
    if (!valid)
        throw new TypeError("blackboard value is invalid");
    stage(transaction, { owner, domain: "blackboard", id, value: typeof value === "number" && Object.is(value, -0) ? 0 : value });
}
/** Candidate AX-DAT-010. */
export function candidateUpsertGameDataModifier(transaction: CandidateGameDataTransaction, owner: number, modifier: CandidateGameDataModifier): void {
    const state = requireTransaction(transaction);
    decodeOwner(state.store, owner);
    if (!plainFrozenRecord(modifier, ["expiryTick", "id", "operation", "priority", "sourceId", "targetId", "value"])
        || !durable.test(modifier.id) || !durable.test(modifier.sourceId) || !durable.test(modifier.targetId)
        || !["override", "add", "multiply"].includes(modifier.operation) || !Number.isFinite(modifier.value)
        || !Number.isInteger(modifier.priority) || modifier.priority < -0x80000000 || modifier.priority > 0x7fffffff
        || modifier.expiryTick !== null && (!Number.isSafeInteger(modifier.expiryTick) || modifier.expiryTick < 0)
        || !state.store.schema.numeric.some(definition => definition.id === modifier.targetId))
        throw new TypeError("modifier is invalid");
    const key = `${owner}|${modifier.id}`;
    if (!state.modifierWrites.has(key) && state.writes.length + state.modifierWrites.size >= state.store.stagedCapacity)
        throw new RangeError("staged-write capacity is exhausted");
    state.modifierWrites.set(key, Object.freeze({ owner, modifierId: modifier.id, modifier: Object.freeze({ ...modifier }) }));
}
/** Candidate AX-DAT-011. */
export function candidateRemoveGameDataModifier(transaction: CandidateGameDataTransaction, owner: number, modifierId: string): boolean {
    const state = requireTransaction(transaction), [, authority] = decodeOwner(state.store, owner);
    if (!durable.test(modifierId))
        throw new TypeError("modifier ID is invalid");
    const key = `${owner}|${modifierId}`, staged = state.modifierWrites.get(key), exists = staged === undefined
        ? authority.modifiers.has(modifierId) : staged.modifier !== null;
    if (!exists)
        return false;
    if (!state.modifierWrites.has(key) && state.writes.length + state.modifierWrites.size >= state.store.stagedCapacity)
        throw new RangeError("staged-write capacity is exhausted");
    state.modifierWrites.set(key, Object.freeze({ owner, modifierId, modifier: null }));
    return true;
}
function closeTransaction(state: TransactionState): void {
    state.closed = true;
    state.store.transaction = null;
    state.writes = [];
    state.indices.clear();
    state.modifierWrites.clear();
}
function reduceCandidateCurrent(store: StoreState, owner: CandidateOwner, targetId: string): number {
    const definition = store.schema.numeric.find(candidate => candidate.id === targetId)!;
    const modifiers = [...owner.modifiers.values()].filter(modifier => modifier.targetId === targetId)
        .sort((left, right) => left.operation.localeCompare(right.operation) || left.priority - right.priority
        || left.sourceId.localeCompare(right.sourceId) || left.id.localeCompare(right.id));
    let base = owner.numericBase.get(targetId)!, additive = 0, multiplier = 1;
    for (const modifier of modifiers) {
        if (modifier.operation === "override")
            base = modifier.value;
        else if (modifier.operation === "add")
            additive += modifier.value;
        else
            multiplier *= modifier.value;
        if (!Number.isFinite(base) || !Number.isFinite(additive) || !Number.isFinite(multiplier))
            throw new RangeError("modifier reduction overflow");
    }
    return candidateCanonicalizeGameDataNumber(definition.kind, (base + additive) * multiplier, definition.minimum, definition.maximum, definition.rounding);
}
/** Candidate AX-DAT-014. */
export function candidateCommitGameDataTransaction(transaction: CandidateGameDataTransaction): CandidateGameDataCommit {
    const state = requireTransaction(transaction), candidates = new Map<number, CandidateOwner>(), changes: Array<{
        owner: number;
        domain: "numeric" | "inventory" | "blackboard";
        id: string;
        oldValue: boolean | number | string | null;
        newValue: boolean | number | string | null;
    }> = [];
    try {
        for (const write of state.writes) {
            const [, authority] = decodeOwner(state.store, write.owner);
            let candidate = candidates.get(write.owner);
            if (candidate === undefined) {
                candidate = { entityId: authority.entityId, numericBase: new Map(authority.numericBase),
                    numericCurrent: new Map(authority.numericCurrent), modifiers: new Map(authority.modifiers),
                    inventory: new Map(authority.inventory), blackboard: new Map(authority.blackboard) };
                candidates.set(write.owner, candidate);
            }
            const domain = write.domain === "numeric" ? candidate.numericBase : write.domain === "inventory" ? candidate.inventory : candidate.blackboard;
            const oldValue = (write.domain === "numeric" ? authority.numericCurrent.get(write.id)
                : write.domain === "inventory" ? authority.inventory.get(write.id) ?? 0 : domain.get(write.id)) as boolean | number | string | null;
            if (write.domain === "inventory" && write.value === 0)
                candidate.inventory.delete(write.id);
            else
                (domain as Map<string, typeof write.value>).set(write.id, write.value);
            if (write.domain !== "numeric" && !Object.is(oldValue, write.value))
                changes.push({ owner: write.owner,
                    domain: write.domain, id: write.id, oldValue, newValue: write.value });
        }
        for (const staged of state.modifierWrites.values()) {
            const [, authority] = decodeOwner(state.store, staged.owner);
            let candidate = candidates.get(staged.owner);
            if (candidate === undefined) {
                candidate = { entityId: authority.entityId, numericBase: new Map(authority.numericBase),
                    numericCurrent: new Map(authority.numericCurrent), modifiers: new Map(authority.modifiers),
                    inventory: new Map(authority.inventory), blackboard: new Map(authority.blackboard) };
                candidates.set(staged.owner, candidate);
            }
            if (staged.modifier === null)
                candidate.modifiers.delete(staged.modifierId);
            else
                candidate.modifiers.set(staged.modifier.id, staged.modifier);
        }
        for (const candidate of candidates.values())
            for (const [id, modifier] of [...candidate.modifiers])
                if (modifier.expiryTick !== null && modifier.expiryTick <= state.tick)
                    candidate.modifiers.delete(id);
        let modifierCount = 0;
        for (const owner of state.store.slots)
            modifierCount += owner?.modifiers.size ?? 0;
        for (const [handle, candidate] of candidates) {
            const [, authority] = decodeOwner(state.store, handle);
            modifierCount += candidate.modifiers.size - authority.modifiers.size;
            for (const definition of state.store.schema.numeric)
                candidate.numericCurrent.set(definition.id, reduceCandidateCurrent(state.store, candidate, definition.id));
            for (const definition of state.store.schema.numeric) {
                const oldValue = authority.numericCurrent.get(definition.id)!, newValue = candidate.numericCurrent.get(definition.id)!;
                if (!Object.is(oldValue, newValue))
                    changes.push({ owner: handle, domain: "numeric", id: definition.id, oldValue, newValue });
            }
        }
        if (modifierCount > state.store.modifierCapacity)
            throw new RangeError("modifier capacity is exhausted");
        let stacks = 0;
        for (const owner of state.store.slots)
            stacks += owner?.inventory.size ?? 0;
        for (const [handle, candidate] of candidates) {
            const [, authority] = decodeOwner(state.store, handle);
            stacks += candidate.inventory.size - authority.inventory.size;
        }
        if (stacks > state.store.stackCapacity)
            throw new RangeError("inventory stack capacity is exhausted");
        const records = Object.freeze(changes.sort((left, right) => left.owner - right.owner || left.domain.localeCompare(right.domain)
            || left.id.localeCompare(right.id)).map(change => Object.freeze(change)));
        const batch: CandidateGameDataChangeBatch = records.length > state.store.changeCapacity
            ? Object.freeze({ kind: "resync", requiredRecords: records.length }) : Object.freeze({ kind: "changes", records });
        const nextGeneration = state.store.generation + 1;
        if (!Number.isSafeInteger(nextGeneration))
            throw new RangeError("store generation is exhausted");
        const result = Object.freeze({ generation: nextGeneration, tick: state.tick, changes: batch });
        for (const [handle, candidate] of candidates) {
            const [slot] = decodeOwner(state.store, handle);
            state.store.slots[slot] = candidate;
        }
        state.store.generation = nextGeneration;
        return result;
    }
    finally {
        closeTransaction(state);
    }
}
/** Candidate AX-DAT-015. */
export function candidateAbortGameDataTransaction(transaction: CandidateGameDataTransaction): void {
    const state = transactions.get(transaction);
    if (state === undefined || !Object.isFrozen(transaction))
        throw new TypeError("game-data transaction is foreign");
    if (!state.closed)
        closeTransaction(state);
}
/** Candidate AX-DAT-016. */
export function candidateReadGameDataOwnerSnapshot(store: CandidateGameDataStore, handle: number): CandidateGameDataOwnerSnapshot {
    const [, owner] = decodeOwner(requireStore(store), handle), freezeRecord = <T>(map: Map<string, T>) => Object.freeze(Object.fromEntries([...map]
        .sort(([left], [right]) => left.localeCompare(right))));
    return Object.freeze({ entityId: owner.entityId, numericBase: freezeRecord(owner.numericBase),
        numericCurrent: freezeRecord(owner.numericCurrent), inventory: freezeRecord(owner.inventory),
        blackboard: freezeRecord(owner.blackboard) });
}
function persistentScope(scope: GameDataScope): boolean { return scope === "campaign" || scope === "profile"; }
function persistentSchemaProfile(schema: SchemaState): unknown {
    return [schema.numeric.filter(value => persistentScope(value.scope)).map(value => [value.id, value.kind, value.scope, value.minimum,
            value.maximum, value.rounding]), schema.items.filter(value => persistentScope(value.scope)).map(value => [value.id, value.scope,
            value.maximumStack]), schema.blackboard.filter(value => persistentScope(value.scope)).map(value => [value.id, value.kind, value.scope])];
}
/** Candidate AX-DAT-017. */
export function candidateEncodePersistentGameData(store: CandidateGameDataStore, entityIds: readonly string[]): Uint8Array {
    const state = requireStore(store);
    if (!Array.isArray(entityIds) || !Object.isFrozen(entityIds) || entityIds.length > state.ownerCapacity)
        throw new RangeError("owner selection is invalid");
    const seen = new Set<string>(), owners: unknown[] = [];
    for (const entityId of [...entityIds].sort()) {
        if (!durable.test(entityId) || seen.has(entityId))
            throw new TypeError("owner selection identity is invalid");
        seen.add(entityId);
        const handle = state.entityHandles.get(entityId);
        if (handle === undefined)
            throw new Error("persistent owner is unknown");
        const [, owner] = decodeOwner(state, handle);
        const numeric = state.schema.numeric.filter(value => persistentScope(value.scope)).map(value => [value.id, owner.numericBase.get(value.id)]);
        const inventory = state.schema.items.filter(value => persistentScope(value.scope) && owner.inventory.has(value.id))
            .map(value => [value.id, owner.inventory.get(value.id)]);
        const blackboard = state.schema.blackboard.filter(value => persistentScope(value.scope)).map(value => [value.id, owner.blackboard.get(value.id)]);
        owners.push([entityId, numeric, inventory, blackboard]);
    }
    const bytes = new TextEncoder().encode(JSON.stringify({ format: "AXDAT1", schema: persistentSchemaProfile(state.schema), owners }));
    if (bytes.length > 67108864)
        throw new RangeError("persistent game data exceeds 64 MiB");
    return bytes;
}
export interface CandidateGameDataRestoreReport {
    readonly restoredOwners: number;
    readonly restoredValues: number;
    readonly skippedOwners: number;
}
/** Candidate AX-DAT-018. */
export function candidateRestorePersistentGameData(store:
CandidateGameDataStore, bytes: Uint8Array, resolveOwner: (entityId: string) => number | null, migration: null = null): CandidateGameDataRestoreReport {
    const state = requireStore(store);
    if (!(bytes instanceof Uint8Array) || bytes.length < 1 || bytes.length > 67108864 || typeof resolveOwner !== "function" || migration !== null)
        throw new TypeError("persistent restore input is invalid");
    const text = new TextDecoder("utf-8", { fatal: true }).decode(bytes), parsed: unknown = JSON.parse(text);
    if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed) || JSON.stringify(parsed) !== text)
        throw new Error("persistent game data is noncanonical");
    const document = parsed as {
        format?: unknown;
        schema?: unknown;
        owners?: unknown;
    };
    if (document.format !== "AXDAT1" || JSON.stringify(document.schema) !== JSON.stringify(persistentSchemaProfile(state.schema))
        || !Array.isArray(document.owners))
        throw new Error("persistent game-data schema is incompatible");
    const transaction = candidateBeginGameDataTransaction(store, state.generation), selected = new Set<string>();
    let restoredOwners = 0, restoredValues = 0, skippedOwners = 0;
    try {
        for (const raw of document.owners) {
            if (!Array.isArray(raw) || raw.length !== 4 || typeof raw[0] !== "string" || !durable.test(raw[0]) || selected.has(raw[0])
                || !Array.isArray(raw[1]) || !Array.isArray(raw[2]) || !Array.isArray(raw[3]))
                throw new TypeError("persistent owner record is invalid");
            selected.add(raw[0]);
            const handle = resolveOwner(raw[0]);
            if (handle === null) {
                skippedOwners += 1;
                continue;
            }
            const [, owner] = decodeOwner(state, handle);
            if (owner.entityId !== raw[0])
                throw new Error("persistent owner resolver mismatch");
            const restorePairs = (pairs: unknown[], domain: "numeric" | "inventory" | "blackboard") => {
                let prior = "";
                for (const pair of pairs) {
                    if (!Array.isArray(pair) || pair.length !== 2 || typeof pair[0] !== "string" || !durable.test(pair[0]) || pair[0] <= prior)
                        throw new TypeError("persistent value record is invalid");
                    prior = pair[0];
                    if (domain === "numeric")
                        candidateSetGameDataBaseValue(transaction, handle, pair[0], pair[1] as number);
                    else if (domain === "inventory")
                        candidateMutateGameDataInventory(transaction, handle, pair[0], pair[1] as number);
                    else
                        candidateWriteGameDataBlackboard(transaction, handle, pair[0], pair[1] as boolean | number | string | null);
                    restoredValues += 1;
                }
            };
            restorePairs(raw[1], "numeric");
            restorePairs(raw[2], "inventory");
            restorePairs(raw[3], "blackboard");
            restoredOwners += 1;
        }
        candidateCommitGameDataTransaction(transaction);
        return Object.freeze({ restoredOwners, restoredValues, skippedOwners });
    }
    catch (error) {
        if (!transaction.closed)
            candidateAbortGameDataTransaction(transaction);
        throw error;
    }
}
/** Candidate AX-DAT-019. */
export function candidateDestroyGameDataStore(store: CandidateGameDataStore): void {
    const state = stores.get(store);
    if (state === undefined || !Object.isFrozen(store))
        throw new TypeError("game-data store is foreign");
    if (state.closed)
        return;
    if (state.transaction !== null)
        closeTransaction(state.transaction);
    state.slots = [];
    state.free = [];
    state.slotGenerations = [];
    state.entityHandles.clear();
    state.schema.leases -= 1;
    state.closed = true;
}
