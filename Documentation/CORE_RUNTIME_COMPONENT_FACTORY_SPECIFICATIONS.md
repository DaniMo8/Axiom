# Core runtime component factory specifications

Status: APPROVED FOUNDATION — typed records verified, Play consumption pending  
Version: 1.0.0  
Updated: 2026-08-14

## AX-TPL-004 — `createCoreRuntimeComponentFactories`

No input. Output is a canonical frozen AX-TPL-003 factory catalog for generic
first-person camera, semantic controller, character controller, navigation agent
and surface, damageable and weapon records. Every factory returns a frozen version-1
record with finite conservative defaults.

These records are materialization candidates, not capability claims. Registry
entries remain forbidden until Play validates and consumes each record into a live
owner. Strategy camera/controller, formation, economy and fog factories remain
pending their typed projection schemas.
