# Workbench Layout Specifications

Status: approved implementation contract.

AX-APP-342 stores only the active domain in versioned editor-local storage; it does
not enter portable project state. AX-APP-343 defensively parses that record, returns
false for missing/malformed/unknown versions, and restores without moving keyboard
focus. Normal domain roving-tabindex and arrow/Home/End navigation remain intact.
