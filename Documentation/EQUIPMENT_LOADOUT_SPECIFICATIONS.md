# Equipment loadout authority

Status: SPECIFIED · Version: 1.0.0 · Date: 2026-08-13

AX-DAT-024 creates a bounded slot schema and empty loadout. AX-DAT-025 equips or
clears a slot with a durable item ID and inventory quantity, rejecting disallowed
items and absent inventory. Two-handed/group exclusions are represented by each
slot's symmetric conflict list and clear conflicting slots atomically. AX-DAT-026
returns an immutable snapshot. AX-DAT-027 destroys the owner. This authority is
generic and can bind to the existing typed inventory transaction store.
