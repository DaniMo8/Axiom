# Gameplay Data domain specifications

Status: APPROVED — generic domain composition over governed Data authorities

## Contract

Gameplay state is modeled with ordinary typed Data instead of separate hard-coded
player, NPC, ability, currency, achievement, or relationship subsystems. This keeps
the same content editable by a person and addressable by an automation agent.

| Gameplay concept | Authoritative representation |
| --- | --- |
| Entity defaults and player/NPC stats | Scoped numeric or boolean definition plus stable entity owner ID |
| Health, mana, ammo, armor and currencies | Bounded numeric definitions; modifiers provide temporary effects |
| Items and inventory | Stable item-catalog IDs plus non-negative inventory stacks |
| Equipment | Inventory-gated, conflict-validated equipment slots and Inspector controls |
| Abilities and unlocks | Boolean or bounded-rank definitions, optionally linked to item or Event IDs |
| Achievements | Campaign/profile boolean or progress-number definitions |
| Relationships | Bounded numeric definitions keyed by the stable related-entity ID |
| Flags | Scene/session/profile/campaign boolean definitions and campaign-flag branches |

Definitions carry defaults, scope, validation bounds, documentation, stable IDs and
canonical persistence. The Typed Data Authoring panel publishes the same immutable
snapshot consumed by Save Profiles, Runtime Watch, Event authoring and typed UI
bindings. Invalid edits retain the last valid authority.

## Human workflow

1. Open **Data > Typed Data Authoring** and choose Player or NPC.
2. Add a number or boolean, choose its lifetime, bounds and default, then apply its
   current value. Use names such as `Health`, `Mana`, `Gold`, `Ability: Dash`, or
   `Relationship: Merchant`.
3. Use item metadata and inventory for owned content; use Equipment Inspector for
   inventory-gated slots. Use Campaign Flags when explicit named branches are more
   readable than a generic boolean.
4. Connect the stable definition to Events or HUD through typed bindings. Inspect
   live changes and causal history in Runtime Watch.
5. Save a profile slot. Definitions, owner values and bindings are restored without
   deriving state from rendered UI text.

## Agent workflow

Automation reads and replaces the deeply frozen Data authoring snapshot, operates
inventory/equipment and campaign-flags through governed functions, and observes
typed Runtime Watch receipts. It addresses owners, definitions, items and slots by
stable ID; DOM labels are presentation only. A project change reloads project-keyed
binding definitions before publication.

## Boundaries

These are generic storage and authoring primitives, not genre-specific combat,
quest or economy rules. Game logic remains in Events, controllers or extensions and
must publish its mutations through the typed transaction authorities.
