# Data resource browser independent candidate review

Status: **VERDICT WITHHELD — not an approval** · 2026-08-24

Scope: isolated `data-resource-browser-candidate.ts`, its candidate specification, research, and focused test only. This review does not alter production, evidence, the validated catalog, or lifecycle state.

## Review findings and corrections

The first reviewed revision did not satisfy its own hostile-input and destruction claims. A frozen input could expose accessors that were executed by property reads and object spread. Record `schemaId` values could name no compiled `data-schema`. A picker could combine record-only identity with `schema`, or a schema identity with a record schema fence, and silently return an empty set. Destroy cleared maps but retained the complete sorted resource and search-entry arrays.

The isolated candidate now rejects accessors on consumed fields without invoking them (unrelated surplus fields are ignored and not copied), requires every non-null schema fence to resolve to an exact compiled `data-schema` identity, rejects incompatible picker constraints, validates runtime string inputs without coercion, and clears retained resource/search arrays as well as maps. Focused coverage includes these cases. No reference is inferred from a name, ID-shaped text, or search token; Find Usages still projects declared exact typed edges only.

## Performance evidence

The benchmark corpus has exactly 100,000 resources, including its exact schema authority, and 100,000 unique usage edges. The dedicated orchestrator runs 30 fresh Node processes. Each worker builds the corpus outside the timed region, performs an explicit 256-resource compile/query warm-up, forces collection immediately before the timed full compile, validates exact browser/picker totals, and emits raw samples. The orchestrator reports P50/P95/P99/max and fails nonzero when any unchanged budget fails.

A bounded optimization removed a temporary search map, a duplicate retained sorted-resource array, and comparator-time sort-key allocation without weakening validation or ownership. The current 30-process run still failed honestly:

- Compile: P50 **608.028 ms**, P95 **1,017.230 ms**, P99/max **1,126.629 ms**; 750 ms maximum budget failed.
- Unfiltered browser: P50 **10.413 ms**, P95 **12.688 ms**, P99/max **18.134 ms**; 12 ms P95 budget failed.
- Typed picker: P50 **21.343 ms**, P95 **31.627 ms**, P99/max **35.265 ms**; 25 ms P95 budget failed.

The remaining work is not a documentation adjustment: exact-total queries scan the full 100,000-entry projection, filtered search scans normalized text, and accessor-safe compilation plus copying/freezing/index creation dominates compile. Before validation, profile and optimize those bounded candidate paths with stable headroom. Alternatively, any budget amendment must be an explicit pre-approval contract decision supported by creator-latency requirements; do not silently relax it.

## R7 verdict

The corrected boundary is conceptually sufficient for the stable Data ID, Copy ID, declared Find Usages, and schema/type-fenced picker portion of R7 without inference. It is not sufficient to close R7 as a whole: Runtime Watch and References are workspace views rather than resources in this projection; Locate, browser UI integration, keyboard/accessibility behavior, durable Project round-trip, Play isolation, standalone behavior, and destructive schema impact/migration reports remain outside the candidate.

**Approval-style verdict: WITHHOLD.** Correctness and ownership concerns found by this review are repaired in the isolated candidate; its targeted strict typecheck, four focused tests, experiment classification, and repository governance pass. The dedicated benchmark now has adequate raw process-isolated evidence and fails the unchanged performance contract. All production, approval, publication, catalog, and adoption states must remain unchanged.
