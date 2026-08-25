import { composeCombatHitEffects, type CombatHitEffectResult } from "./combat-hit-effects.ts";
import type { SceneComponentRecord } from "../world/component-schema-registry.ts";
import { createProjectileFlight, destroyProjectileFlight, stepProjectileFlight } from "./projectile-flight.ts";
export interface CombatEntityProjection {
    readonly entityId: string;
    readonly components: readonly SceneComponentRecord[];
}
export interface CombatPlayReceipt {
    readonly result: CombatHitEffectResult;
    readonly health: number;
    readonly healthRatio: number;
}
export interface CombatPlayOwner {
    readonly capabilities: readonly string[];
    readonly closed: boolean;
    readonly hit: (attackerEntityId: string, targetEntityId: string | null, distance: number) => CombatPlayReceipt;
}
interface Target {
    health: number;
    readonly maximumHealth: number;
}
interface Weapon {
    readonly damage: number;
    readonly range: number;
}
interface State {
    targets: Map<string, Target>;
    weapons: Map<string, Weapon>;
    capabilities: readonly string[];
    sequence: number;
    closed: boolean;
}
const states = new WeakMap<CombatPlayOwner, State>(), id = /^[0-9a-f]{32}$/u;
function requireState(owner: CombatPlayOwner): State {
    const state = states.get(owner);
    if (state === undefined || state.closed || !Object.isFrozen(owner))
        throw new TypeError("Combat Play owner is closed or foreign");
    return state;
}
/** AX-PLY-009 */
export function createCombatPlayOwner(entities: readonly CombatEntityProjection[]): CombatPlayOwner {
    if (!Object.isFrozen(entities) || entities.length < 2 || entities.length > 4096)
        throw new RangeError("Combat entity collection is invalid");
    const targets = new Map<string, Target>(), weapons = new Map<string, Weapon>();
    for (const entity of entities) {
        if (!Object.isFrozen(entity) || !id.test(entity.entityId) || !Object.isFrozen(entity.components))
            throw new TypeError("Combat entity projection is invalid");
        for (const component of entity.components) {
            const payload = component.payload as Record<string, unknown>;
            if (component.kind === "combat.damageable") {
                const health = Number(payload["health"]), maximumHealth = Number(payload["maximumHealth"]);
                if (!Number.isFinite(health) || !Number.isFinite(maximumHealth) || health < 0 || health > maximumHealth || maximumHealth <= 0)
                    throw new RangeError("Combat health is invalid");
                targets.set(entity.entityId, { health, maximumHealth });
            }
            if (component.kind === "combat.weapon") {
                const damage = Number(payload["damage"]), range = Number(payload["range"]);
                if (!Number.isFinite(damage) || damage <= 0 || !Number.isFinite(range) || range < 0)
                    throw new RangeError("Combat weapon is invalid");
                weapons.set(entity.entityId, Object.freeze({ damage, range }));
            }
        }
    }
    if (targets.size === 0 || weapons.size === 0)
        throw new RangeError("Combat Play dependencies are missing");
    const projectile = createProjectileFlight(new Float64Array(3), new Float64Array([0, 0, 20]), 0, .05, 2);
    stepProjectileFlight(projectile, .05, new Float64Array([0, 0, 1, .1]), 1);
    destroyProjectileFlight(projectile);
    const capabilities = Object
        .freeze(["combat.damage", "combat.projectile", "combat.weapon"]), state: State = { targets, weapons, capabilities, sequence: 0, closed: false };
    let facade: CombatPlayOwner;
    const hit = (attackerEntityId: string, targetEntityId: string | null, distance: number): CombatPlayReceipt => {
        const live = requireState(facade), weapon = live.weapons.get(attackerEntityId);
        if (weapon === undefined)
            throw new RangeError("Combat attacker has no weapon");
        const target = targetEntityId === null ? undefined
            : live.targets.get(targetEntityId), queryId = (++live.sequence).toString(16).padStart(32, "0");
        const result = composeCombatHitEffects(Object.freeze({ id: queryId, attackerEntityId, targetEntityId,
            distance }), Object.freeze({ damage: weapon.damage, damageType: "combat.direct", attackerTeam: null }), target === undefined ? null
            : Object.freeze({ entityId: targetEntityId!, health: target.health, maximumHealth: target.maximumHealth,
                invulnerable: false, team: null }), Object.freeze({ maximumRange: weapon.range, allowFriendlyFire: true, damageMultiplier: 1 }));
        if (result.accepted && target !== undefined)
            target.health = result.damageEffect!.remainingHealth;
        const health = target?.health ?? 0, healthRatio = target === undefined ? 0 : health / target.maximumHealth;
        return Object.freeze({ result, health, healthRatio });
    };
    facade = Object.freeze(Object.defineProperties({}, { capabilities: { enumerable: true, get: () => state.closed ? Object.freeze([])
                : state.capabilities }, closed: { enumerable: true, get: () => state.closed }, hit: { enumerable: true, value: hit } })) as CombatPlayOwner;
    states.set(facade, state);
    return facade;
}
/** AX-PLY-010 */
export function destroyCombatPlayOwner(owner: CombatPlayOwner): void {
    const state = states.get(owner);
    if (state === undefined || !Object.isFrozen(owner))
        throw new TypeError("Combat Play owner is foreign");
    if (state.closed)
        return;
    state.targets.clear();
    state.weapons.clear();
    state.closed = true;
}
