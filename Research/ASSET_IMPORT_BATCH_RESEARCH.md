# Failure-atomic Asset import batch research

Status: adopted by AX-ADB-090–095  
Date: 2026-08-24

## Problem

Package records are already dependency-first, but the original `AssetImportManager` reserved and published one asset at a time. Repeating that command exposes partial catalogs and cannot restore the exact prior generation after a later validation or capacity failure.

## Compared designs

- **Sequential single imports plus compensating deletes:** rejected. Deletes advance generation, may be blocked by dependencies, and cannot restore exact prior catalog/source ownership.
- **Clone and replace the whole manager:** safe but makes every caller coordinate a new owner, copies all prior sources, and invalidates references even on success.
- **Prepared batch plus one catalog publication:** adopted. All source bytes, hashes, validators, artifact dependencies, limits, and topology are resolved while the manager is exclusively reserved. The catalog constructs the complete candidate and swaps its private metadata only after every fallible check. Commit then performs no callback or await.

This follows database transaction practice: validation and resource acquisition happen before the commit point; rollback before that point releases staged owners in reverse order. It also matches package-manager expectations that dependencies precede consumers and a failed install does not expose a partial graph.

## Contract and budget

The boundary accepts 1–256 frozen, new, uniquely identified assets in dependency-first order. It independently owns source bytes and never supports replacement; package collision policy must resolve IDs before staging. Preparation is O(existing records + batch records + edges + source bytes), with bounded SHA-256 and validation work. Commit is O(batch records + complete graph edges), callback-free, synchronous, and advances the catalog generation exactly once.

Representative budget: prepare and commit 128 one-byte assets forming a dependency chain in no more than 1,500 ms on the Node reference environment. The benchmark also compares the same corpus with sequential imports; the batch is not required to beat hashing time, but must use one publication generation rather than 128 externally visible generations. A future larger package corpus must revisit the 256-entry ceiling instead of silently changing it.

## Failure policy

Malformed, duplicate, replacement, missing/out-of-order dependency, validator, hash, byte-budget, source-count, entry-count, edge-count, stale-generation, close, and topology failures publish nothing. Every acquired candidate lease is released in reverse order. Abort is idempotent. Prepared owners are single-use and foreign owners reject.
