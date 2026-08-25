# Scene transition Play owner specifications

Status: APPROVED FOUNDATION — candidate-first active-scene change verified  
Version: 1.0.0  
Updated: 2026-08-14

AX-PLY-013 requires at least two unique authored UUIDv7 scenes and an active member. It delegates preparation/publication/World rollback to
AX-APP-205, changes its active identity only after World and renderer publication, and returns prior/current scene IDs. AX-PLY-014 closes it.
