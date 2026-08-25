# Scene navigation intent and derived-product research

Status: candidate research; no production authority

## Existing Axiom boundary

Axiom already approves `AX-NAV-014` and `AX-NAV-015` for compiling bounded occupancy or
cost grids into an immutable navigation mesh. It also has runtime mesh/query ownership and
Game-owned navigation behavior. Those functions do not own a durable Scene authoring record,
do not distinguish author intent from a derived bake, and do not key a bake to the exact Scene,
geometry, physics, and agent-profile inputs. No open, rejected, or approved capability request
in `capability-requests/` covers that missing boundary.

Approved composition was rejected because calling AX-NAV-014/015 directly would make a grid
look like authored Scene truth and would omit a revision/hash fence. Runtime mesh functions
cannot repair that ownership error.

## Primary engine evidence

- Unreal generates navigation from level collision geometry, bounds generation with placed
  volumes, uses placed modifier volumes for blocked/cost areas, and uses links for non-contiguous
  traversal. Its tile representation is generated data, not the placed authoring controls:
  <https://dev.epicgames.com/documentation/unreal-engine/basic-navigation-in-unreal-engine>
  and <https://dev.epicgames.com/documentation/unreal-engine/overview-of-how-to-modify-the-navigation-mesh-in-unreal-engine>.
- Unreal's project settings bind generation to agent radius, height, slope, step height, cell
  dimensions, and other build settings. Those inputs must therefore participate in derived
  product identity rather than being hidden ambient state:
  <https://dev.epicgames.com/documentation/unreal-engine/navigation-mesh-settings-in-the-unreal-engine-project-settings>.
- Godot's `NavigationRegion3D` owns a region and source geometry selection while baking produces
  navigation data for an agent configuration. This reinforces the separation between placed
  authoring intent and generated navigation data:
  <https://docs.godotengine.org/en/stable/tutorials/navigation/navigation_using_navigationregions.html>.

## Selected contract

The smallest useful missing capability is a pure Scene bake-plan compiler. It accepts one exact
Scene/revision, canonical placed navigation intents, the geometry and physics hashes, and one
Game-owned agent-profile snapshot/hash. It returns an owned, frozen canonical plan plus a digest
key. It does not bake, pathfind, mutate a Scene, publish an Asset, or decide AI behavior.

The plan preserves these owners:

- Scene: bounds, surface inclusion, area modifiers, obstacles, and explicit links.
- Game: agent dimensions/abilities and path-following policy.
- Data: referenced area-cost table identity and revision/hash.
- Asset: later immutable derived nav bytes.

The product key must change for every authoritative Scene revision, geometry hash, physics hash,
agent profile, Data cost table, or placed intent. Non-authoritative input order must not change it.

