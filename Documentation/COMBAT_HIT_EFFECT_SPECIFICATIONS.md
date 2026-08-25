# Combat hit-effect specifications

Status: APPROVED — implementation and contract tests verified  
Version: 1.0.0  
Updated: 2026-08-13

## Purpose

Raycasts, projectiles, melee tests and strategy attacks all produce resolved hit
queries. This pure composer converts one query plus damageable state into generic
data/event effects. It does not perform collision, mutate health, choose objectives
or branch on a game genre.

## AX-CBT-001 — `composeCombatHitEffects`

Inputs are exact deeply frozen records:

- query `{id,attackerEntityId,targetEntityId,distance}` with lowercase 32-hex IDs,
  nullable target and finite distance `[0,1,000,000]` metres;
- request `{damage,damageType,attackerTeam}` with damage `(0,1,000,000]`, canonical
  dotted damage type, and nullable canonical team name;
- nullable target `{entityId,health,maximumHealth,invulnerable,team}` where health
  and maximum are finite `[0,1,000,000]`, health does not exceed maximum, and team
  is nullable;
- policy `{maximumRange,allowFriendlyFire,damageMultiplier}` with range
  `[0,1,000,000]` and multiplier `[0,100]`.

Output is a deeply frozen exact result `{accepted,diagnostic,damageEffect,signals}`.
Diagnostics are `miss`, `out-of-range`, `unknown-target`, `invulnerable`,
`friendly-fire`, or `zero-effective-damage`. Contained rejection has no effect or
signals. Success owns a data effect containing prior health, applied damage and
remaining health. It emits `combat.target-damaged`, plus
`combat.target-defeated` exactly when health crosses from positive to zero.

Applied damage is `min(health, fround(damage * multiplier))`; non-finite overflow
rejects. Negative zero is removed. Missing/mismatched target state is a contained
unknown-target result. Malformed shape, ownership, identities, names and numeric
ranges throw before output.

Mutation: none. Complexity `O(1)`. Allocation is bounded to one effect and at most
two signals. Compatibility: ES2022 only. Consumers deliberately commit the effect
to game-data authority and route signals into authored events/objectives.

Tests cover damage, defeat crossing, overkill, miss/range/unknown/invulnerability/
friendly-fire/zero rejection, malformed ownership, numeric boundaries,
determinism, frozen independent output and input non-mutation.

## Verification evidence

`tests/combat-hit-effects.test.ts` verifies damage, overkill clamping, exact defeat
crossing, all contained diagnostics, malformed ownership/identity/numeric rejection,
determinism, frozen independent output and input non-mutation.
