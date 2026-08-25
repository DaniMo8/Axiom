# Effect transaction coordinator specifications

Status: APPROVED — two-phase lane coordination verified  
Version: 1.0.0  
Updated: 2026-08-13

## AX-EVT-016 — `executeEffectTransaction`

Input is a frozen command array `[1,4096]` across canonical `data|spawn|scene|ui|event`
lanes and a frozen preparer record. Commands require canonical dotted type IDs. The
coordinator partitions in fixed lane order, asks every used authority to prepare an
immutable `{commit,rollback}` candidate, then commits only after all preparation
succeeds. Preparation failure rolls every prepared candidate back in reverse. Commit
failure rolls already committed lanes back in reverse. Output is frozen command/lane
counts. Payload meaning and authority-specific rollback guarantees remain preparer
contracts; the coordinator never inspects or owns payloads.
