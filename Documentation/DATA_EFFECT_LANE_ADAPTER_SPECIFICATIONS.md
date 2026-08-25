# Data effect lane adapter specifications

Status: APPROVED — prepare/commit/rollback hook verified  
Version: 1.0.0  
Updated: 2026-08-13

## AX-EVT-022 — `prepareDataEffectLane`

Input is a frozen authority with synchronous typed `read/write` hooks and `[1,4096]`
frozen `data.set` commands. Payload is exact stable owner/definition identity plus
finite number, boolean or string value. Prepare reads and retains every prior value
without mutation. Commit writes in command order. Rollback restores committed values
in reverse, resets progress and closes the candidate idempotently. Validation/read
failure publishes no writes. This generic hook can wrap the typed Data coordinator;
it owns neither schema nor store.

## AX-APP-250 — `createGameDataEffectAuthority`

Input is a live production Game Data coordinator. Output is a frozen AX-EVT-022
authority mapping the stable player owner plus the four registered Health/Mana/Ammo/
Armor definition IDs to existing snapshot and transactional stat-write functions.
Unknown owner/definition and non-numeric values reject. The adapter borrows the
coordinator and follows its active Edit/Play authority isolation.
