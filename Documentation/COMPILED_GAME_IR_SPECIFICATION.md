# Compiled game IR specification

Status: APPROVED FOUNDATION

AX-PRJ-158 compiles a normalized authored project plus clean typed reference closure, Manifest-v2 build settings, and exact approved evidence bindings into AXGAMEIR1. The caller cannot select capability IDs independently: the entry Game, start Scene, semantic version, and evidence hash come from portable build authority. AX-TOOL-CAP-020 resolves those pins only from explicit catalog entries whose complete evidence bytes, implementation, tests, gates, benchmark, and provenance still verify. Reachability begins at the entry Game and follows only validated authored edges; unreachable documents, editor state, extensions, workspace/store owners, DOM nodes, caches, and unselected capabilities are excluded. The exact selected start Scene must be reachable.

AX-PRJ-159 emits canonical bounded bytes. AX-PRJ-160 independently checks canonical encoding and the SHA-256 digest before returning the data-only IR. The IR contains owned authored payloads needed by a standalone runtime, typed identities, project/revision, entry identities, closure evidence, and sorted capability IDs. It imports no editor or platform authority.
