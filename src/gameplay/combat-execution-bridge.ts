import { stageAuthoredEvent, type AuthoredEventEnvelope, type AuthoredEventProgram } from "./authored-event-program.ts";
import { abortGameDataTransaction, beginGameDataTransaction, commitGameDataTransaction,
readGameDataNumericByKey, resolveGameDataNumericKey, setGameDataBaseValueByKey, type TypedStoreCandidate } from "../game-data/game-data-store.ts";
import type { CombatHitEffectResult } from "./combat-hit-effects.ts";
export interface CombatEventRoutes {
    readonly damagedNodeId: string | null;
    readonly defeatedNodeId: string | null;
}
export interface CombatHudValue {
    readonly entityId: string;
    readonly health: number;
    readonly maximumHealth: number;
    readonly healthRatio: number;
    readonly defeated: boolean;
}
export interface CombatExecutionReceipt {
    readonly generation: number;
    readonly tick: number;
    readonly events: readonly AuthoredEventEnvelope[];
    readonly hud: CombatHudValue;
}
const ID = /^[0-9a-f]{32}$/u;
function exact(value: unknown, keys: readonly string[]): value is Record<string, unknown> {
    return typeof value === "object" && value !== null && !Array.isArray(value) && Object.isFrozen(value)
        && Reflect.ownKeys(value).length === keys.length && Reflect.ownKeys(value).every(key => typeof key === "string" && keys.includes(key));
}
/** AX-CBT-002 */
export function executeCombatHitEffects(store: TypedStoreCandidate, owner: number, healthId: string, maximumHealthId: string,
program: AuthoredEventProgram, routes: CombatEventRoutes, result: CombatHitEffectResult, tick: number, sequence: number): CombatExecutionReceipt {
    if (!exact(routes, ["damagedNodeId", "defeatedNodeId"]) || routes.damagedNodeId !== null && !ID.test(routes.damagedNodeId)
        || routes.defeatedNodeId !== null && !ID.test(routes
            .defeatedNodeId) || !exact(result, ["accepted", "diagnostic", "damageEffect", "signals"]) || !result.accepted || result.damageEffect === null
        || result.diagnostic !== null || !Object.isFrozen(result.signals) || !Number.isSafeInteger(tick) || tick < 0
        || !Number.isSafeInteger(sequence) || sequence < 0 || sequence > 0xffffffff - result.signals.length)
        throw new RangeError("combat execution input is invalid");
    const effect = result.damageEffect;
    if (!exact(effect, ["typeId", "queryId", "attackerEntityId", "targetEntityId", "damageType", "priorHealth",
        "appliedDamage", "remainingHealth"]) || effect.typeId !== "combat.apply-damage" || !ID.test(effect.queryId)
        || !ID.test(effect.attackerEntityId) || !ID.test(effect.targetEntityId) || !Number.isFinite(effect.priorHealth)
        || !Number.isFinite(effect.appliedDamage) || !Number.isFinite(effect.remainingHealth))
        throw new TypeError("combat damage effect is invalid");
    const healthKey = resolveGameDataNumericKey(store, healthId), maximumKey = resolveGameDataNumericKey(store, maximumHealthId),
    currentHealth = readGameDataNumericByKey(store, owner, healthKey), maximumHealth = readGameDataNumericByKey(store, owner, maximumKey);
    if (currentHealth !== effect.priorHealth || maximumHealth <= 0 || currentHealth < 0 || currentHealth > maximumHealth)
        throw new Error("combat health authority is stale or invalid");
    const events: AuthoredEventEnvelope[] = [];
    for (let index = 0; index < result.signals.length; index += 1) {
        const signal = result.signals[index];
        if (!exact(signal, ["typeId", "queryId", "targetEntityId"]) || signal.queryId !== effect.queryId
            || signal.targetEntityId !== effect.targetEntityId
            || signal.typeId !== "combat.target-damaged" && signal.typeId !== "combat.target-defeated")
            throw new TypeError("combat objective signal is invalid");
        const nodeId = signal.typeId === "combat.target-damaged" ? routes.damagedNodeId : routes.defeatedNodeId;
        if (nodeId === null)
            throw new Error(`combat event route is missing: ${signal.typeId}`);
        events.push(stageAuthoredEvent(program, nodeId, tick, sequence + index, Object.freeze({
            typeId: signal.typeId, queryId: signal.queryId, targetEntityId: signal.targetEntityId,
        })));
    }
    const transaction = beginGameDataTransaction(store, tick);
    let commit;
    try {
        setGameDataBaseValueByKey(transaction, owner, healthKey, effect.remainingHealth);
        commit = commitGameDataTransaction(transaction);
    }
    catch (error) {
        abortGameDataTransaction(transaction);
        throw error;
    }
    const healthRatio = Math.max(0, Math.min(1, effect.remainingHealth / maximumHealth)), hud = Object.freeze({
        entityId: effect.targetEntityId, health: effect.remainingHealth, maximumHealth,
        healthRatio: Object.is(healthRatio, -0) ? 0 : healthRatio, defeated: effect.remainingHealth === 0,
    });
    return Object.freeze({ generation: commit.generation, tick: commit.tick, events: Object.freeze(events), hud });
}
