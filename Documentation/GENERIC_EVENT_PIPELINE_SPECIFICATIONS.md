# Generic event pipeline specifications

Status: APPROVED FOR FOUNDATION INTEGRATION  
Updated: 2026-08-13

All gameplay domains exchange one bounded causal envelope rather than introducing
genre-specific callback APIs. Authoring IDs remain stable; runtime storage is dense.

## AX-EVT-001 `compileAuthoredEventProgram`

- Input: frozen dense 1–65,536 exact nodes `{id,typeId,targetId,nextIds}`. IDs are
  lowercase 32-hex; type is a dotted identifier; target is nullable entity UUID;
  next IDs are frozen unique canonical arrays of at most 256 IDs.
- Output: owned immutable program with node count, entry index zero, and byte ledger.
- Behavior: validates every edge, rejects unreachable nodes and cycles, maps IDs to
  dense indices, and stores adjacency in typed offsets/indices. No callbacks or
  payload objects are retained.

## AX-EVT-002 `stageAuthoredEvent`

- Input: live program, node ID, safe integer tick [0,2^53-1], sequence [0,2^32-1],
  and frozen canonical payload limited to depth 16, 4,096 nodes and 256 KiB.
- Output: frozen envelope `{typeId,sourceNodeId,targetEntityId,tick,sequence,payload}`.
  Payload is independently canonicalized and owned.

## AX-EVT-003 `readAuthoredEventSuccessors`

- Input: live program and node ID. Output: frozen stable-ID successor list in
  authored canonical order; no internal typed-array aliases.

## AX-EVT-004 `destroyAuthoredEventProgram`

- Exact idempotent release. Foreign owners reject. Staging or reading after close
  rejects. No engine authority is mutated by this foundation layer.

Gates cover hostile records, duplicate/dangling/cyclic/unreachable graphs, scalar
boundaries, payload aliasing, deterministic output, destruction, and 65,536 nodes.
