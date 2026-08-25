# Guided first-use checklist specifications

Status: **APPROVED FOR IMPLEMENTATION**  
Date: 2026-08-14

The checklist is editor guidance, not project content. Completion derives only from
live project, World, Asset and Event authority snapshots. Dismissal is stored under
a versioned local preference and is never included in project Save/Open data.

## AX-APP-286 `composeFirstUseChecklist`

- Input: frozen exact snapshot containing non-empty project name, integer World
  entity count `[0,65535]`, boolean imported-asset presence and integer authored
  Event count `[0,16384]`.
- Output: frozen four-step ordered list for Project, World, Assets and Game. Each
  record has stable ID, label, completion, plain help and generic action ID.
- Errors: malformed/unfrozen/out-of-range snapshot rejects.

## AX-APP-287–289 UI lifecycle

Initialization requires connected checklist/details/list/dismiss ports, frozen
action catalogue, snapshot reader and Storage-compatible preference adapter. It
renders current completion and explicit deep-link buttons, persists only versioned
dismissal, and releases listeners/callbacks on destroy. Refresh re-reads authorities.

Evidence: `tests/first-use-checklist.test.ts` covers exact state derivation and
malformed candidates; UI source tests cover semantic ports and editor-only key.
