export interface CombatHitQuery {
    readonly id: string;
    readonly attackerEntityId: string;
    readonly targetEntityId: string | null;
    readonly distance: number;
}
export interface CombatDamageRequest {
    readonly damage: number;
    readonly damageType: string;
    readonly attackerTeam: string | null;
}
export interface CombatDamageableState {
    readonly entityId: string;
    readonly health: number;
    readonly maximumHealth: number;
    readonly invulnerable: boolean;
    readonly team: string | null;
}
export interface CombatDamagePolicy {
    readonly maximumRange: number;
    readonly allowFriendlyFire: boolean;
    readonly damageMultiplier: number;
}
export type CombatHitDiagnostic = "friendly-fire" | "invulnerable" | "miss" | "out-of-range" | "unknown-target" | "zero-effective-damage";
export interface CombatDamageEffect {
    readonly typeId: "combat.apply-damage";
    readonly queryId: string;
    readonly attackerEntityId: string;
    readonly targetEntityId: string;
    readonly damageType: string;
    readonly priorHealth: number;
    readonly appliedDamage: number;
    readonly remainingHealth: number;
}
export interface CombatObjectiveSignal {
    readonly typeId: "combat.target-damaged" | "combat.target-defeated";
    readonly queryId: string;
    readonly targetEntityId: string;
}
export interface CombatHitEffectResult {
    readonly accepted: boolean;
    readonly diagnostic: CombatHitDiagnostic | null;
    readonly damageEffect: CombatDamageEffect | null;
    readonly signals: readonly CombatObjectiveSignal[];
}
const ID = /^[0-9a-f]{32}$/u, NAME = /^[a-z0-9]+(?:[.-][a-z0-9]+)*$/u;
function exactRecord(value: unknown, keys: readonly string[]): value is Record<string, unknown> {
    if (typeof value !== "object" || value === null || Array.isArray(value) || !Object.isFrozen(value))
        return false;
    const own = Reflect.ownKeys(value);
    return own.length === keys.length && own.every(key => typeof key === "string" && keys.includes(key))
        && keys.every(key => {
            const descriptor = Object.getOwnPropertyDescriptor(value, key);
            return descriptor !== undefined && "value" in descriptor && descriptor.enumerable;
        });
}
function validName(value: unknown): value is string {
    return typeof value === "string" && value.length <= 96 && value === value.normalize("NFC") && NAME.test(value);
}
function rejected(diagnostic: CombatHitDiagnostic): CombatHitEffectResult {
    return Object.freeze({ accepted: false, diagnostic, damageEffect: null, signals: Object.freeze([]) });
}
function canonical(value: number): number {
    const rounded = Math.fround(value);
    return Object.is(rounded, -0) ? 0 : rounded;
}
/** AX-CBT-001 */
export function composeCombatHitEffects(query:
CombatHitQuery, request: CombatDamageRequest, target: CombatDamageableState | null, policy: CombatDamagePolicy): CombatHitEffectResult {
    if (!exactRecord(query, ["id", "attackerEntityId", "targetEntityId", "distance"])
        || !exactRecord(request, ["damage", "damageType", "attackerTeam"])
        || !exactRecord(policy, ["maximumRange", "allowFriendlyFire", "damageMultiplier"]))
        throw new TypeError("combat hit input is invalid");
    if (!ID.test(query.id) || !ID.test(query.attackerEntityId)
        || query.targetEntityId !== null && !ID.test(query.targetEntityId) || !Number.isFinite(query.distance)
        || query.distance < 0 || query.distance > 1000000 || !Number.isFinite(request.damage)
        || request.damage <= 0 || request.damage > 1000000 || !validName(request.damageType)
        || request.attackerTeam !== null && !validName(request.attackerTeam) || !Number.isFinite(policy.maximumRange)
        || policy.maximumRange < 0 || policy.maximumRange > 1000000 || typeof policy.allowFriendlyFire !== "boolean"
        || !Number.isFinite(policy.damageMultiplier) || policy.damageMultiplier < 0 || policy.damageMultiplier > 100)
        throw new RangeError("combat hit value is invalid");
    if (query.targetEntityId === null)
        return rejected("miss");
    if (query.distance > policy.maximumRange)
        return rejected("out-of-range");
    if (target === null || !exactRecord(target, ["entityId", "health", "maximumHealth", "invulnerable", "team"])
        || target.entityId !== query.targetEntityId)
        return rejected("unknown-target");
    if (!ID.test(target.entityId) || !Number.isFinite(target.health) || !Number.isFinite(target.maximumHealth)
        || target.health < 0 || target.maximumHealth < 0 || target.maximumHealth > 1000000 || target.health > target.maximumHealth
        || typeof target.invulnerable !== "boolean" || target.team !== null && !validName(target.team))
        throw new RangeError("combat damageable state is invalid");
    if (target.invulnerable)
        return rejected("invulnerable");
    if (!policy.allowFriendlyFire && request.attackerTeam !== null && target.team === request.attackerTeam)
        return rejected("friendly-fire");
    const scaled = request.damage * policy.damageMultiplier;
    if (!Number.isFinite(scaled))
        throw new RangeError("combat effective damage overflowed");
    const appliedDamage = canonical(Math.min(target.health, canonical(scaled)));
    if (appliedDamage <= 0)
        return rejected("zero-effective-damage");
    const remainingHealth = canonical(Math.max(0, target.health - appliedDamage));
    const damageEffect = Object.freeze({ typeId: "combat.apply-damage" as const, queryId: query.id,
        attackerEntityId: query.attackerEntityId, targetEntityId: target.entityId, damageType: request.damageType,
        priorHealth: canonical(target.health), appliedDamage, remainingHealth });
    const signals: CombatObjectiveSignal[] = [Object.freeze({ typeId: "combat.target-damaged", queryId: query.id,
            targetEntityId: target.entityId })];
    if (target.health > 0 && remainingHealth === 0)
        signals.push(Object.freeze({ typeId: "combat.target-defeated", queryId: query.id, targetEntityId: target.entityId }));
    return Object.freeze({ accepted: true, diagnostic: null, damageEffect, signals: Object.freeze(signals) });
}
