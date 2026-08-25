# RPG and ten-pin conformance build guide

Status: **CURRENT ACCEPTANCE RUN — COMPLETABLE**  
Date: 2026-08-14

These runs use only ordinary Axiom authorities reached by the current UI. Fixture
readiness tests support the run but do not prove that a game can be completed.

## Exact workflow

1. From the Hub choose **New Project**.
2. Open Game, select **Role-Playing Adventure** or **Ten-Pin Bowling**, then choose
   **Create project**. Structurally valid content may be created and edited while
   missing live capabilities remain listed; **Start Play** stays disabled.
3. Inspect generated entities in World, definitions/values in Data, and Event plus
   Narrative nodes in Game. AX-APP-159 now adds restored project-defined flow types
   to the selector, making template/Open nodes visible and editable.
4. Choose **Save Project**. Close or replace the active project, then **Open Project**
   and select the saved `.axiom`. Reinspect all four authorities.
5. Choose **Play**, exercise the success and failure paths, then Stop and confirm
   runtime mutations were isolated.

## RPG result

World/Data/Event/Narrative materialization and their registered Save/Open codecs are
present. The remaining blocker is generic: current authored Event, Narrative and
Data documents are not materialized into the active gameplay coordinator on Play.
Dialogue choice presentation, inventory/quest effects, and outcome routing therefore
cannot be completed from the UI. Required dependency: a candidate-first Play bridge
from current authored documents to runtime definitions/effect lanes with structured
Problems for unresolved targets.

## Ten-pin result

The template materializes four ordinary World records plus Data/Event/Narrative.
However, capability names currently become template metadata rather than registered
rigid-body/collider/prefab/input components. The tested scoring rule and physics rack
corpus are not connected to the active project runtime. A roll cannot be launched,
settled, scored, or advanced from the UI. Required generic dependencies are
component-schema-aware template materialization, prefab/asset resolution, physics
body construction, semantic input, contact/settle Event adapters, and Data/HUD
effect publication.

Neither project is labelled completable until a browser acceptance run reaches both
success and failure after Save/Open. Static template and subsystem tests remain
valuable but are not substituted for that gate.

All four descriptors now come from one frozen `acceptanceProjectTemplates`
catalogue. Play receives the selected descriptor and verifies its
`startFlowNodeId` exists in the active Event authority before starting. This removes
the prior unrelated-Play behavior without falsely registering missing providers.
