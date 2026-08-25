import { abortGameDataTransaction, allocateGameDataOwner, beginGameDataTransaction,
commitGameDataTransaction, createGameDataStore, destroyGameDataStore, encodePersistentGameData, mutateGameDataInventory, readGameDataNumericByKey,
readGameDataOwnerSnapshot, releaseGameDataOwner, removeGameDataModifier, resolveGameDataNumericKey, restorePersistentGameData, setGameDataBaseValue,
setGameDataBaseValueByKey, upsertGameDataModifier, writeGameDataBlackboard, type TypedStoreCandidate, } from "../src/game-data/game-data-store.ts";
export const candidateAbortTypedGameDataTransaction = abortGameDataTransaction;
export const candidateAllocateTypedGameDataOwner = allocateGameDataOwner;
export const candidateBeginTypedGameDataTransaction = beginGameDataTransaction;
export const candidateCommitTypedGameDataTransaction = commitGameDataTransaction;
export const candidateCreateTypedGameDataStore = createGameDataStore;
export const candidateDestroyTypedGameDataStore = destroyGameDataStore;
export const candidateEncodePersistentTypedGameData = encodePersistentGameData;
export const candidateMutateTypedGameDataInventory = mutateGameDataInventory;
export const candidateReadTypedGameDataNumericByKey = readGameDataNumericByKey;
export const candidateReadTypedGameDataOwnerSnapshot = readGameDataOwnerSnapshot;
export const candidateReleaseTypedGameDataOwner = releaseGameDataOwner;
export const candidateRemoveTypedGameDataModifier = removeGameDataModifier;
export const candidateResolveTypedGameDataNumericKey = resolveGameDataNumericKey;
export const candidateRestorePersistentTypedGameData = restorePersistentGameData;
export const candidateSetTypedGameDataBaseValue = setGameDataBaseValue;
export const candidateSetTypedGameDataBaseValueByKey = setGameDataBaseValueByKey;
export const candidateUpsertTypedGameDataModifier = upsertGameDataModifier;
export const candidateWriteTypedGameDataBlackboard = writeGameDataBlackboard;
export function candidateReadTypedGameDataNumeric(store: TypedStoreCandidate, owner: number, id: string): number {
    return readGameDataNumericByKey(store, owner, resolveGameDataNumericKey(store, id));
}
export function candidateReadTypedGameDataInventory(store: TypedStoreCandidate, owner: number, id: string): number {
    return readGameDataOwnerSnapshot(store, owner).inventory[id] ?? 0;
}
export function candidateReadTypedGameDataBlackboard(store: TypedStoreCandidate, owner: number, id: string): boolean | number | string | null {
    const snapshot = readGameDataOwnerSnapshot(store, owner);
    if (!(id in snapshot.blackboard))
        throw new Error("typed blackboard definition is unknown");
    return snapshot.blackboard[id]!;
}
export function candidateEncodeDurableGameDataId(id: string, output: Uint32Array, offset: number): void {
    if (!/^[0-9a-f]{32}$/u.test(id) || !(output instanceof Uint32Array) || !Number.isSafeInteger(offset)
        || offset < 0 || offset + 4 > output.length)
        throw new TypeError("durable ID codec input is invalid");
    for (let index = 0; index < 4; index += 1)
        output[offset + index] = Number.parseInt(id.slice(index * 8, index * 8 + 8), 16);
}
export function candidateDecodeDurableGameDataId(input: Uint32Array, offset: number): string {
    if (!(input instanceof Uint32Array) || !Number.isSafeInteger(offset) || offset < 0 || offset + 4 > input.length)
        throw new TypeError("durable ID codec input is invalid");
    let result = "";
    for (let index = 0; index < 4; index += 1)
        result += input[offset + index]!.toString(16).padStart(8, "0");
    return result;
}
