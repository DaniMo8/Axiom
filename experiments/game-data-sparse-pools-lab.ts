export interface SparsePoolResult {
    readonly inventoryEntries: number;
    readonly modifierEntries: number;
    readonly blackboardCells: number;
    readonly typedBytes: number;
    readonly modeledMapBytes: number;
    readonly byteReduction: number;
    readonly checksum: number;
    readonly writeMilliseconds: number;
    readonly readMilliseconds: number;
    readonly adopted: boolean;
}
function powerOfTwo(value: number): number {
    let result = 1;
    while (result < value)
        result *= 2;
    return result;
}
function bucket(owner: number, key: number, mask: number): number {
    return (Math.imul(owner + 1, -1640531527) ^ Math.imul(key + 1, 0x45d9f3b)) & mask;
}
/** M24 sparse-pool experiment; never imported by production. */
export function measureGameDataSparsePools(owners
= 10000, inventoryEntries = 20000, modifierEntries = 80000, blackboardDefinitions = 16, operations = 100000): SparsePoolResult {
    if (!Number.isSafeInteger(owners) || owners < 1 || owners > 100000 || !Number.isSafeInteger(inventoryEntries)
        || inventoryEntries < 0 || inventoryEntries > 1000000 || !Number.isSafeInteger(modifierEntries)
        || modifierEntries < 0 || modifierEntries > 1000000 || !Number.isSafeInteger(blackboardDefinitions)
        || blackboardDefinitions < 0 || blackboardDefinitions > 65535 || !Number.isSafeInteger(operations)
        || operations < 1 || operations > 1000000)
        throw new RangeError("sparse-pool experiment limits are invalid");
    const blackboardCells = owners * blackboardDefinitions;
    if (!Number.isSafeInteger(blackboardCells) || blackboardCells > 16777216
        || Math.ceil(inventoryEntries / owners) > 65535)
        throw new RangeError("sparse-pool product ceiling is exceeded");
    const inventoryHash
    = new Uint32Array(powerOfTwo(Math.max(2, inventoryEntries * 2))), inventoryOwners = new Uint32Array(inventoryEntries), inventoryKeys
    = new Uint16Array(inventoryEntries), inventoryQuantities = new Int32Array(inventoryEntries), inventoryMask = inventoryHash.length - 1;
    const modifierHash = new Uint32Array(powerOfTwo(Math.max(2, modifierEntries * 2))), modifierOwners = new Uint32Array(modifierEntries),
    modifierTargets = new Uint16Array(modifierEntries), modifierIds = new Uint32Array(modifierEntries), modifierSources
    = new Uint32Array(modifierEntries), modifierOperations = new Uint8Array(modifierEntries), modifierValues = new Float64Array(modifierEntries),
    modifierPriorities = new Int32Array(modifierEntries), modifierExpiries = new Float64Array(modifierEntries), modifierMask
    = modifierHash.length - 1, entityBlackboardDefinitions = Math.floor(blackboardDefinitions / 4), numericBlackboardDefinitions = blackboardDefinitions
        - entityBlackboardDefinitions, blackboards
        = new Float64Array(owners * numericBlackboardDefinitions), entityBlackboards = new Uint32Array(owners * entityBlackboardDefinitions * 4);
    const started = performance.now();
    for (let index = 0; index < inventoryEntries; index += 1) {
        const owner = index % owners, key = Math.floor(index / owners), quantity = index % 99 + 1;
        let hash = bucket(owner, key, inventoryMask);
        while (inventoryHash[hash] !== 0)
            hash = hash + 1 & inventoryMask;
        inventoryOwners[index] = owner;
        inventoryKeys[index] = key;
        inventoryQuantities[index] = quantity;
        inventoryHash[hash] = index + 1;
    }
    for (let index = 0; index < modifierEntries; index += 1) {
        const owner = index % owners, id = Math.floor(index / owners), target = id % Math.max(1, blackboardDefinitions);
        let hash = bucket(owner, id, modifierMask);
        while (modifierHash[hash] !== 0)
            hash = hash + 1 & modifierMask;
        modifierOwners[index] = owner;
        modifierTargets[index] = target;
        modifierIds[index] = id;
        modifierSources[index] = id ^ 0x5a5a;
        modifierOperations[index] = index % 3;
        modifierValues[index] = index % 2 === 0 ? .25 : 1.01;
        modifierPriorities[index] = index % 7 - 3;
        modifierExpiries[index] = index % 11 === 0 ? 1000 : -1;
        modifierHash[hash] = index + 1;
    }
    for (let operation = 0; operation < operations; operation += 1) {
        const owner = Math.imul(operation + 1, 2654435761) >>> 0, slot = owner % owners;
        if (blackboardDefinitions > 0) {
            const key = operation % blackboardDefinitions;
            if (key < numericBlackboardDefinitions)
                blackboards[slot * numericBlackboardDefinitions + key] = operation;
            else {
                const offset = (slot * entityBlackboardDefinitions + key - numericBlackboardDefinitions) * 4;
                entityBlackboards[offset] = operation;
                entityBlackboards[offset + 1] = operation ^ 0x55555555;
                entityBlackboards[offset + 2] = operation ^ 0xaaaaaaaa;
                entityBlackboards[offset + 3] = ~operation;
            }
        }
    }
    const writeMilliseconds = performance.now() - started;
    let checksum = 0;
    const readStarted = performance.now();
    for (let operation = 0; operation < operations; operation += 1) {
        if (inventoryEntries > 0) {
            const index = operation % inventoryEntries, owner = inventoryOwners[index]!, key = inventoryKeys[index]!;
            let hash = bucket(owner, key, inventoryMask);
            for (;;) {
                const encoded = inventoryHash[hash]!;
                if (encoded === 0)
                    break;
                const found = encoded - 1;
                if (inventoryOwners[found] === owner && inventoryKeys[found] === key) {
                    checksum += inventoryQuantities[found]!;
                    break;
                }
                hash = hash + 1 & inventoryMask;
            }
        }
        if (modifierEntries > 0) {
            const index = operation % modifierEntries, owner = modifierOwners[index]!, id = modifierIds[index]!;
            let hash = bucket(owner, id, modifierMask);
            for (;;) {
                const encoded = modifierHash[hash]!;
                if (encoded === 0)
                    break;
                const found = encoded - 1;
                if (modifierOwners[found] === owner && modifierIds[found] === id) {
                    checksum += modifierValues[found]!;
                    break;
                }
                hash = hash + 1 & modifierMask;
            }
        }
        if (blackboardDefinitions > 0) {
            const key = operation % blackboardDefinitions, owner = operation % owners;
            checksum += key < numericBlackboardDefinitions ? blackboards[owner * numericBlackboardDefinitions + key]!
                : entityBlackboards[(owner * entityBlackboardDefinitions + key - numericBlackboardDefinitions) * 4]!;
        }
    }
    const readMilliseconds = performance.now() - readStarted, typedBytes = inventoryHash.byteLength + inventoryOwners.byteLength
        + inventoryKeys.byteLength + inventoryQuantities.byteLength + modifierHash.byteLength + modifierOwners.byteLength
        + modifierTargets.byteLength + modifierIds.byteLength + modifierSources.byteLength + modifierOperations.byteLength
        + modifierValues.byteLength + modifierPriorities.byteLength + modifierExpiries.byteLength + blackboards.byteLength
        + entityBlackboards.byteLength, modeledMapBytes = inventoryEntries * 96
        + modifierEntries * 144 + owners * blackboardDefinitions * 48, byteReduction = modeledMapBytes === 0 ? 0 : 1 - typedBytes / modeledMapBytes;
    return Object.freeze({ inventoryEntries, modifierEntries, blackboardCells, typedBytes, modeledMapBytes,
        byteReduction, checksum, writeMilliseconds, readMilliseconds,
        adopted: byteReduction >= .6 && writeMilliseconds <= 100 && readMilliseconds <= 100 });
}
