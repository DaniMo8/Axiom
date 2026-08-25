# Project v2 hardening specification

Status: Approved production contract

AX-PRJ-227 enumerates references only from schema-declared typed fields. It owns stable IDs, revisions and field paths, sorts its result, rejects duplicates and never scans arbitrary payload strings.
AX-PRJ-234 requires every enumerated document revision to match the Project and composes that result into AX-PRJ-163, making the enumerator the closure source for Save and checkpoint authority.

AX-PRJ-228–230 coordinate at most one participant from each authored domain. Preparation and publication follow Data, Asset, Scene, Game dependency order. Preparation failure aborts prepared participants in reverse. Commit failure is reconciled before rollback: a known committed participant is included in reverse rollback, a known uncommitted participant is excluded, and an unknown outcome stops with an explicit `unknown` receipt rather than risking a conflicting mutation. Abort is reverse-order and idempotent.

AX-PRJ-231 independently verifies the exact closure-bound `AXREFREPAIR1` plan, rejects blockers or missing domain ports, partitions rewrites by owning domain, and applies them through AX-PRJ-228–230. No caller may treat an `unknown` receipt as successful repair.

AX-PRJ-232 creates a current semantic rebaseline by comparing normalized authored traces. It explicitly records that historical byte equality is not claimed. AX-PRJ-233 rejects every legacy write for v2-backed authority and permits legacy migration input only while current semantic parity is established.
