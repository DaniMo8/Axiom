# Project package v2 specification

Status: APPROVED CANDIDATE FORMAT

AX-PRJ-145 finalizes a verified real-v1 migration plan only when a current, clean AXREFCLOSURE1 snapshot covers every migrated document and build settings identify an existing Game document when one exists. It derives typed Manifest-v2 roots, exact sorted blob authority, migration provenance, and the closure revision/digest fence. It never invents a document or discards the retained migration plan.

The independently reopenable package contains the strict Manifest v2, complete loss-accounted migration plan (including every authored payload, extension, and blob descriptor), and the full typed reference closure. AX-PRJ-146 emits canonical bounded bytes. AX-PRJ-147 owns input bytes, validates every authority, recomputes migration payload/result hashes and closure evidence, checks roots/project/revision/provenance agreement, rejects alternate encodings, and round-trips the manifest independently.

This candidate format is not yet the default writer. Dual-read and normalized runtime-trace parity over the golden corpus must pass before single-write v2 adoption.

AX-PRJ-154 integrates the candidate path with the production ProjectWorkspace. It snapshots the live v1 project object and blob-store generation, creates and finalizes the migration package using caller-supplied reviewed closure/build settings, encodes through the exact live blob owner, and rechecks both project identity and blob generation after all asynchronous hashing. It returns `.axiom2` bytes without changing the authoritative `.axiom` Save path.

The production AX-PRJ-028 Open boundary recognizes v2 outer-bundle magic, validates the complete package and blob owner, reconstructs the exact source-ordered v1 authority through AX-PRJ-162, verifies the original source hash, then uses the same candidate session and atomic owner replacement path as v1. Any package, reconstruction, storage-session, close-race, or blob failure preserves the prior workspace.
