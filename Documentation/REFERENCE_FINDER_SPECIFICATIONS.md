# Generic reference finder specifications

Status: SPECIFIED · Version: 1.0.0 · Date: 2026-08-13

AX-REF-001 compiles explicit frozen typed reference edges plus known target catalogs
for World, Event, Data, Narrative, AI, HUD, and Asset domains. It does not infer
references from arbitrary strings. Edges and target IDs are unique and bounded.
AX-REF-002 queries stable incoming edges. AX-REF-003 queries stable outgoing edges.
AX-REF-004 returns stable unresolved edges. Every result is independently immutable.
AX-REF-005 destroys retained indexes exactly.

AX-RFU-001 owns a reference list and optional domain/source navigation publisher.
AX-RFU-002 displays incoming, outgoing, or unresolved queries. AX-RFU-003 replaces
the publisher. AX-RFU-004 removes exact listeners and borrowed authority references.
All rows are text-safe buttons; absent navigation remains safe and truthful.

