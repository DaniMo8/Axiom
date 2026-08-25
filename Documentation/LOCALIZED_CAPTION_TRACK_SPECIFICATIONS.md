# Localized Caption Track Specifications

Status: approved and tested foundation; runtime audio integration pending.

AX-CAP-001 compiles at most 65,536 deeply frozen cues. Cue IDs and message keys
are canonical dotted identifiers. Times are finite seconds in `[0, +Infinity)`,
and each end is strictly greater than its start. Speaker labels are nullable and
at most 256 UTF-16 code units. Output is an immutable owned track.

AX-CAP-002 accepts a live track, live localization catalog, locale, and finite
time in `[0, +Infinity)`. It returns a frozen, deterministically ordered array
of active cues whose start is inclusive and end is exclusive. Text is resolved
through AX-LCT-002, including catalog fallback and exact argument validation.

AX-CAP-003 returns an independently owned, deeply frozen cue snapshot.

AX-CAP-004 releases the retained timeline, is idempotent for an authentic owner,
and rejects foreign owners.

AX-CAP-005/006 encode and decode canonical caption arrays under a 16 MiB byte
budget, one million node budget, depth eight, and the AX-CAP-001 validation gate.

AX-CAP-007 emits one explicit Audio-to-Localization reference edge per cue and
the catalog's known message targets. The generic reference finder therefore
reports missing subtitle keys and can deep-link source cue IDs through AX-CPE-005.

AX-CPE-001–006 own a generic candidate-first subtitle editor. Authors validate
portable cue JSON and preview localized cues at an explicit authoritative time.
Catalog replacement is validated, cue IDs provide stable deep-link targets, and
failed edits cannot replace the active track.

AX-PRJ-085/086 persist one `axiom.localized-captions` Data entry through the
ordinary revision-fenced project journal and return independently owned cues.

The track contains no playback clock, DOM, or audio resource ownership. Audio
systems supply their authoritative mapped time, so seeking and replay remain
deterministic and captions can be tested without a device.
