# Component assembly UI specifications

Status: APPROVED — schema-driven add/remove composition verified  
Version: 1.0.0  
Updated: 2026-08-13

## AX-APP-236 — `initializeComponentAssemblyUi`

Input is a live schema registry, live World session, and native entity-ID, component
kind/version, Add, Remove and status ports. Add resolves the exact registered schema,
constructs payload solely from its declared defaults, and commits through AX-WLD-021.
Remove commits through AX-WLD-022, preserving foundation/reference protections. Both
use current revision fences and contain errors as plain text. No free-form payload or
unknown component can enter authority through this UI.

## AX-APP-237 — `destroyComponentAssemblyUi`

Authentic/idempotent teardown removes the exact Add and Remove listeners. Registry
and World session are borrowed and never destroyed.
