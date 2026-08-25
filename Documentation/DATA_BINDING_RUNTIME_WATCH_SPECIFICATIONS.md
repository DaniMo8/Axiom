# Data binding and Runtime Watch

Status: SPECIFIED · Version: 1.0.0 · Date: 2026-08-13

AX-BND-001 projects a frozen binding and boolean/number/string/null value into an
immutable text, progress, or visibility presentation. Numeric progress clamps to
declared finite bounds; text supports prefix/suffix and bounded decimals.
AX-BND-002–004 compile and project exact boolean/number/string values to stable
trigger, AI-blackboard, UI/HUD, dialogue, quest, animation, audio, cinematic and
derived targets. Missing or mismatched source values reject the whole projection;
commands are immutable and retain stable source/binding/target identities.
AX-BND-005 returns owned definitions for persistence. AX-TBU-001–004 mount one
candidate-first JSON editor over the same compiler, publish only validated owned
definitions, support project-session replacement, and release the listener/compiler
exactly. The production publisher uses a project-identity-keyed editor-preference
record rather than gameplay values, keeping authoring configuration separate.
AX-WCH-001 creates a 1–65,536 entry ring. AX-WCH-002 appends tick-monotonic typed
changes with bounded source/key identifiers. AX-WCH-003 returns newest matching
records by optional source/key filters. AX-WCH-004 clears; AX-WCH-005 destroys.

AX-DUI-001 owns a Data-domain presentation root, immutable binding definitions,
a borrowed value snapshot callback and borrowed Runtime Watch. It renders text-safe
widget previews plus source/key-filtered history and installs only its own filter
listeners. AX-DUI-002 explicitly refreshes from current snapshots. AX-DUI-003
removes exact listeners and borrowed references without destroying either authority.

AX-WCH-006 owns exact source/key breakpoints and exposes paused state; a changed
matching append pauses after retaining the observation. AX-WCH-007 appends a typed
temporary override with `editor.override` causal identity and exact replay frame,
then returns a frozen control receipt. AX-WCH-008 returns only bounded records that
carry causal or replay evidence. Invalid control input cannot mutate history.
