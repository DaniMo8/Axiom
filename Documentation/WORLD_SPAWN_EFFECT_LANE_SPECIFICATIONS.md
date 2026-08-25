# World spawn effect lane specifications

Status: APPROVED — atomic batch commit and protected rollback verified  
Version: 1.0.0  
Updated: 2026-08-13

## AX-EVT-023 — `prepareWorldSpawnEffectLane`

Input is a live World session and `[1,4096]` frozen `spawn.add` commands whose payloads
are frozen `NewWorldSceneEntity` descriptors. Prepare retains the session revision
without mutation. Commit requires that exact revision and publishes the whole batch
through AX-WLD-035 as one undo record. Rollback previews/deletes committed entities in
reverse through AX-WLD-017/018; newly introduced external references safely block
deletion rather than corrupting authority. Candidate is single-commit and idempotently
closed by rollback. World validation remains authoritative at commit.
