import { createGameDataSchema, destroyGameDataSchema, type GameDataSchema } from "../game-data/game-data-schema.ts";
import { abortGameDataTransaction,
allocateGameDataOwner, beginGameDataTransaction, commitGameDataTransaction, createGameDataStore, destroyGameDataStore, encodePersistentGameData,
readGameDataOwnerSnapshot, restorePersistentGameData, setGameDataBaseValue, type TypedStoreCandidate } from "../game-data/game-data-store.ts";
import { commitWorkspaceGameData, copyWorkspaceGameData, generateWorkspaceProjectId, type ProjectWorkspace } from "../project/project-workspace.ts";
import { executeTriggerCascade, type TriggerCascadeReceipt, type TriggerRuntime } from "../gameplay/trigger-runtime.ts";
import type { DataEffectAuthority, EffectDataValue } from "../gameplay/data-effect-lane-adapter.ts";
export type GameDataCoordinatorMode = "edit" | "play" | "paused";
export type GameDataCoordinatorStat = "health" | "mana" | "ammo" | "armor";
export interface GameDataCoordinatorSnapshot {
    readonly mode: GameDataCoordinatorMode;
    readonly health: number;
    readonly mana: number;
    readonly ammo: number;
    readonly armor: number;
    readonly generation: number;
}
export interface GameDataCoordinator {
    readonly mode: GameDataCoordinatorMode;
    readonly closed: boolean;
}
interface Authority {
    readonly store: TypedStoreCandidate;
    readonly owner: number;
}
interface State {
    schema: GameDataSchema | null;
    authoring: Authority | null;
    play: Authority | null;
    workspace: ProjectWorkspace | null;
    entryId: string | null;
    mode: GameDataCoordinatorMode;
    closed: boolean;
}
const PLAYER_ID = "ffffffffffffffffffffffffffffffff";
const IDS = Object.freeze({ health: "00000000000000000000000000000001", mana: "00000000000000000000000000000002",
    ammo: "00000000000000000000000000000003", armor: "00000000000000000000000000000004" });
const coordinators = new WeakMap<GameDataCoordinator, State>();
function requireCoordinator(owner: GameDataCoordinator): State {
    const state = coordinators.get(owner);
    if (state === undefined || state.closed || state.schema === null || state.authoring === null || state.workspace === null
        || !Object.isFrozen(owner))
        throw new TypeError("game-data coordinator is closed or foreign");
    return state;
}
function createDefaultSchema(): GameDataSchema {
    const numeric = Object.freeze([
        Object.freeze({ id: IDS.health, kind: "u32" as const, scope: "campaign" as const, minimum: 0, maximum: 100,
            defaultValue: 100, rounding: "nearest-even" as const }),
        Object.freeze({ id: IDS.mana, kind: "u32" as const, scope: "campaign" as const, minimum: 0, maximum: 100,
            defaultValue: 100, rounding: "nearest-even" as const }),
        Object.freeze({ id: IDS.ammo, kind: "u32" as const, scope: "campaign" as const, minimum: 0, maximum: 9999,
            defaultValue: 0, rounding: "nearest-even" as const }),
        Object.freeze({ id: IDS.armor, kind: "u32" as const, scope: "campaign" as const, minimum: 0, maximum: 100,
            defaultValue: 0, rounding: "nearest-even" as const }),
    ]);
    return createGameDataSchema(numeric, Object.freeze([]), Object.freeze([]));
}
function createAuthority(schema: GameDataSchema, bytes: Uint8Array | null): Authority {
    const store = createGameDataStore(schema, 1, 16, 16, 64, 64);
    try {
        const owner = allocateGameDataOwner(store, PLAYER_ID);
        if (bytes !== null)
            restorePersistentGameData(store, bytes, id => id === PLAYER_ID ? owner : null, null);
        return Object.freeze({ store, owner });
    }
    catch (error) {
        destroyGameDataStore(store);
        throw error;
    }
}
function destroyAuthority(authority: Authority | null): void {
    if (authority !== null)
        destroyGameDataStore(authority.store);
}
function activeAuthority(state: State): Authority { return state.mode === "edit" ? state.authoring! : state.play!; }
/** AX-APP-074 */
export async function createGameDataCoordinator(workspace: ProjectWorkspace): Promise<GameDataCoordinator> {
    const schema = createDefaultSchema();
    let authority: Authority | null = null;
    try {
        const saved = copyWorkspaceGameData(workspace);
        authority = createAuthority(schema, saved?.bytes ?? null);
        const state: State = { schema, authoring: authority, play: null, workspace, entryId: saved?.entryId ?? null,
            mode: "edit", closed: false };
        const facade = Object.freeze(Object.defineProperties({}, { mode: { enumerable: true, get: () => state.mode },
            closed: { enumerable: true, get: () => state.closed } })) as GameDataCoordinator;
        coordinators.set(facade, state);
        return facade;
    }
    catch (error) {
        destroyAuthority(authority);
        destroyGameDataSchema(schema);
        throw error;
    }
}
/** AX-APP-075 */
export async function replaceGameDataCoordinatorProject(owner: GameDataCoordinator, workspace: ProjectWorkspace): Promise<void> {
    const state = requireCoordinator(owner), saved = copyWorkspaceGameData(workspace), candidate = createAuthority(state.schema!, saved?.bytes ?? null);
    const previousAuthoring = state.authoring, previousPlay = state.play;
    state.authoring = candidate;
    state.play = null;
    state.workspace = workspace;
    state.entryId = saved?.entryId ?? null;
    state.mode = "edit";
    destroyAuthority(previousPlay);
    destroyAuthority(previousAuthoring);
}
/** AX-APP-076 */
export function setGameDataCoordinatorMode(owner: GameDataCoordinator, mode: GameDataCoordinatorMode): GameDataCoordinatorMode {
    const state = requireCoordinator(owner);
    if (mode !== "edit" && mode !== "play" && mode !== "paused")
        throw new TypeError("game-data coordinator mode is invalid");
    if (mode === "edit") {
        destroyAuthority(state.play);
        state.play = null;
        state.mode = "edit";
        return mode;
    }
    if (state.mode === "edit")
        state.play = createAuthority(state.schema!, encodePersistentGameData(state.authoring!.store, Object.freeze([PLAYER_ID])));
    state.mode = mode;
    return mode;
}
/** AX-APP-077 */
export function writeGameDataCoordinatorStat(owner: GameDataCoordinator, stat: GameDataCoordinatorStat, value: number): number {
    const state = requireCoordinator(owner), id = IDS[stat];
    if (id === undefined || !Number.isFinite(value))
        throw new TypeError("game-data coordinator stat input is invalid");
    const authority = activeAuthority(state), transaction = beginGameDataTransaction(authority.store, authority.store.generation);
    try {
        setGameDataBaseValue(transaction, authority.owner, id, value);
        commitGameDataTransaction(transaction);
    }
    catch (error) {
        if (!transaction.closed)
            abortGameDataTransaction(transaction);
        throw error;
    }
    return readGameDataOwnerSnapshot(authority.store, authority.owner).numericCurrent[id]!;
}
/** AX-APP-078 */
export function readGameDataCoordinatorSnapshot(owner: GameDataCoordinator): GameDataCoordinatorSnapshot {
    const state = requireCoordinator(owner), authority = activeAuthority(state), snapshot = readGameDataOwnerSnapshot(authority.store, authority.owner);
    return Object.freeze({ mode: state.mode, health: snapshot.numericCurrent[IDS.health]!, mana: snapshot.numericCurrent[IDS.mana]!,
        ammo: snapshot.numericCurrent[IDS.ammo]!, armor: snapshot.numericCurrent[IDS.armor]!, generation: authority.store.generation });
}
/** AX-APP-250 */
export function createGameDataEffectAuthority(owner: GameDataCoordinator): DataEffectAuthority {
    requireCoordinator(owner);
    const statById = new Map<string, GameDataCoordinatorStat>(Object.entries(IDS)
        .map(([stat, definitionId]) => [definitionId, stat as GameDataCoordinatorStat]));
    return Object.freeze({ read: (ownerId: string, definitionId: string): EffectDataValue => {
            if (ownerId !== PLAYER_ID || !statById.has(definitionId))
                throw new RangeError("Data effect target is unavailable");
            return readGameDataCoordinatorSnapshot(owner)[statById.get(definitionId)!];
        }, write: (ownerId: string, definitionId: string, value: EffectDataValue): void => {
            if (ownerId !== PLAYER_ID || !statById.has(definitionId) || typeof value !== "number")
                throw new RangeError("Data effect value is incompatible with the coordinator schema");
            writeGameDataCoordinatorStat(owner, statById.get(definitionId)!, value);
        } });
}
/** AX-APP-079 */
export async function persistGameDataCoordinator(owner: GameDataCoordinator, nowMs: number): Promise<unknown> {
    const state = requireCoordinator(owner);
    if (state.mode !== "edit" || !Number.isSafeInteger(nowMs) || nowMs < 0 || nowMs > 281474976710655)
        throw new RangeError("game-data coordinator persistence input is invalid");
    const workspace = state.workspace!, entryId = state.entryId ?? generateWorkspaceProjectId(workspace, nowMs),
    commandId = generateWorkspaceProjectId(workspace, nowMs), bytes = encodePersistentGameData(state.authoring!.store, Object.freeze([PLAYER_ID]));
    const receipt = await commitWorkspaceGameData(workspace, bytes, entryId, commandId);
    state.entryId = entryId;
    return receipt;
}
/** AX-APP-080 */
export function destroyGameDataCoordinator(owner: GameDataCoordinator): void {
    const state = coordinators.get(owner);
    if (state === undefined || !Object.isFrozen(owner))
        throw new TypeError("game-data coordinator is foreign");
    if (!state.closed) {
        destroyAuthority(state.play);
        destroyAuthority(state.authoring);
        destroyGameDataSchema(state.schema!);
        state.play = null;
        state.authoring = null;
        state.schema = null;
        state.workspace = null;
        state.closed = true;
        state.mode = "edit";
    }
}
/** AX-APP-087 */
export function executeGameDataCoordinatorTriggers(owner:
GameDataCoordinator, runtime: TriggerRuntime, changedStats: readonly GameDataCoordinatorStat[], tick: number): TriggerCascadeReceipt {
    const state = requireCoordinator(owner);
    if (!Array.isArray(changedStats) || !Object.isFrozen(changedStats) || changedStats.length > 4
        || Reflect.ownKeys(changedStats).length !== changedStats.length + 1)
        throw new TypeError("game-data trigger change list is invalid");
    const keys: number[] = [];
    for (let index = 0; index < changedStats.length; index += 1) {
        const stat = changedStats[index] as GameDataCoordinatorStat | undefined;
        if (stat === undefined || IDS[stat] === undefined)
            throw new TypeError("game-data trigger stat is invalid");
        const key = stat === "health" ? 0 : stat === "mana" ? 1 : stat === "ammo" ? 2 : 3;
        if (!keys.includes(key))
            keys.push(key);
    }
    keys.sort((left, right) => left - right);
    return executeTriggerCascade(runtime, activeAuthority(state).store, activeAuthority(state).owner, Object.freeze(keys), tick);
}
