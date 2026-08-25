# Asset validation evidence capability

Status: CANONICAL  
Version: 1.0.0

Validation evidence is owned by a revision-fenced Asset authority, never by the UI or runtime projection. One authority contains at most 16,384 records and every successful commit must leave the complete canonical artifact at or below 16 MiB; a failed capacity, byte-budget, revision, or hostile-input check publishes nothing.

Snapshots, records, diagnostics, and arrays are frozen plain data with dense data properties. The boundary copies captured index values into new plain arrays before using array operations. Array subclasses, extra or symbolic properties, accessors, holes, control characters, lone UTF-16 surrogates, duplicate record keys, and duplicate diagnostic codes are rejected before publication. Public lookup parameters must be primitive strings and are never coerced. Decode snapshots caller bytes once before parsing and canonical comparison.

Evidence identity is `(Asset ID, source hash, artifact key, validator ID, validator semantic version)`, so evidence for a previous derived artifact is retained rather than overwritten. Validator versions contain one to three canonical numeric components, forbid leading-zero aliases, and bound every component to nine digits for exact safe-integer comparison.

The current lookup key is `(Asset ID, source hash, artifact key)`. It resolves the numerically greatest semantic validator version; equal versions use the ASCII-smallest validator ID as the deterministic tie-break. The authority maintains this current view as an index so Asset-grid lookup does not scan or sort the catalog. Returned records remain deeply owned. A changed source hash or artifact key therefore has no current evidence.

Persisted ordering uses explicit ASCII/code-unit comparison and never host locale. Exact 16 MiB canonical evidence is accepted and any larger artifact is rejected. Complete replacement validates and owns the full candidate before changing either index. Teardown clears record and current-view indexes and is idempotent.
