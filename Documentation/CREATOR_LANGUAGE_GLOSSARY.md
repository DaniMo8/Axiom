# Creator language glossary

Axiom's creator interface uses game-making language. Internal implementation and governance terms belong in Developer Tools and agent diagnostics.

| Creator term | Meaning | Do not show by default |
|---|---|---|
| Project | The complete editable game | authority, aggregate, generation |
| Game | Rules, input, objectives, flow, UI and audio | runtime document, coordinator |
| Scene | A playable place containing entities | world authority, projection |
| Asset | A reusable model, image, material, sound, animation or effect | artifact key, source hash |
| Data | Structured game values, records, localization and saves | schema migration internals |
| Play | Test an isolated copy of the current project | fork owner, runtime receipt |
| Build | Create a standalone game | publication transaction |
| Problems | Items that require creator action | diagnostics ledger |
| Asset ID / Scene ID / Data ID | Stable identity used for links and agent communication | raw internal record identity |

Names are primary labels. Typed IDs are secondary, visible and copyable. Errors say what failed, what remains safe, and the next action.
