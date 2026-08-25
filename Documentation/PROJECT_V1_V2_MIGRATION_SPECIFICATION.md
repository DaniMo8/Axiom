# Project v1 to v2 migration specification

Status: APPROVED PLANNING BOUNDARY

AX-PRJ-142 maps the real `ProjectEnvelopeV1` sections into a deeply owned, hash-bound migration plan. `gameplay` becomes typed Game documents, `assets` becomes Asset documents, `scenes` becomes Scene documents, and `data` becomes Data-schema documents. Legacy `worlds` entries map to Scene only when their declared kind is `world` or `scene`; an unknown kind is an explicit ambiguity and blocks migration.

Every source entry retains its stable ID, name, kind, payload, source section, original contiguous section index, and canonical payload hash. Every extension and blob descriptor is retained. Blob descriptors are canonically sorted, duplicate digests reject, and the receipt records exact document, extension, blob, and byte counts. Source and result SHA-256 hashes bind the exact canonical v1 envelope and migration-plan body. AX-PRJ-143 independently recomputes the complete plan and receipt from the source. Source-independent integrity checks reject duplicate, missing, negative, fractional, or gapped section indexes.

Planning does not pretend migration is ready to publish. Every plan declares `reference-closure-required`; projects without a Game document additionally declare `build-entry-required`. The next stage must derive and review typed references, bind the resulting closure to Manifest v2, and select build entry settings before dual-read or v2 write adoption.
