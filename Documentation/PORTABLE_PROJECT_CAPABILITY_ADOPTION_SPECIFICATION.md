# Portable Project Capability Adoption

Status: approved contract. Function: AX-PRJ-190.

## Purpose

An approved Axiom capability is useful to a game only after the game pins the exact approved version and evidence hash in its portable Project Manifest v2. Machine-local adoption files are publication evidence, not game authority. AX-PRJ-190 is the shared UI/agent command for that project change.

## Contract

The command requires a current writable v2 Project authority and an exact frozen `AXPROJECTCAPADOPT1` authorization bound to the Project ID, capability contract and semantic version, canonical lifecycle `AX-REQ-…` request ID, publication hash, artifact hash, evidence hash, and external lock hash. AX-TOOL-CAP-029 creates that handoff only after byte-verifying every published file and production evidence document, and binds the complete sorted external file graph to the selected Project ID. Browser code may not manufacture it.

A new pin increments the Project revision, preserves every authored document, blob generation, resource ID and reference edge, sorts the capability lock, checkpoints before publication, and returns `AXPROJECTCAPRECEIPT1`. An exact retry is a no-change receipt. A conflicting version or evidence hash is rejected; upgrades require a separate explicit review command. Legacy, stale, read-only, concurrent, malformed, or failed-checkpoint operations publish nothing.

The portable manifest stores only `{contractId, version, evidenceHash}`. Publication/artifact/external-lock hashes stay in the adoption receipt and audit history. Build must resolve every pin against approved evidence and must never substitute “latest” or candidate code.

## Performance and failure policy

The operation is bounded by the manifest lock limit and existing Project v2 checkpoint costs. It performs no asset reimport, scene rebuild, or runtime launch. Validation and digest failures occur before publication. Store failures retain the previous Project and capability lock.

## Validation evidence

`tests/project-workspace.test.ts` proves new adoption, canonical portable Save, deterministic receipt hashing, exact idempotency, conflict rejection, and unchanged revision after rejection. Manifest and golden-corpus tests prove canonical lock persistence and explicitly reviewed package-hash migration.
