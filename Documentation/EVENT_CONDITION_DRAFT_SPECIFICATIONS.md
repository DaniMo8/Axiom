# Event condition draft specifications

Status: APPROVED — semantic lowering verified  
Version: 1.0.0  
Updated: 2026-08-13

## AX-EVT-040 — `compileEventConditionDrafts`

Input is a frozen array of `[0,256]` frozen Data, Input, Contact, Area, Asset or
Time authoring drafts. Output is the frozen primitive AX-EVT-014 condition format:
Area and Asset become namespaced contact identities; Time becomes a typed
`time.{scene|game|real}.seconds` Data comparison; other conditions preserve their
primitive lane. Spatial IDs are lowercase 32-hex, seconds are finite within
`[0,315576000]`, and malformed or mutable drafts are rejected before output.
