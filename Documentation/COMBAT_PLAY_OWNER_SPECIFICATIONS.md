# Combat Play owner specifications

Status: APPROVED FOUNDATION — multi-entity hit/data/signal/HUD path verified  
Version: 1.0.0  
Updated: 2026-08-14

AX-PLY-009 accepts 2–4096 frozen durable-ID entity projections. It requires at least one bounded `combat.weapon` and one
`combat.damageable`, owns mutable health authority privately, delegates hit policy and objective signals to AX-CBT-001, and returns an immutable
health/HUD receipt. It publishes `combat.damage` and `combat.weapon` only after all records validate. AX-PLY-010 clears authority exactly once.
