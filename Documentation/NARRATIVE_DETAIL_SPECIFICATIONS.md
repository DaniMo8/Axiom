# Narrative detail specifications

Status: APPROVED — visible authoring and project persistence verified  
Updated: 2026-08-14

AX-NAR-004 compiles exactly one stable detail record for every Narrative node.
Dialogue/choice records may own a localization key and primitive typed Data choice
conditions. Technology records own bounded canvas coordinates and sorted references
to earlier stable nodes, which guarantees an acyclic prerequisite layout.
AX-NAR-006 evaluates choice availability through the same typed condition gate used
by Events and returns the exact failed-condition index for runtime/UI explanation.

AX-NAR-005 projects authored technology positions and prerequisite counts without
reading the DOM. The ordinary Narrative panel binds these fields to the selected
node and renders a keyboard-selectable technology canvas. AX-APP-408/409 expose
canonical command snapshots and candidate-first restoration for users and agents.

AX-PRJ-101/102 store this authority as a hash-linked, reversible project command.
Save replaces the stable entry; Open/New first restores Narrative nodes and then
validates exact detail coverage before publication.
