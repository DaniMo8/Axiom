# Component Play owner specifications

Status: APPROVED FOUNDATION — live controller ownership verified  
Version: 1.0.0  
Updated: 2026-08-14

AX-PLY-005 requires frozen first-person camera, semantic-controller and character-controller records. It creates a real semantic resolver,
physics character controller and AX-PLY-001 owner candidate-first and exposes only their live capabilities. Failure destroys partial owners.
AX-PLY-006 destroys Play then borrowed owners exactly once. Navigation/combat are not claimed until live owners are added.
