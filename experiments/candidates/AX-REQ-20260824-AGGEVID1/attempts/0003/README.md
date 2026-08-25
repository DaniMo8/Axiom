# AGGEVID1 attempt 0003

Append-only research correction. Issuance performs a descriptor/count/byte-length
preflight with checked aggregate arithmetic before any copy or hash, then copies
and hashes exact P-final, P-template, output and evidence bytes. The successful
nominal owner retains hashes, IDs and inventory metadata only; its retained
source/evidence-byte ledger is exactly zero.

Canonical evidence and aggregate bytes are the governed existing two-space JSON
plus one trailing newline with explicit property construction order. Portable
paths are NFC, relative and code-unit sorted, excluding URI/drive colons,
controls, bidi, invalid Unicode, unsafe segments and Windows reserved/trailing
components. Identical shared cross-release path+hash rows are retained while a
conflict blocks; row and unique counts remain distinct. The aggregate budget is
at most 4096 output rows.

The benchmark plan is 30 fresh Node processes at 256 releases and 4096 rows
against the unchanged provisional 25 ms budget. A miss remains a miss; no
baseline is recalibrated. Node SHA-256 is local experiment mechanics, not Axiom
platform-hash authority. Proxy detection remains a platform gap. No lifecycle,
approval, publication, adoption, production or prior-artifact change follows.
