# Project runtime input trace specification

Status: APPROVED PARITY EVIDENCE

AX-PRJ-153 derives the schema-independent runtime compilation input from an AXNORMALPROJECT1 projection. It requires an entry Game exactly when Game documents exist, resolves that authored Game's `startSceneId` to a typed Scene document, counts typed Game/Scene/Asset/Data products, sorts every canonical payload hash, and emits a SHA-256-bound immutable trace.

The trace does not claim that a frame was simulated. It proves that v1 and v2 deliver the same entry identities and authored products to Play/Build compilation. Family-specific Play behavior, event receipts, and rendered output remain separate acceptance evidence.
