# PUBINV01 attempt 0008 — payload and storage boundaries

This append-only experiment layers an `acquisition-after-preflight` observation
point over gate-clean attempt 0007. The point fires after candidate-only checked
release, row, file, and aggregate-byte accounting, but before attempt 0007 can
copy or hash bytes. It permits an exact 1 GiB ceiling test with sixteen views of
one 64 MiB `ArrayBuffer` while proving the over-limit case rejects pre-copy.

This is research evidence only. It does not provide authentic approved adapters,
approval, adoption, or a performance claim. A successful full private 1 GiB copy
and hash remains a separate resource-qualified benchmark; this suite deliberately
keeps peak practical private allocation below 256 MiB.

The wrapper delegates all production-like semantics to attempt 0007. Its extra
preflight is candidate instrumentation, not an approved public API.
