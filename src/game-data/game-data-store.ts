import { canonicalizeGameDataNumber, readGameDataSchemaSnapshot, type GameDataSchema, type GameDataSchemaSnapshot } from "./game-data-schema.ts";
export interface TypedStoreCandidate {
    readonly ownerCount: number;
    readonly generation: number;
    readonly byteLength: number;
    readonly closed: boolean;
}
export interface TypedTransactionCandidate {
    readonly tick: number;
    readonly stagedCount: number;
    readonly closed: boolean;
}
export interface TypedGameDataChange {
    readonly owner: number;
    readonly domain: "numeric" | "inventory" | "blackboard";
    readonly id: string;
    readonly oldValue: boolean | number | string | null;
    readonly newValue: boolean | number | string | null;
}
export type TypedChangeBatch = Readonly<{
    readonly kind: "changes";
    readonly records: readonly Readonly<TypedGameDataChange>[];
}> | Readonly<{
    readonly kind: "resync";
    readonly requiredRecords: number;
}>;
export interface TypedCommitCandidate {
    readonly generation: number;
    readonly tick: number;
    readonly changes: TypedChangeBatch;
}
export interface TypedOwnerSnapshotCandidate {
    readonly entityId: string;
    readonly numericBase: Readonly<Record<string, number>>;
    readonly numericCurrent: Readonly<Record<string, number>>;
    readonly inventory: Readonly<Record<string, number>>;
    readonly blackboard: Readonly<Record<string, boolean | number | string | null>>;
}
export interface TypedModifierCandidate {
    readonly id: string;
    readonly targetId: string;
    readonly sourceId: string;
    readonly operation: "override" | "add" | "multiply";
    readonly value: number;
    readonly priority: number;
    readonly expiryTick: number | null;
}
interface TypedStoreState {
    schema: GameDataSchemaSnapshot;
    ownerCapacity: number;
    modifierCapacity: number;
    stackCapacity: number;
    numericCount: number;
    stagedCapacity: number;
    changeCapacity: number;
    base: Float64Array;
    current: Float64Array;
    generations: Uint32Array;
    live: Uint8Array;
    entityIds: (string | null)[];
    entitySlots: Map<string, number>;
    free: Uint32Array;
    freeCount: number;
    nextSlot: number;
    stageDomains: Uint8Array;
    stageSlots: Uint32Array;
    stageKeys: Uint16Array;
    stageValues: Float64Array;
    stageEntityWords: Uint32Array;
    stageEntityPresent: Uint8Array;
    hashTable: Uint32Array;
    stageModifierWords: Uint32Array;
    stageModifierOperations: Uint8Array;
    stageModifierPriorities: Int32Array;
    stageModifierExpiries: Float64Array;
    stageModifierExpiryPresent: Uint8Array;
    inventoryOwners: Uint32Array;
    inventoryKeys: Uint16Array;
    inventoryQuantities: Int32Array;
    inventoryLive: Uint8Array;
    inventoryHash: Uint32Array;
    inventoryFree: Uint32Array;
    inventoryNextByOwner: Int32Array;
    inventoryOwnerHeads: Int32Array;
    inventoryFreeCount: number;
    inventoryNext: number;
    inventoryCount: number;
    modifierOwners: Uint32Array;
    modifierTargets: Uint16Array;
    modifierIdentityWords: Uint32Array;
    modifierOperations: Uint8Array;
    modifierValues: Float64Array;
    modifierPriorities: Int32Array;
    modifierExpiries: Float64Array;
    modifierExpiryPresent: Uint8Array;
    modifierLive: Uint8Array;
    modifierHash: Uint32Array;
    modifierFree: Uint32Array;
    modifierNextByOwner: Int32Array;
    modifierOwnerHeads: Int32Array;
    expiryHeap: Uint32Array;
    expiryHeapPositions: Int32Array;
    expiryHeapCount: number;
    modifierFreeCount: number;
    modifierNext: number;
    modifierCount: number;
    blackboardNumeric: Float64Array;
    blackboardEntityWords: Uint32Array;
    blackboardEntityPresent: Uint8Array;
    blackboardNumericKeys: Uint16Array;
    blackboardEntityKeys: Uint16Array;
    numericIndices: Map<string, number>;
    itemIndices: Map<string, number>;
    blackboardIndices: Map<string, number>;
    idScratch: Uint32Array;
    transaction: TypedTransactionState | null;
    ownerCount: number;
    generation: number;
    byteLength: number;
    closed: boolean;
    restoreFence: boolean;
}
interface TypedTransactionState {
    store: TypedStoreState;
    tick: number;
    count: number;
    closed: boolean;
}
const stores = new WeakMap<TypedStoreCandidate, TypedStoreState>(), transactions = new WeakMap<TypedTransactionCandidate, TypedTransactionState>();
const handleStride = 100001;
const durableIdPattern = /^[0-9a-f]{32}$/u;
/** M24 exact durable-ID word codec candidate; experiment-only. */
function encodeDurableGameDataId(id: string, output: Uint32Array, offset: number): void {
    if (!durableIdPattern.test(id) || !(output instanceof Uint32Array) || !Number.isSafeInteger(offset)
        || offset < 0 || offset + 4 > output.length)
        throw new TypeError("durable ID codec input is invalid");
    output[offset] = Number.parseInt(id.slice(0, 8), 16);
    output[offset + 1] = Number.parseInt(id.slice(8, 16), 16);
    output[offset + 2] = Number.parseInt(id.slice(16, 24), 16);
    output[offset + 3] = Number.parseInt(id.slice(24, 32), 16);
}
/** M24 exact durable-ID word decoder candidate; experiment-only cold path. */
function decodeDurableGameDataId(input: Uint32Array, offset: number): string {
    if (!(input instanceof Uint32Array) || !Number.isSafeInteger(offset) || offset < 0 || offset + 4 > input.length)
        throw new TypeError("durable ID codec input is invalid");
    let result = "";
    for (let index = 0; index < 4; index += 1)
        result += input[offset + index]!.toString(16).padStart(8, "0");
    return result;
}
function nextPowerOfTwo(value: number): number {
    let result = 1;
    while (result < value)
        result *= 2;
    return result;
}
function requireTypedStore(store: TypedStoreCandidate): TypedStoreState {
    const state = stores.get(store);
    if (state === undefined || !Object.isFrozen(store) || state.closed)
        throw new TypeError("typed game-data store is closed or foreign");
    return state;
}
function decodeTypedOwner(state: TypedStoreState, handle: number): number {
    if (!Number.isSafeInteger(handle) || handle < 1)
        throw new RangeError("typed owner handle is invalid");
    const generation = Math.floor((handle - 1) / handleStride), slot = (handle - 1) % handleStride;
    if (slot >= state.ownerCapacity || generation < 1 || state.generations[slot] !== generation || state.live[slot] === 0)
        throw new Error("typed owner handle is stale");
    return slot;
}
function encodeTypedOwner(slot: number, generation: number): number {
    const handle = generation * handleStride + slot + 1;
    if (!Number.isSafeInteger(handle))
        throw new RangeError("typed owner generation is exhausted");
    return handle;
}
/** AX-DAT-005 */
export function createGameDataStore(schema: GameDataSchema,
ownerCapacity: number, modifierCapacity: number, stackCapacity: number, stagedCapacity: number, changeCapacity: number): TypedStoreCandidate {
    if (!Number.isSafeInteger(ownerCapacity) || ownerCapacity < 1 || ownerCapacity > 100000 || !Number.isSafeInteger(stagedCapacity)
        || stagedCapacity < 1 || stagedCapacity > 1000000 || !Number.isSafeInteger(changeCapacity)
        || changeCapacity < 0 || changeCapacity > 1000000 || !Number.isSafeInteger(modifierCapacity)
        || modifierCapacity < 0 || modifierCapacity > 1000000 || !Number.isSafeInteger(stackCapacity)
        || stackCapacity < 0 || stackCapacity > 1000000)
        throw new RangeError("typed store capacity is invalid");
    const snapshot = readGameDataSchemaSnapshot(schema), numericCount = snapshot.numeric.length, cells = ownerCapacity * numericCount;
    if (!Number.isSafeInteger(cells) || cells > 16777216)
        throw new RangeError("typed numeric cell ceiling is exceeded");
    const blackboardNumericKeys = new Uint16Array(snapshot.blackboard.filter(value =>
    value.kind !== "entity").length), blackboardEntityKeys = new Uint16Array(snapshot.blackboard.length - blackboardNumericKeys.length);
    let numericBlackboardCount = 0, entityBlackboardCount = 0;
    for (let key = 0; key < snapshot.blackboard.length; key += 1) {
        if (snapshot.blackboard[key]!.kind === "entity")
            blackboardEntityKeys[entityBlackboardCount++] = key;
        else
            blackboardNumericKeys[numericBlackboardCount++] = key;
    }
    const numericBlackboardCells = ownerCapacity * numericBlackboardCount, entityBlackboardCells = ownerCapacity * entityBlackboardCount;
    if (!Number.isSafeInteger(numericBlackboardCells) || !Number.isSafeInteger(entityBlackboardCells)
        || numericBlackboardCells + entityBlackboardCells > 16777216)
        throw new RangeError("typed blackboard cell ceiling is exceeded");
    const hashCapacity = nextPowerOfTwo(stagedCapacity * 2), base = new Float64Array(cells), current = new Float64Array(cells),
    generations = new Uint32Array(ownerCapacity), live = new Uint8Array(ownerCapacity), free = new Uint32Array(ownerCapacity), stageDomains
    = new Uint8Array(stagedCapacity), stageSlots = new Uint32Array(stagedCapacity), stageKeys = new Uint16Array(stagedCapacity), stageValues
    = new Float64Array(stagedCapacity), stageEntityWords = new Uint32Array(stagedCapacity * 4), stageEntityPresent = new Uint8Array(stagedCapacity),
    stageModifierWords = new Uint32Array(stagedCapacity * 8), stageModifierOperations = new Uint8Array(stagedCapacity),
    stageModifierPriorities = new Int32Array(stagedCapacity), stageModifierExpiries = new Float64Array(stagedCapacity),
    stageModifierExpiryPresent = new Uint8Array(stagedCapacity), hashTable = new Uint32Array(hashCapacity), inventoryOwners
    = new Uint32Array(stackCapacity), inventoryKeys = new Uint16Array(stackCapacity), inventoryQuantities = new Int32Array(stackCapacity),
    inventoryLive = new Uint8Array(stackCapacity), inventoryFree = new Uint32Array(stackCapacity), inventoryNextByOwner
    = new Int32Array(stackCapacity), inventoryOwnerHeads = new Int32Array(ownerCapacity), inventoryHash = new Uint32Array(nextPowerOfTwo(Math
        .max(1, stackCapacity * 2))), modifierOwners = new Uint32Array(modifierCapacity),
        modifierTargets = new Uint16Array(modifierCapacity), modifierIdentityWords = new Uint32Array(modifierCapacity * 8),
        modifierOperations = new Uint8Array(modifierCapacity), modifierValues = new Float64Array(modifierCapacity),
        modifierPriorities = new Int32Array(modifierCapacity), modifierExpiries = new Float64Array(modifierCapacity),
        modifierExpiryPresent = new Uint8Array(modifierCapacity), modifierLive = new Uint8Array(modifierCapacity), modifierFree
        = new Uint32Array(modifierCapacity), modifierNextByOwner = new Int32Array(modifierCapacity), modifierOwnerHeads = new Int32Array(ownerCapacity),
        expiryHeap = new Uint32Array(modifierCapacity), expiryHeapPositions = new Int32Array(modifierCapacity), modifierHash
        = new Uint32Array(nextPowerOfTwo(Math.max(1, modifierCapacity * 2))), blackboardNumeric = new Float64Array(numericBlackboardCells),
        blackboardEntityWords = new Uint32Array(entityBlackboardCells * 4), blackboardEntityPresent = new Uint8Array(entityBlackboardCells),
        idScratch = new Uint32Array(4), byteLength = base.byteLength + current.byteLength + generations.byteLength + live.byteLength + free.byteLength
        + stageDomains.byteLength + stageSlots.byteLength + stageKeys.byteLength + stageValues.byteLength
        + stageEntityWords.byteLength + stageEntityPresent.byteLength + stageModifierWords.byteLength
        + stageModifierOperations.byteLength + stageModifierPriorities.byteLength + stageModifierExpiries.byteLength
        + stageModifierExpiryPresent.byteLength + hashTable.byteLength
        + inventoryOwners.byteLength + inventoryKeys.byteLength + inventoryQuantities.byteLength + inventoryLive.byteLength
        + inventoryHash.byteLength + inventoryFree.byteLength + inventoryNextByOwner.byteLength + inventoryOwnerHeads.byteLength
        + modifierOwners.byteLength + modifierTargets.byteLength + modifierIdentityWords.byteLength + modifierOperations.byteLength
        + modifierValues.byteLength + modifierPriorities.byteLength + modifierExpiries.byteLength + modifierExpiryPresent.byteLength
        + modifierLive.byteLength + modifierHash.byteLength + modifierFree.byteLength + modifierNextByOwner.byteLength
        + modifierOwnerHeads.byteLength + expiryHeap.byteLength + expiryHeapPositions.byteLength
        + blackboardNumeric.byteLength + blackboardEntityWords.byteLength + blackboardEntityPresent.byteLength
        + blackboardNumericKeys.byteLength + blackboardEntityKeys.byteLength + idScratch.byteLength;
    if (byteLength > 268435456)
        throw new RangeError("typed game-data store exceeds 256 MiB");
    generations.fill(1);
    inventoryNextByOwner.fill(-1);
    inventoryOwnerHeads.fill(-1);
    modifierNextByOwner.fill(-1);
    modifierOwnerHeads.fill(-1);
    expiryHeapPositions.fill(-1);
    const state: TypedStoreState = { schema: snapshot, ownerCapacity, modifierCapacity, stackCapacity, numericCount, stagedCapacity,
        changeCapacity, base, current,
        generations, live, entityIds: new Array(ownerCapacity).fill(null), entitySlots: new Map(), free, freeCount: 0, nextSlot: 0,
        stageDomains, stageSlots, stageKeys, stageValues, stageEntityWords, stageEntityPresent, hashTable,
        stageModifierWords, stageModifierOperations, stageModifierPriorities, stageModifierExpiries, stageModifierExpiryPresent,
        numericIndices: new Map(snapshot.numeric.map((value, index) => [value.id, index])),
        itemIndices: new Map(snapshot.items.map((value, index) => [value.id, index])),
        blackboardIndices: new Map(snapshot.blackboard.map((value, index) => [value.id, index])),
        idScratch,
        inventoryOwners, inventoryKeys, inventoryQuantities, inventoryLive, inventoryHash, inventoryFree,
        inventoryNextByOwner, inventoryOwnerHeads,
        inventoryFreeCount: 0, inventoryNext: 0, inventoryCount: 0, modifierOwners, modifierTargets, modifierIdentityWords,
        modifierOperations, modifierValues, modifierPriorities, modifierExpiries, modifierExpiryPresent, modifierLive, modifierHash,
        modifierFree, modifierNextByOwner, modifierOwnerHeads, expiryHeap, expiryHeapPositions, expiryHeapCount: 0,
        modifierFreeCount: 0, modifierNext: 0, modifierCount: 0, blackboardNumeric,
        blackboardEntityWords, blackboardEntityPresent, blackboardNumericKeys, blackboardEntityKeys,
        transaction: null, ownerCount: 0, generation: 1, byteLength, closed: false, restoreFence: false };
    let facade: TypedStoreCandidate;
    facade = Object.freeze(Object.defineProperties({}, { ownerCount: { enumerable: true, get: () => state.closed ? 0 : state.ownerCount },
        generation: { enumerable: true, get: () => state.closed ? 0 : state.generation },
        byteLength: { enumerable: true, get: () => state.closed ? 0 : state.byteLength },
        closed: { enumerable: true, get: () => state.closed } })) as TypedStoreCandidate;
    stores.set(facade, state);
    return facade;
}
/** AX-DAT-006 */
export function allocateGameDataOwner(store: TypedStoreCandidate, entityId: string): number {
    const state = requireTypedStore(store);
    if (!durableIdPattern.test(entityId) || state.transaction !== null)
        throw new TypeError("typed owner identity is invalid");
    if (state.entitySlots.has(entityId))
        throw new Error("typed owner identity is duplicate");
    const slot = state.freeCount > 0 ? state.free[--state.freeCount]! : state.nextSlot++;
    if (slot >= state.ownerCapacity) {
        state.nextSlot = state.ownerCapacity;
        throw new RangeError("typed owner capacity is exhausted");
    }
    const offset = slot * state.numericCount;
    for (let key = 0; key < state.numericCount; key += 1)
        baseCurrent(state, offset + key, state.schema.numeric[key]!.defaultValue);
    const numericBlackboardCount = state.blackboardNumericKeys.length, entityBlackboardCount = state.blackboardEntityKeys.length;
    for (let index = 0; index < numericBlackboardCount; index += 1) {
        const definition = state.schema.blackboard[state.blackboardNumericKeys[index]!]!, value = definition.defaultValue;
        state.blackboardNumeric[slot * numericBlackboardCount + index] = typeof value === "boolean" ? (value ? 1 : 0) : value as number;
    }
    for (let index = 0; index < entityBlackboardCount; index += 1) {
        const cell = slot * entityBlackboardCount + index, value = state.schema.blackboard[state.blackboardEntityKeys[index]!]!.defaultValue;
        state.blackboardEntityPresent[cell] = value === null ? 0 : 1;
        if (value === null)
            state.blackboardEntityWords.fill(0, cell * 4, cell * 4 + 4);
        else
            encodeDurableGameDataId(value as string, state.blackboardEntityWords, cell * 4);
    }
    state.live[slot] = 1;
    state.entityIds[slot] = entityId;
    state.entitySlots.set(entityId, slot);
    state.ownerCount += 1;
    state.generation += 1;
    return encodeTypedOwner(slot, state.generations[slot]!);
}
function baseCurrent(state: TypedStoreState, offset: number, value: number): void { state.base[offset] = value; state.current[offset] = value; }
/** AX-DAT-007 */
export function releaseGameDataOwner(store: TypedStoreCandidate, handle: number): void {
    const state = requireTypedStore(store);
    if (state.transaction !== null)
        throw new Error("cannot release owner during typed transaction");
    const slot = decodeTypedOwner(state, handle), entityId = state.entityIds[slot]!;
    state.entitySlots.delete(entityId);
    while (state.inventoryOwnerHeads[slot]! >= 0) {
        const row = state.inventoryOwnerHeads[slot]!, key = state.inventoryKeys[row]!;
        publishInventoryValue(state, slot, key, 0);
    }
    while (state.modifierOwnerHeads[slot]! >= 0)
        removeModifierRow(state, state.modifierOwnerHeads[slot]!);
    state.blackboardNumeric.fill(0, slot * state.blackboardNumericKeys.length, (slot + 1) * state.blackboardNumericKeys.length);
    const entityStart = slot * state.blackboardEntityKeys.length, entityEnd = (slot + 1) * state.blackboardEntityKeys.length;
    state.blackboardEntityPresent.fill(0, entityStart, entityEnd);
    state.blackboardEntityWords.fill(0, entityStart * 4, entityEnd * 4);
    state.entityIds[slot] = null;
    state.live[slot] = 0;
    state.ownerCount -= 1;
    const generation = state.generations[slot]!;
    if (generation < Math.floor((Number.MAX_SAFE_INTEGER - slot - 1) / handleStride)) {
        state.generations[slot] = generation + 1;
        state.free[state.freeCount++] = slot;
    }
    state.generation += 1;
}
/** AX-DAT-008 */
export function beginGameDataTransaction(store: TypedStoreCandidate, tick: number): TypedTransactionCandidate {
    const state = requireTypedStore(store);
    if (!Number.isSafeInteger(tick) || tick < 0 || state.transaction !== null)
        throw new RangeError("typed transaction input is invalid");
    state.hashTable.fill(0);
    const transactionState: TypedTransactionState = { store: state, tick, count: 0, closed: false };
    let facade: TypedTransactionCandidate;
    facade = Object.freeze(Object.defineProperties({}, { tick: { enumerable: true, get: () => transactionState.tick },
        stagedCount: { enumerable: true, get: () => transactionState.closed ? 0 : transactionState.count },
        closed: { enumerable: true, get: () => transactionState.closed } })) as TypedTransactionCandidate;
    transactions.set(facade, transactionState);
    state.transaction = transactionState;
    return facade;
}
function requireTypedTransaction(transaction: TypedTransactionCandidate): TypedTransactionState {
    const state = transactions.get(transaction);
    if (state === undefined || !Object.isFrozen(transaction) || state.closed || state.store.closed || state.store.transaction !== state)
        throw new TypeError("typed transaction is closed or foreign");
    return state;
}
function stageHash(domain: number, slot: number, key: number, mask: number): number {
    return (Math.imul(domain + 1, 0x27d4eb2d) ^ Math.imul(slot + 1, -1640531527) ^ Math.imul(key + 1, 0x45d9f3b)) & mask;
}
function stageTypedValue(state: TypedTransactionState, domain: number, slot: number, key: number, value: number): number {
    const store = state.store, mask = store.hashTable.length - 1;
    let bucket = stageHash(domain, slot, key, mask);
    for (;;) {
        const encoded = store.hashTable[bucket]!;
        if (encoded === 0) {
            if (state.count >= store.stagedCapacity)
                throw new RangeError("typed staged capacity is exhausted");
            const index = state.count++;
            store.stageDomains[index] = domain;
            store.stageSlots[index] = slot;
            store.stageKeys[index] = key;
            store.stageValues[index] = value;
            store.hashTable[bucket] = index + 1;
            return index;
        }
        const index = encoded - 1;
        if (store.stageDomains[index] === domain && store.stageSlots[index] === slot && store.stageKeys[index] === key) {
            store.stageValues[index] = value;
            return index;
        }
        bucket = bucket + 1 & mask;
    }
}
/** AX-DAT-009 */
export function setGameDataBaseValue(transaction: TypedTransactionCandidate, owner: number, id: string, value: number): void {
    const state = requireTypedTransaction(transaction), key = state.store.numericIndices.get(id);
    if (key === undefined)
        throw new Error("typed numeric definition is unknown");
    setGameDataBaseValueByKey(transaction, owner, key, value);
}
/** AX-DAT-022 */
export function setGameDataBaseValueByKey(transaction: TypedTransactionCandidate, owner: number, key: number, value: number): void {
    const state = requireTypedTransaction(transaction), store = state.store, slot = decodeTypedOwner(store, owner);
    if (!Number.isInteger(key) || key < 0 || key >= store.numericCount)
        throw new RangeError("typed numeric key is invalid");
    const definition = store
        .schema.numeric[key]!, canonical = canonicalizeGameDataNumber(definition.kind, value, definition.minimum, definition.maximum, definition.rounding);
    stageTypedValue(state, 0, slot, key, canonical);
}
function inventoryHash(slot: number, key: number, mask: number): number {
    return (Math.imul(slot + 1, -1640531527) ^ Math.imul(key + 1, 0x45d9f3b)) & mask;
}
function findInventoryRow(store: TypedStoreState, slot: number, key: number): number {
    const mask = store.inventoryHash.length - 1;
    let bucket = inventoryHash(slot, key, mask);
    for (let probe = 0; probe < store.inventoryHash.length; probe += 1) {
        const encoded = store.inventoryHash[bucket]!;
        if (encoded === 0)
            return -1;
        if (encoded !== 0xffffffff) {
            const row = encoded - 1;
            if (store.inventoryLive[row] !== 0 && store.inventoryOwners[row] === slot && store.inventoryKeys[row] === key)
                return row;
        }
        bucket = bucket + 1 & mask;
    }
    return -1;
}
function stagedInventoryValue(state: TypedTransactionState, slot: number, key: number): number | undefined {
    const store = state.store, mask = store.hashTable.length - 1;
    let bucket = stageHash(1, slot, key, mask);
    for (;;) {
        const encoded = store.hashTable[bucket]!;
        if (encoded === 0)
            return undefined;
        const index = encoded - 1;
        if (store.stageDomains[index] === 1 && store.stageSlots[index] === slot && store.stageKeys[index] === key)
            return store.stageValues[index]!;
        bucket = bucket + 1 & mask;
    }
}
function modifierWordHash(words: Uint32Array, offset: number, seed: number): number {
    let hash = seed >>> 0;
    for (let index = 0; index < 4; index += 1) {
        hash ^= words[offset + index]!;
        hash = Math.imul(hash, 0x01000193) >>> 0;
    }
    return hash;
}
function sameFourWords(left: Uint32Array, leftOffset: number, right: Uint32Array, rightOffset: number): boolean {
    return left[leftOffset] === right[rightOffset] && left[leftOffset + 1] === right[rightOffset + 1]
        && left[leftOffset + 2] === right[rightOffset + 2] && left[leftOffset + 3] === right[rightOffset + 3];
}
function findModifierRowWords(store: TypedStoreState, slot: number, words: Uint32Array, offset: number): number {
    const mask = store.modifierHash.length - 1;
    let bucket = (modifierWordHash(words, offset, Math.imul(slot + 1, -1640531527))) & mask;
    for (let probe = 0; probe < store.modifierHash.length; probe += 1) {
        const encoded = store.modifierHash[bucket]!;
        if (encoded === 0)
            return -1;
        if (encoded !== 0xffffffff) {
            const row = encoded - 1;
            if (store.modifierLive[row] !== 0 && store.modifierOwners[row] === slot
                && sameFourWords(store.modifierIdentityWords, row * 8, words, offset))
                return row;
        }
        bucket = bucket + 1 & mask;
    }
    return -1;
}
function findStagedModifierIndex(state: TypedTransactionState, slot: number, words: Uint32Array, offset: number): number {
    const store = state.store, mask = store.hashTable.length - 1;
    let bucket = (modifierWordHash(words, offset, Math.imul(slot + 1, -1640531527)) ^ Math.imul(5, 0x27d4eb2d)) & mask;
    for (;;) {
        const encoded = store.hashTable[bucket]!;
        if (encoded === 0)
            return ~bucket;
        const index = encoded - 1;
        if (store.stageDomains[index] === 4 && store.stageSlots[index] === slot
            && sameFourWords(store.stageModifierWords, index * 8, words, offset))
            return index;
        bucket = bucket + 1 & mask;
    }
}
function stageModifier(state: TypedTransactionState, slot: number, modifier: TypedModifierCandidate | null, modifierId: string): number {
    const store = state.store, scratch = store.idScratch;
    encodeDurableGameDataId(modifierId, scratch, 0);
    const found = findStagedModifierIndex(state, slot, scratch, 0);
    let index: number;
    if (found >= 0)
        index = found;
    else {
        if (state.count >= store.stagedCapacity)
            throw new RangeError("typed staged capacity is exhausted");
        index = state.count++;
        const bucket = ~found;
        store.hashTable[bucket] = index + 1;
        store.stageDomains[index] = 4;
        store.stageSlots[index] = slot;
        store.stageModifierWords.set(scratch, index * 8);
    }
    if (modifier === null) {
        store.stageModifierOperations[index] = 255;
        store.stageModifierWords.fill(0, index * 8 + 4, index * 8 + 8);
        store.stageModifierExpiryPresent[index] = 0;
        return index;
    }
    encodeDurableGameDataId(modifier.sourceId, store.stageModifierWords, index * 8 + 4);
    store.stageKeys[index] = store.numericIndices.get(modifier.targetId)!;
    store.stageModifierOperations[index] = modifier.operation === "override" ? 0 : modifier.operation === "add" ? 1 : 2;
    store.stageValues[index] = modifier.value;
    store.stageModifierPriorities[index] = modifier.priority;
    store.stageModifierExpiryPresent[index] = modifier.expiryTick === null ? 0 : 1;
    store.stageModifierExpiries[index] = modifier.expiryTick ?? 0;
    return index;
}
function exactFrozenModifier(value: TypedModifierCandidate): boolean {
    if (typeof value !== "object" || value === null || !Object.isFrozen(value) || Reflect.ownKeys(value).some(key => typeof key === "symbol"))
        return false;
    const descriptors = Object.getOwnPropertyDescriptors(value);
    return JSON.stringify(Object.keys(descriptors).sort()) === JSON.stringify(["expiryTick", "id", "operation", "priority", "sourceId", "targetId", "value"])
        && Object.values(descriptors).every(descriptor => "value" in descriptor && descriptor.enumerable);
}
/** AX-DAT-010 */
export function upsertGameDataModifier(transaction: TypedTransactionCandidate, owner: number, modifier: TypedModifierCandidate): void {
    const state = requireTypedTransaction(transaction), slot = decodeTypedOwner(state.store, owner);
    if (!exactFrozenModifier(modifier) || !durableIdPattern.test(modifier.id) || !durableIdPattern.test(modifier.sourceId)
        || !durableIdPattern.test(modifier.targetId) || !["override", "add", "multiply"].includes(modifier.operation)
        || !Number.isFinite(modifier.value) || !Number.isInteger(modifier.priority) || modifier.priority < -0x80000000
        || modifier.priority > 0x7fffffff || modifier.expiryTick !== null
        && (!Number.isSafeInteger(modifier.expiryTick) || modifier.expiryTick < 0)
        || !state.store.numericIndices.has(modifier.targetId))
        throw new TypeError("typed modifier is invalid");
    stageModifier(state, slot, modifier, modifier.id);
}
/** AX-DAT-011 */
export function removeGameDataModifier(transaction: TypedTransactionCandidate, owner: number, modifierId: string): boolean {
    const state = requireTypedTransaction(transaction), store = state.store, slot = decodeTypedOwner(store, owner);
    if (!durableIdPattern.test(modifierId))
        throw new TypeError("typed modifier ID is invalid");
    const scratch = store.idScratch;
    encodeDurableGameDataId(modifierId, scratch, 0);
    const staged = findStagedModifierIndex(state, slot, scratch, 0), exists = staged >= 0
        ? store.stageModifierOperations[staged] !== 255 : findModifierRowWords(store, slot, scratch, 0) >= 0;
    if (!exists)
        return false;
    stageModifier(state, slot, null, modifierId);
    return true;
}
/** AX-DAT-012 */
export function mutateGameDataInventory(transaction: TypedTransactionCandidate, owner: number, id: string, delta: number): void {
    const state = requireTypedTransaction(transaction), store = state.store, slot = decodeTypedOwner(store, owner), key = store.itemIndices.get(id);
    if (key === undefined || !Number.isSafeInteger(delta))
        throw new TypeError("typed inventory mutation is invalid");
    const staged = stagedInventoryValue(state, slot, key), row = staged === undefined ?
        findInventoryRow(store, slot, key) : -1, current = staged ?? (row < 0 ? 0 : store.inventoryQuantities[row]!), next = current + delta;
    if (!Number.isSafeInteger(next) || next < 0 || next > store.schema.items[key]!.maximumStack)
        throw new RangeError("typed inventory quantity is invalid");
    stageTypedValue(state, 1, slot, key, next);
}
/** AX-DAT-013 */
export function writeGameDataBlackboard(transaction: TypedTransactionCandidate, owner: number, id: string, value: boolean | number | string | null): void {
    const state = requireTypedTransaction(transaction), store = state.store, slot = decodeTypedOwner(store, owner), key = store.blackboardIndices.get(id);
    if (key === undefined)
        throw new Error("typed blackboard definition is unknown");
    const definition = store.schema.blackboard[key]!;
    if (definition.kind === "entity") {
        if (value !== null && (typeof value !== "string" || !durableIdPattern.test(value)))
            throw new TypeError("typed entity blackboard value is invalid");
        const index = stageTypedValue(state, 3, slot, key, 0);
        store.stageEntityPresent[index] = value === null ? 0 : 1;
        if (value === null)
            store.stageEntityWords.fill(0, index * 4, index * 4 + 4);
        else
            encodeDurableGameDataId(value, store.stageEntityWords, index * 4);
        return;
    }
    let canonical: number;
    if (definition.kind === "boolean") {
        if (typeof value !== "boolean")
            throw new TypeError("typed boolean blackboard value is invalid");
        canonical = value ? 1 : 0;
    }
    else if (definition.kind === "i32") {
        if (typeof value !== "number" || !Number.isInteger(value) || value < -0x80000000 || value > 0x7fffffff)
            throw new TypeError("typed i32 blackboard value is invalid");
        canonical = value;
    }
    else {
        if (typeof value !== "number" || !Number.isFinite(value))
            throw new TypeError("typed f64 blackboard value is invalid");
        canonical = Object.is(value, -0) ? 0 : value;
    }
    stageTypedValue(state, 2, slot, key, canonical);
}
function closeTypedTransaction(state: TypedTransactionState): void { state.closed = true; state.store.transaction = null; state.count = 0; }
interface ModifierOwnerCandidate {
    readonly slot: number;
    readonly base: number[];
    readonly current: number[];
    readonly modifiers: Map<string, TypedModifierCandidate>;
    readonly authorityModifierCount: number;
}
function readModifierRow(store: TypedStoreState, row: number): TypedModifierCandidate {
    const operation = store.modifierOperations[row] === 0 ? "override" : store.modifierOperations[row] === 1 ? "add" : "multiply";
    return Object.freeze({ id: decodeDurableGameDataId(store.modifierIdentityWords, row * 8),
        targetId: store.schema.numeric[store.modifierTargets[row]!]!.id,
        sourceId: decodeDurableGameDataId(store.modifierIdentityWords, row * 8 + 4), operation,
        value: store.modifierValues[row]!, priority: store.modifierPriorities[row]!,
        expiryTick: store.modifierExpiryPresent[row] === 0 ? null : store.modifierExpiries[row]! });
}
function createModifierOwnerCandidate(store: TypedStoreState, slot: number): ModifierOwnerCandidate {
    const base = Array.from(store.base.subarray(slot * store.numericCount,
    (slot + 1) * store.numericCount)), current = new Array<number>(store.numericCount), modifiers = new Map<string, TypedModifierCandidate>();
    let row = store.modifierOwnerHeads[slot]!, count = 0;
    while (row >= 0) {
        const modifier = readModifierRow(store, row);
        modifiers.set(modifier.id, modifier);
        count += 1;
        row = store.modifierNextByOwner[row]!;
    }
    return { slot, base, current, modifiers, authorityModifierCount: count };
}
function reduceModifierCandidate(store: TypedStoreState, candidate: ModifierOwnerCandidate, key: number): number {
    const definition = store.schema.numeric[key]!, modifiers = [...candidate.modifiers.values()].filter(value => value.targetId === definition.id)
        .sort((left, right) => (left.operation === right.operation ? 0 : left.operation === "override" ? -1
        : right.operation === "override" ? 1 : left.operation === "add" ? -1 : 1) || left.priority - right.priority
        || left.sourceId.localeCompare(right.sourceId) || left.id.localeCompare(right.id));
    let base = candidate.base[key]!, additive = 0, multiplier = 1;
    for (const modifier of modifiers) {
        if (modifier.operation === "override")
            base = modifier.value;
        else if (modifier.operation === "add")
            additive += modifier.value;
        else
            multiplier *= modifier.value;
        if (!Number.isFinite(base) || !Number.isFinite(additive) || !Number.isFinite(multiplier))
            throw new RangeError("typed modifier reduction overflow");
    }
    const combined = (base + additive) * multiplier;
    if (!Number.isFinite(combined))
        throw new RangeError("typed modifier reduction overflow");
    return canonicalizeGameDataNumber(definition.kind, combined, definition.minimum, definition.maximum, definition.rounding);
}
/** AX-DAT-014 */
export function commitGameDataTransaction(transaction: TypedTransactionCandidate): TypedCommitCandidate {
    const state = requireTypedTransaction(transaction),
    store = state.store, changes: TypedGameDataChange[] = [], modifierOwners = new Map<number, ModifierOwnerCandidate>();
    try {
        let inventoryAdditions = 0;
        if (store.expiryHeapCount > 0 && store.modifierExpiries[store.expiryHeap[0]!]! <= state.tick)
            for (let index = 0; index < store.expiryHeapCount; index += 1) {
                const row = store.expiryHeap[index]!;
                if (store.modifierExpiries[row]! <= state.tick) {
                    const slot = store.modifierOwners[row]!;
                    if (!modifierOwners.has(slot))
                        modifierOwners.set(slot, createModifierOwnerCandidate(store, slot));
                }
            }
        for (let index = 0; index < state.count; index += 1) {
            const domain = store.stageDomains[index]!, slot = store.stageSlots[index]!, key = store.stageKeys[index]!, newValue = store.stageValues[index]!;
            if (domain === 0) {
                let candidate = modifierOwners.get(slot);
                if (candidate === undefined) {
                    candidate = createModifierOwnerCandidate(store, slot);
                    modifierOwners.set(slot, candidate);
                }
                candidate.base[key] = newValue;
            }
            else if (domain === 1) {
                const row = findInventoryRow(store, slot, key), oldValue = row < 0 ? 0 : store.inventoryQuantities[row]!;
                if (row < 0 && newValue > 0)
                    inventoryAdditions += 1;
                if (oldValue !== newValue)
                    changes.push({ owner: encodeTypedOwner(slot, store.generations[slot]!), domain: "inventory",
                        id: store.schema.items[key]!.id, oldValue, newValue });
            }
            else if (domain === 2 || domain === 3) {
                const definition = store.schema.blackboard[key]!,
                oldValue = readBlackboardCell(store, slot, key), finalValue = domain === 3 ? (store.stageEntityPresent[index] === 0 ? null
                    : decodeDurableGameDataId(store.stageEntityWords, index * 4))
                    : definition.kind === "boolean" ? newValue !== 0 : newValue;
                if (!Object.is(oldValue, finalValue))
                    changes.push({ owner: encodeTypedOwner(slot, store.generations[slot]!), domain: "blackboard",
                        id: definition.id, oldValue, newValue: finalValue });
            }
            else {
                let candidate = modifierOwners.get(slot);
                if (candidate === undefined) {
                    candidate = createModifierOwnerCandidate(store, slot);
                    modifierOwners.set(slot, candidate);
                }
                const modifierId = decodeDurableGameDataId(store.stageModifierWords, index * 8);
                if (store.stageModifierOperations[index] === 255)
                    candidate.modifiers.delete(modifierId);
                else
                    candidate.modifiers.set(modifierId, Object.freeze({ id: modifierId, targetId: store.schema.numeric[key]!.id,
                        sourceId: decodeDurableGameDataId(store.stageModifierWords, index * 8 + 4),
                        operation: store.stageModifierOperations[index] === 0 ? "override" : store.stageModifierOperations[index] === 1 ? "add" : "multiply",
                        value: newValue, priority: store.stageModifierPriorities[index]!, expiryTick: store.stageModifierExpiryPresent[index] === 0
                            ? null : store.stageModifierExpiries[index]! }));
            }
        }
        if (inventoryAdditions > store.stackCapacity - store.inventoryCount)
            throw new RangeError("typed inventory capacity is exhausted");
        let candidateModifierCount = store.modifierCount;
        for (const candidate of modifierOwners.values()) {
            for (const [id, modifier] of candidate.modifiers)
                if (modifier.expiryTick !== null && modifier.expiryTick <= state.tick)
                    candidate.modifiers.delete(id);
            candidateModifierCount += candidate.modifiers.size - candidate.authorityModifierCount;
            for (let key = 0; key < store.numericCount; key += 1) {
                const newValue = reduceModifierCandidate(store, candidate, key), oldValue = store.current[candidate.slot * store.numericCount + key]!;
                candidate.current[key] = newValue;
                if (!Object.is(oldValue, newValue))
                    changes.push({ owner: encodeTypedOwner(candidate.slot, store.generations[candidate.slot]!),
                        domain: "numeric", id: store.schema.numeric[key]!.id, oldValue, newValue });
            }
        }
        if (candidateModifierCount > store.modifierCapacity)
            throw new RangeError("typed modifier capacity is exhausted");
        changes.sort((left, right) => left.owner - right.owner || left.domain.localeCompare(right.domain) || left.id.localeCompare(right.id));
        const records = Object.freeze(changes.map(value => Object.freeze(value))), batch: TypedChangeBatch = records.length > store.changeCapacity
            ? Object.freeze({ kind: "resync", requiredRecords: records.length }) : Object.freeze({ kind: "changes", records });
        const generation = store.generation + 1;
        if (!Number.isSafeInteger(generation))
            throw new RangeError("typed store generation is exhausted");
        const result = Object.freeze({ generation, tick: state.tick, changes: batch });
        for (let index = 0; index < state.count; index += 1)
            if (store.stageDomains[index] === 4)
                publishStagedModifier(store, store.stageSlots[index]!, index, state.tick);
        while (store.expiryHeapCount > 0 && store.modifierExpiries[store.expiryHeap[0]!]! <= state.tick)
            removeModifierRow(store, store.expiryHeap[0]!);
        for (const candidate of modifierOwners.values()) {
            for (let key = 0; key < store.numericCount; key += 1) {
                store.base[candidate.slot * store.numericCount + key] = candidate.base[key]!;
                store.current[candidate.slot * store.numericCount + key] = candidate.current[key]!;
            }
        }
        for (let index = 0; index < state.count; index += 1) {
            const domain = store.stageDomains[index]!, slot = store.stageSlots[index]!, key = store.stageKeys[index]!, value = store.stageValues[index]!;
            if (domain === 1)
                publishInventoryValue(store, slot, key, value);
            else if (domain === 2 || domain === 3)
                publishBlackboardValue(store, slot, key, domain, value, index);
        }
        store.generation = generation;
        return result;
    }
    finally {
        closeTypedTransaction(state);
    }
}
function readBlackboardCell(store: TypedStoreState, slot: number, key: number): boolean | number | string | null {
    const definition = store.schema.blackboard[key]!;
    if (definition.kind === "entity") {
        const partition = store.blackboardEntityKeys.indexOf(key), cell = slot * store.blackboardEntityKeys.length + partition;
        return store.blackboardEntityPresent[cell] === 0 ? null : decodeDurableGameDataId(store.blackboardEntityWords, cell * 4);
    }
    const partition = store.blackboardNumericKeys.indexOf(key), value = store.blackboardNumeric[slot * store.blackboardNumericKeys.length + partition]!;
    return definition.kind === "boolean" ? value !== 0 : value;
}
function publishBlackboardValue(store: TypedStoreState, slot: number, key: number, domain: number, value: number, stageIndex: number): void {
    if (domain === 3) {
        const partition = store.blackboardEntityKeys.indexOf(key), cell = slot * store.blackboardEntityKeys.length + partition;
        store.blackboardEntityPresent[cell] = store.stageEntityPresent[stageIndex]!;
        for (let word = 0; word < 4; word += 1)
            store.blackboardEntityWords[cell * 4 + word] = store.stageEntityWords[stageIndex * 4 + word]!;
        return;
    }
    const partition = store.blackboardNumericKeys.indexOf(key);
    store.blackboardNumeric[slot * store.blackboardNumericKeys.length + partition] = value;
}
function publishInventoryValue(store: TypedStoreState, slot: number, key: number, value: number): void {
    const existing = findInventoryRow(store, slot, key), mask = store.inventoryHash.length - 1;
    if (existing >= 0) {
        if (value > 0) {
            store.inventoryQuantities[existing] = value;
            return;
        }
        let bucket = inventoryHash(slot, key, mask);
        while (store.inventoryHash[bucket] !== existing + 1)
            bucket = bucket + 1 & mask;
        store.inventoryHash[bucket] = 0xffffffff;
        store.inventoryLive[existing] = 0;
        store.inventoryQuantities[existing] = 0;
        let previous = -1, row = store.inventoryOwnerHeads[slot]!;
        while (row !== existing) {
            previous = row;
            row = store.inventoryNextByOwner[row]!;
        }
        if (previous < 0)
            store.inventoryOwnerHeads[slot] = store.inventoryNextByOwner[existing]!;
        else
            store.inventoryNextByOwner[previous] = store.inventoryNextByOwner[existing]!;
        store.inventoryNextByOwner[existing] = -1;
        store.inventoryFree[store.inventoryFreeCount++] = existing;
        store.inventoryCount -= 1;
        return;
    }
    if (value === 0)
        return;
    const row = store.inventoryFreeCount > 0 ? store.inventoryFree[--store.inventoryFreeCount]! : store.inventoryNext++;
    let bucket = inventoryHash(slot, key, mask), tombstone = -1, foundEmpty = false;
    for (let probe = 0; probe < store.inventoryHash.length; probe += 1) {
        const encoded = store.inventoryHash[bucket]!;
        if (encoded === 0) {
            foundEmpty = true;
            break;
        }
        if (encoded === 0xffffffff && tombstone < 0)
            tombstone = bucket;
        bucket = bucket + 1 & mask;
    }
    if (!foundEmpty && tombstone < 0)
        throw new Error("typed inventory hash invariant failed");
    if (tombstone >= 0)
        bucket = tombstone;
    store.inventoryOwners[row] = slot;
    store.inventoryKeys[row] = key;
    store.inventoryQuantities[row] = value;
    store.inventoryNextByOwner[row] = store.inventoryOwnerHeads[slot]!;
    store.inventoryOwnerHeads[slot] = row;
    store.inventoryLive[row] = 1;
    store.inventoryHash[bucket] = row + 1;
    store.inventoryCount += 1;
}
function expiryHeapLess(store: TypedStoreState, leftRow: number, rightRow: number): boolean {
    const leftTick = store.modifierExpiries[leftRow]!, rightTick = store.modifierExpiries[rightRow]!;
    if (leftTick !== rightTick)
        return leftTick < rightTick;
    for (let word = 0; word < 4; word += 1) {
        const left = store.modifierIdentityWords[leftRow * 8 + word]!, right = store.modifierIdentityWords[rightRow * 8 + word]!;
        if (left !== right)
            return left < right;
    }
    return leftRow < rightRow;
}
function swapExpiryHeap(store: TypedStoreState, left: number, right: number): void {
    const row = store.expiryHeap[left]!;
    store.expiryHeap[left] = store.expiryHeap[right]!;
    store.expiryHeap[right] = row;
    store.expiryHeapPositions[store.expiryHeap[left]!] = left;
    store.expiryHeapPositions[store.expiryHeap[right]!] = right;
}
function insertExpiryHeap(store: TypedStoreState, row: number): void {
    let index = store.expiryHeapCount++;
    store.expiryHeap[index] = row;
    store.expiryHeapPositions[row] = index;
    while (index > 0) {
        const parent = (index - 1) >>> 1;
        if (!expiryHeapLess(store, row, store.expiryHeap[parent]!))
            break;
        swapExpiryHeap(store, index, parent);
        index = parent;
    }
}
function removeExpiryHeap(store: TypedStoreState, row: number): void {
    let index = store.expiryHeapPositions[row]!;
    if (index < 0)
        return;
    const lastIndex = --store.expiryHeapCount, lastRow = store.expiryHeap[lastIndex]!;
    store.expiryHeapPositions[row] = -1;
    if (index === lastIndex)
        return;
    store.expiryHeap[index] = lastRow;
    store.expiryHeapPositions[lastRow] = index;
    const parent = index > 0 ? (index - 1) >>> 1 : -1;
    if (parent >= 0 && expiryHeapLess(store, lastRow, store.expiryHeap[parent]!)) {
        while (index > 0) {
            const nextParent = (index - 1) >>> 1;
            if (!expiryHeapLess(store, store.expiryHeap[index]!, store.expiryHeap[nextParent]!))
                break;
            swapExpiryHeap(store, index, nextParent);
            index = nextParent;
        }
    }
    else
        for (;;) {
            const left = index * 2 + 1;
            if (left >= store.expiryHeapCount)
                break;
            const right = left
                + 1, child = right < store.expiryHeapCount && expiryHeapLess(store, store.expiryHeap[right]!, store.expiryHeap[left]!) ? right : left;
            if (!expiryHeapLess(store, store.expiryHeap[child]!, store.expiryHeap[index]!))
                break;
            swapExpiryHeap(store, index, child);
            index = child;
        }
}
function removeModifierRow(store: TypedStoreState, row: number): void {
    removeExpiryHeap(store, row);
    const slot = store.modifierOwners[row]!, mask = store.modifierHash.length - 1;
    let bucket = modifierWordHash(store.modifierIdentityWords, row * 8, Math.imul(slot + 1, -1640531527)) & mask;
    for (let probe = 0; probe < store.modifierHash.length; probe += 1) {
        if (store.modifierHash[bucket] === row + 1) {
            store.modifierHash[bucket] = 0xffffffff;
            break;
        }
        bucket = bucket + 1 & mask;
    }
    let previous = -1, cursor = store.modifierOwnerHeads[slot]!;
    while (cursor !== row) {
        previous = cursor;
        cursor = store.modifierNextByOwner[cursor]!;
    }
    if (previous < 0)
        store.modifierOwnerHeads[slot] = store.modifierNextByOwner[row]!;
    else
        store.modifierNextByOwner[previous] = store.modifierNextByOwner[row]!;
    store.modifierLive[row] = 0;
    store.modifierNextByOwner[row] = -1;
    store.modifierIdentityWords.fill(0, row * 8, row * 8 + 8);
    store.modifierFree[store.modifierFreeCount++] = row;
    store.modifierCount -= 1;
}
function publishStagedModifier(store: TypedStoreState, slot: number, stageIndex: number, tick: number): void {
    const existing = findModifierRowWords(store, slot, store.stageModifierWords, stageIndex * 8), operation
    = store.stageModifierOperations[stageIndex]!, immediatelyExpired = operation !== 255 && store.stageModifierExpiryPresent[stageIndex] !== 0
        && store.stageModifierExpiries[stageIndex]! <= tick;
    if (operation === 255 || immediatelyExpired) {
        if (existing >= 0)
            removeModifierRow(store, existing);
        return;
    }
    if (existing >= 0) {
        removeExpiryHeap(store, existing);
        for (let word = 4; word < 8; word += 1)
            store.modifierIdentityWords[existing * 8 + word] = store.stageModifierWords[stageIndex * 8 + word]!;
        store.modifierTargets[existing] = store.stageKeys[stageIndex]!;
        store.modifierOperations[existing] = operation;
        store.modifierValues[existing] = store.stageValues[stageIndex]!;
        store.modifierPriorities[existing] = store.stageModifierPriorities[stageIndex]!;
        store.modifierExpiryPresent[existing] = store.stageModifierExpiryPresent[stageIndex]!;
        store.modifierExpiries[existing] = store.stageModifierExpiries[stageIndex]!;
        if (store.modifierExpiryPresent[existing] !== 0)
            insertExpiryHeap(store, existing);
        return;
    }
    const row = store.modifierFreeCount > 0 ? store.modifierFree[--store.modifierFreeCount]! : store.modifierNext++;
    for (let word = 0; word < 8; word += 1)
        store.modifierIdentityWords[row * 8 + word] = store.stageModifierWords[stageIndex * 8 + word]!;
    const mask = store.modifierHash.length - 1;
    let bucket = modifierWordHash(store.modifierIdentityWords, row * 8, Math.imul(slot + 1, -1640531527)) & mask, tombstone = -1, foundEmpty = false;
    for (let probe = 0; probe < store.modifierHash.length; probe += 1) {
        const encoded = store.modifierHash[bucket]!;
        if (encoded === 0) {
            foundEmpty = true;
            break;
        }
        if (encoded === 0xffffffff && tombstone < 0)
            tombstone = bucket;
        bucket = bucket + 1 & mask;
    }
    if (!foundEmpty && tombstone < 0)
        throw new Error("typed modifier hash invariant failed");
    if (tombstone >= 0)
        bucket = tombstone;
    store.modifierOwners[row] = slot;
    store.modifierTargets[row] = store.stageKeys[stageIndex]!;
    store.modifierOperations[row] = operation;
    store.modifierValues[row] = store.stageValues[stageIndex]!;
    store.modifierPriorities[row] = store.stageModifierPriorities[stageIndex]!;
    store.modifierExpiryPresent[row] = store.stageModifierExpiryPresent[stageIndex]!;
    store.modifierExpiries[row] = store.stageModifierExpiries[stageIndex]!;
    store.modifierNextByOwner[row] = store.modifierOwnerHeads[slot]!;
    store.modifierOwnerHeads[slot] = row;
    store.modifierLive[row] = 1;
    store.modifierHash[bucket] = row + 1;
    store.modifierCount += 1;
    if (store.modifierExpiryPresent[row] !== 0)
        insertExpiryHeap(store, row);
}
/** AX-DAT-015 */
export function abortGameDataTransaction(transaction: TypedTransactionCandidate): void {
    const state = transactions.get(transaction);
    if (state === undefined || !Object.isFrozen(transaction))
        throw new TypeError("typed transaction is foreign");
    if (!state.closed)
        closeTypedTransaction(state);
}
/** M24 typed numeric snapshot candidate. */
function readGameDataNumeric(store: TypedStoreCandidate, owner: number, id: string): number {
    const state = requireTypedStore(store), key = state.numericIndices.get(id);
    if (key === undefined)
        throw new Error("typed numeric definition is unknown");
    return readGameDataNumericByKey(store, owner, key);
}
/** AX-DAT-020 */
export function resolveGameDataNumericKey(store: TypedStoreCandidate, id: string): number {
    const key = requireTypedStore(store).numericIndices.get(id);
    if (key === undefined)
        throw new Error("typed numeric definition is unknown");
    return key;
}
/** AX-DAT-021 */
export function readGameDataNumericByKey(store: TypedStoreCandidate, owner: number, key: number): number {
    const state = requireTypedStore(store), slot = decodeTypedOwner(state, owner);
    if (!Number.isInteger(key) || key < 0 || key >= state.numericCount)
        throw new RangeError("typed numeric key is invalid");
    return state.current[slot * state.numericCount + key]!;
}
/** AX-DAT-023 */
export function canonicalizeGameDataValueByKey(store: TypedStoreCandidate, key: number, value: number): number {
    const state = requireTypedStore(store);
    if (!Number.isInteger(key) || key < 0 || key >= state.numericCount)
        throw new RangeError("typed numeric key is invalid");
    const definition = state.schema.numeric[key]!;
    return canonicalizeGameDataNumber(definition.kind, value, definition.minimum, definition.maximum, definition.rounding);
}
/** M24 typed inventory read candidate. */
function readGameDataInventory(store: TypedStoreCandidate, owner: number, id: string): number {
    const state = requireTypedStore(store), slot = decodeTypedOwner(state, owner), key = state.itemIndices.get(id);
    if (key === undefined)
        throw new Error("typed item definition is unknown");
    const row = findInventoryRow(state, slot, key);
    return row < 0 ? 0 : state.inventoryQuantities[row]!;
}
/** AX-DAT-016 */
export function readGameDataOwnerSnapshot(store: TypedStoreCandidate, owner: number): TypedOwnerSnapshotCandidate {
    const state = requireTypedStore(store), slot = decodeTypedOwner(state, owner), numericBase: Record<string, number> = {}, numericCurrent:
    Record<string, number> = {}, inventory: Record<string, number> = {}, blackboard: Record<string, boolean | number | string | null> = {};
    for (let key = 0; key < state.numericCount; key += 1) {
        const id = state.schema.numeric[key]!.id;
        numericBase[id] = state.base[slot * state.numericCount + key]!;
        numericCurrent[id] = state.current[slot * state.numericCount + key]!;
    }
    let row = state.inventoryOwnerHeads[slot]!;
    while (row >= 0) {
        inventory[state.schema.items[state.inventoryKeys[row]!]!.id] = state.inventoryQuantities[row]!;
        row = state.inventoryNextByOwner[row]!;
    }
    for (let key = 0; key < state.schema.blackboard.length; key += 1) {
        const definition = state.schema.blackboard[key]!;
        blackboard[definition.id] = readBlackboardCell(state, slot, key);
    }
    return Object.freeze({ entityId: state.entityIds[slot]!, numericBase: Object.freeze(numericBase), numericCurrent: Object.freeze(numericCurrent),
        inventory: Object.freeze(Object.fromEntries(Object.entries(inventory).sort(([left], [right]) => left.localeCompare(right)))),
        blackboard: Object.freeze(blackboard) });
}
/** M24 typed blackboard read candidate; experiment-only cold verification path. */
function readGameDataBlackboard(store: TypedStoreCandidate, owner: number, id: string): boolean | number | string | null {
    const state = requireTypedStore(store), slot = decodeTypedOwner(state, owner), key = state.blackboardIndices.get(id);
    if (key === undefined)
        throw new Error("typed blackboard definition is unknown");
    return readBlackboardCell(state, slot, key);
}
function typedPersistentScope(scope: string): boolean { return scope === "campaign" || scope === "profile"; }
function typedPersistentSchemaProfile(store: TypedStoreState): unknown {
    return [store.schema.numeric.filter(value => typedPersistentScope(value.scope)).map(value => [value.id, value.kind, value.scope,
            value.minimum, value.maximum, value.rounding]), store.schema.items.filter(value => typedPersistentScope(value.scope))
            .map(value => [value.id, value.scope, value.maximumStack]), store.schema.blackboard.filter(value => typedPersistentScope(value.scope))
            .map(value => [value.id, value.kind, value.scope])];
}
function exactFrozenOwnerSelection(value: readonly string[]): boolean {
    if (!Array.isArray(value) || !Object.isFrozen(value))
        return false;
    const descriptors = Object.getOwnPropertyDescriptors(value);
    if (Reflect.ownKeys(value).some(key => typeof key === "symbol") || Object.keys(descriptors).length !== value.length + 1)
        return false;
    for (let index = 0; index < value.length; index += 1) {
        const descriptor = descriptors[String(index)];
        if (descriptor === undefined || !("value" in descriptor) || typeof descriptor.value !== "string")
            return false;
    }
    return true;
}
/** AX-DAT-017 */
export function encodePersistentGameData(store: TypedStoreCandidate, entityIds: readonly string[]): Uint8Array {
    const state = requireTypedStore(store);
    if (!exactFrozenOwnerSelection(entityIds) || entityIds.length > state.ownerCapacity)
        throw new RangeError("typed owner selection is invalid");
    const selected = [...entityIds].sort(), owners: unknown[] = [];
    for (let index = 0; index < selected.length; index += 1) {
        const entityId = selected[index]!;
        if (!durableIdPattern.test(entityId) || index > 0 && selected[index - 1] === entityId)
            throw new TypeError("typed owner selection identity is invalid");
        const slot = state.entitySlots.get(entityId);
        if (slot === undefined)
            throw new Error("typed persistent owner is unknown");
        const numeric = state.schema.numeric.filter(value => typedPersistentScope(value.scope)).map((definition) => {
            const key = state.numericIndices.get(definition.id)!;
            return [definition.id, state.base[slot * state.numericCount + key]!];
        });
        const inventory: unknown[] = [];
        let row = state.inventoryOwnerHeads[slot]!;
        while (row >= 0) {
            const definition = state.schema.items[state.inventoryKeys[row]!]!;
            if (typedPersistentScope(definition.scope))
                inventory.push([definition.id, state.inventoryQuantities[row]!]);
            row = state.inventoryNextByOwner[row]!;
        }
        inventory.sort((left, right) => (left as string[])[0]!.localeCompare((right as string[])[0]!));
        const blackboard = state.schema.blackboard.filter(value => typedPersistentScope(value.scope))
            .map((definition, key) => [definition.id, readBlackboardCell(state, slot, state.blackboardIndices.get(definition.id) ?? key)]);
        owners.push([entityId, numeric, inventory, blackboard]);
    }
    const bytes = new TextEncoder().encode(JSON.stringify({ format: "AXDAT1", schema: typedPersistentSchemaProfile(state), owners }));
    if (bytes.length > 67108864)
        throw new RangeError("typed persistent game data exceeds 64 MiB");
    return bytes;
}
export interface TypedRestoreReportCandidate {
    readonly restoredOwners: number;
    readonly restoredValues: number;
    readonly skippedOwners: number;
}
function requireEmptyTypedAuthority(store: TypedStoreState): void {
    if (store.inventoryCount !== 0 || store.modifierCount !== 0)
        throw new Error("typed restore requires empty authority");
    for (let slot = 0; slot < store.ownerCapacity; slot += 1)
        if (store.live[slot] !== 0) {
            for (let key = 0; key < store.numericCount; key += 1) {
                const value = store.schema.numeric[key]!.defaultValue;
                if (!Object.is(store.base[slot * store.numericCount + key], value) || !Object.is(store.current[slot * store.numericCount + key], value))
                    throw new Error("typed restore requires empty authority");
            }
            for (let key = 0; key < store.schema.blackboard.length; key += 1)
                if (!Object.is(readBlackboardCell(store, slot, key), store.schema.blackboard[key]!.defaultValue))
                    throw new Error("typed restore requires empty authority");
        }
}
/** AX-DAT-018 */
export function restorePersistentGameData(store:
TypedStoreCandidate, bytes: Uint8Array, resolveOwner: (entityId: string) => number | null, migration: null = null): TypedRestoreReportCandidate {
    const state = requireTypedStore(store);
    if (!(bytes instanceof Uint8Array) || bytes.length < 1 || bytes.length > 67108864 || typeof resolveOwner !== "function" || migration !== null
        || state.restoreFence)
        throw new TypeError("typed persistent restore input is invalid");
    requireEmptyTypedAuthority(state);
    const text = new TextDecoder("utf-8", { fatal: true }).decode(bytes), parsed: unknown = JSON.parse(text);
    if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed) || JSON.stringify(parsed) !== text)
        throw new Error("typed persistent game data is noncanonical");
    const document = parsed as {
        format?: unknown;
        schema?: unknown;
        owners?: unknown;
    };
    if (document.format !== "AXDAT1" || JSON.stringify(document.schema) !== JSON.stringify(typedPersistentSchemaProfile(state))
        || !Array.isArray(document.owners))
        throw new Error("typed persistent game-data schema is incompatible");
    state.restoreFence = true;
    const transaction = beginGameDataTransaction(store, state.generation), selected = new Set<string>();
    let restoredOwners = 0, restoredValues = 0, skippedOwners = 0;
    try {
        for (const raw of document.owners) {
            if (!Array.isArray(raw) || raw.length !== 4 || typeof raw[0] !== "string" || !durableIdPattern.test(raw[0]) || selected.has(raw[0])
                || !Array.isArray(raw[1]) || !Array.isArray(raw[2]) || !Array.isArray(raw[3]))
                throw new TypeError("typed persistent owner record is invalid");
            selected.add(raw[0]);
            const handle = resolveOwner(raw[0]);
            if (handle === null) {
                skippedOwners += 1;
                continue;
            }
            const slot = decodeTypedOwner(state, handle);
            if (state.entityIds[slot] !== raw[0])
                throw new Error("typed persistent owner resolver mismatch");
            const restorePairs = (pairs: unknown[], domain: 0 | 1 | 2): void => {
                let prior = "";
                for (const pair of pairs) {
                    if (!Array.isArray(pair) || pair.length !== 2 || typeof pair[0] !== "string"
                        || !durableIdPattern.test(pair[0]) || pair[0] <= prior)
                        throw new TypeError("typed persistent value record is invalid");
                    prior = pair[0];
                    if (domain === 0)
                        setGameDataBaseValue(transaction, handle, pair[0], pair[1] as number);
                    else if (domain === 1)
                        mutateGameDataInventory(transaction, handle, pair[0], pair[1] as number);
                    else
                        writeGameDataBlackboard(transaction, handle, pair[0], pair[1] as boolean | number | string | null);
                    restoredValues += 1;
                }
            };
            restorePairs(raw[1], 0);
            restorePairs(raw[2], 1);
            restorePairs(raw[3], 2);
            restoredOwners += 1;
        }
        commitGameDataTransaction(transaction);
        return Object.freeze({ restoredOwners, restoredValues, skippedOwners });
    }
    catch (error) {
        if (!transaction.closed)
            abortGameDataTransaction(transaction);
        throw error;
    }
    finally {
        state.restoreFence = false;
    }
}
/** AX-DAT-019 */
export function destroyGameDataStore(store: TypedStoreCandidate): void {
    const state = stores.get(store);
    if (state === undefined || !Object.isFrozen(store))
        throw new TypeError("typed game-data store is foreign");
    if (state.closed)
        return;
    if (state.restoreFence)
        throw new Error("cannot destroy typed store during restore");
    if (state.transaction !== null)
        closeTypedTransaction(state.transaction);
    state.base = new Float64Array(0);
    state.current = new Float64Array(0);
    state.generations = new Uint32Array(0);
    state.live = new Uint8Array(0);
    state.free = new Uint32Array(0);
    state.stageDomains = new Uint8Array(0);
    state.stageSlots = new Uint32Array(0);
    state.stageKeys = new Uint16Array(0);
    state.stageValues = new Float64Array(0);
    state.stageEntityWords = new Uint32Array(0);
    state.stageEntityPresent = new Uint8Array(0);
    state.stageModifierWords = new Uint32Array(0);
    state.stageModifierOperations = new Uint8Array(0);
    state.stageModifierPriorities = new Int32Array(0);
    state.stageModifierExpiries = new Float64Array(0);
    state.stageModifierExpiryPresent = new Uint8Array(0);
    state.hashTable = new Uint32Array(0);
    state.inventoryOwners = new Uint32Array(0);
    state.inventoryKeys = new Uint16Array(0);
    state.inventoryQuantities = new Int32Array(0);
    state.inventoryLive = new Uint8Array(0);
    state.inventoryHash = new Uint32Array(0);
    state.inventoryFree = new Uint32Array(0);
    state.inventoryNextByOwner = new Int32Array(0);
    state.inventoryOwnerHeads = new Int32Array(0);
    state.modifierOwners = new Uint32Array(0);
    state.modifierTargets = new Uint16Array(0);
    state.modifierIdentityWords = new Uint32Array(0);
    state.modifierOperations = new Uint8Array(0);
    state.modifierValues = new Float64Array(0);
    state.modifierPriorities = new Int32Array(0);
    state.modifierExpiries = new Float64Array(0);
    state.modifierExpiryPresent = new Uint8Array(0);
    state.modifierLive = new Uint8Array(0);
    state.modifierHash = new Uint32Array(0);
    state.modifierFree = new Uint32Array(0);
    state.modifierNextByOwner = new Int32Array(0);
    state.modifierOwnerHeads = new Int32Array(0);
    state.expiryHeap = new Uint32Array(0);
    state.expiryHeapPositions = new Int32Array(0);
    state.expiryHeapCount = 0;
    state.blackboardNumeric = new Float64Array(0);
    state.blackboardEntityWords = new Uint32Array(0);
    state.blackboardEntityPresent = new Uint8Array(0);
    state.blackboardNumericKeys = new Uint16Array(0);
    state.blackboardEntityKeys = new Uint16Array(0);
    state.entityIds = [];
    state.entitySlots.clear();
    state.numericIndices.clear();
    state.itemIndices.clear();
    state.blackboardIndices.clear();
    state.idScratch = new Uint32Array(0);
    state.schema = Object.freeze({ numeric: Object.freeze([]),
        items: Object.freeze([]), blackboard: Object.freeze([]), byteLength: 0 });
    state.byteLength = 0;
    state.ownerCount = 0;
    state.closed = true;
}
