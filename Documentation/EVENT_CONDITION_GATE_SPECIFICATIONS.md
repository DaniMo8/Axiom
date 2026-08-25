# Event condition-gate specifications

Status: APPROVED — typed deterministic predicates verified  
Version: 1.0.0  
Updated: 2026-08-13

## AX-EVT-014 — `compileEventConditions`

Input is a frozen array of at most 256 typed conditions. Data conditions use a
canonical dotted key and `eq|gte|lte`; ordering requires finite numeric value. Input
and contact conditions use canonical keys and exact `active:true`. Output is an
independent frozen predicate list. Malformed predicates reject before publication.

## AX-EVT-015 — `evaluateEventConditions`

Input is a compiled frozen list, frozen Data value record and caller-owned active
input/contact sets. Output is frozen `{passed,failedIndex}` with first-failure order;
success uses `-1`. Missing/wrong-type values fail rather than coerce. The evaluator
mutates no source, scheduler, Data, input, contact or effect authority.
