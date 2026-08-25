# Authored ten-pin scoring rule asset

Status: SPECIFIED · Version: 1.0.0 · Date: 2026-08-13

AX-RUL-001 `createTenPinScoringRuleAsset` returns the immutable ordinary data
asset identifying ten frames, ten pins, strike/spare bonuses, and a 300 maximum.
AX-RUL-002 `scoreTenPinGame` consumes a frozen dense array of 12–21 integer rolls
in `[0,10]`, validates complete legal frame and tenth-frame bonus structure, and
returns immutable frame cumulative totals and final score. No physics or engine
branch depends on these genre rules.

