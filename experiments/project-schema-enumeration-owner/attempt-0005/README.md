# Attempt 0005

Self-contained isolated research replacement. Each descriptor-safe domain issuer
copies and parses each exact canonical document once, validates it once, and
retains only bounded strict records. Bytes are capped before `JSON.parse`; depth,
per-document records, checked aggregate bytes/strings/records are capped before
owner retention. `JSON.parse` still creates a bounded temporary graph; this is
not streaming parsing.

Project ID, registry, fences, strict projection, generations, payload digests,
and per-document enumeration digests bind the Project digest. O(1) lookup and
readiness counts remain private-owner backed. Actual target owner-domain
disagreement is unreachable for accepted resources because kind placement is
validated first; corrupt placement is rejected at document issuance.

Public fixtures, adopted/platform authority, BlobSet/provenance, workers,
cancellation, transactions, approval, production use, and lifecycle eligibility
remain unsolved. No scale claim is made.
