import { canonicalizeProjectValue, decodeCanonicalProjectValue } from "../project/project-canonical.ts";
import { encodeProjectFile } from "../project/project-document.ts";
import { sha256ProjectBytes, type ProjectSha256Adapter } from "../project/project-digest.ts";
import { validateProjectEnvelope, type ProjectEnvelopeV1 } from "../project/project-envelope.ts";
import type { ProjectCommandRecord } from "../project/project-journal.ts";
import type { EntityDescriptor } from "../entity/entity-world.ts";
import { createNestedPrefabPlan,
destroyNestedPrefabPlan, instantiateNestedPrefabPlan, readNestedPrefabPlanSnapshot, type NestedPrefabPlan } from "../entity/nested-prefab-plan.ts";
import { createPrefabTemplate, destroyPrefabTemplate, type PrefabTemplate } from "../entity/prefab-template.ts";
import type { DecodedGltfScene, ScenePrimitive } from "../assets/gltf-types.ts";
import { mat4FromTrs } from "../math/mat4.ts";
import { createPortalVisibilityGraph, type PortalEntityRoomAssignment, type PortalVisibilitySource } from "../render/portal-visibility.ts";
export interface IndoorMissionNode {
    readonly id: string;
    readonly requiredCapabilities: number;
    readonly acquiredKey: number;
    readonly requiredKey: number;
}
export interface IndoorMissionEdge {
    readonly from: number;
    readonly to: number;
}
export interface IndoorArchetype {
    readonly id: string;
    readonly capabilities: number;
    readonly socketMask: number;
}
export interface IndoorGenerationOverride {
    readonly nodeId: string;
    readonly archetypeId: string;
    readonly expectedSignature: string;
    readonly x: number;
    readonly y: number;
    readonly z: number;
    readonly orientation: number;
}
export interface IndoorGenerationRecipe {
    readonly kind: "axiom-indoor-generation-recipe";
}
export interface IndoorGenerationConflict {
    readonly nodeId: string;
    readonly reason: string;
}
export interface IndoorGenerationResult {
    readonly status: "solved" | "exhausted";
    readonly attempt: number;
    readonly searchNodes: number;
    readonly x: Int32Array;
    readonly y: Int32Array;
    readonly z: Int32Array;
    readonly archetypes: Uint16Array;
    readonly orientations: Uint8Array;
    readonly edgeDirections: Uint8Array;
    readonly parents: Int16Array;
    readonly acquiredKeys: Uint16Array;
    readonly conflicts: readonly IndoorGenerationConflict[];
}
export interface IndoorArchetypePrefab {
    readonly archetypeId: string;
    readonly prefabId: string;
}
export interface IndoorRoomPlacement {
    readonly provenance: string;
    readonly archetypeId: string;
    readonly prefabId: string;
    readonly translation: readonly [
        number,
        number,
        number
    ];
    readonly orientation: number;
    readonly room: number;
    readonly capabilities: number;
}
export interface IndoorNavigationIntent {
    readonly from: number;
    readonly to: number;
    readonly requiredKey: number;
    readonly cost: number;
}
export interface IndoorScenePlan {
    readonly kind: "axiom-indoor-scene-plan";
    readonly roomCount: number;
    readonly planHash: number;
    readonly closed: boolean;
}
export interface IndoorProvenanceEntityAssignment {
    readonly provenance: string;
    readonly entityId: string;
}
export interface IndoorAssignedRoomPlacement extends IndoorRoomPlacement {
    readonly entityId: string;
}
export interface IndoorAssignedScenePlan {
    readonly planHash: number;
    readonly rooms: readonly IndoorAssignedRoomPlacement[];
    readonly portals: readonly PortalVisibilitySource[];
    readonly navigation: readonly IndoorNavigationIntent[];
    readonly roomBounds: Float64Array;
    readonly roomAssignments: readonly PortalEntityRoomAssignment[];
    readonly conflicts: readonly IndoorGenerationConflict[];
}
export interface IndoorScenePlanSnapshot {
    readonly planHash: number;
    readonly rooms: readonly IndoorRoomPlacement[];
    readonly portals: readonly PortalVisibilitySource[];
    readonly navigation: readonly IndoorNavigationIntent[];
    readonly roomBounds: Float64Array;
    readonly conflicts: readonly IndoorGenerationConflict[];
}
export interface IndoorSceneProjectEdit {
    readonly baseRevision: number;
    readonly resultRevision: number;
    readonly closed: boolean;
}
export interface IndoorPrefabPlanBinding {
    readonly prefabId: string;
    readonly plan: NestedPrefabPlan;
}
export interface IndoorPrefabEntityMapping {
    readonly provenance: string;
    readonly key: string;
    readonly entityId: string;
}
export type IndoorPrefabEntityIdFactory = (provenance: string, key: string, ordinal: number) => string;
export interface IndoorPrefabSourceRow {
    readonly provenance: string;
    readonly prefabId: string;
}
export interface IndoorPrefabOccurrenceRow {
    readonly provenance: string;
    readonly key: string;
    readonly entityId: string;
}
export interface IndoorPrefabInstanceOverride {
    readonly provenance: string;
    readonly key: string;
    readonly field: "componentMask" | "translation.x" | "translation.y" | "translation.z";
    readonly value: number;
}
export interface IndoorPrefabSceneSnapshot {
    readonly descriptors: readonly EntityDescriptor[];
    readonly roomAssignments: readonly PortalEntityRoomAssignment[];
    readonly sources: readonly IndoorPrefabSourceRow[];
    readonly occurrences: readonly IndoorPrefabOccurrenceRow[];
}
export interface IndoorPrefabSceneInstantiation {
    readonly roomCount: number;
    readonly entityCount: number;
    readonly byteLength: number;
    readonly closed: boolean;
}
export interface IndoorPrefabRenderable {
    readonly key: string;
    readonly mesh: number;
}
export interface IndoorPrefabDecodedSource {
    readonly sourceKey: string;
    readonly scene: DecodedGltfScene;
    readonly renderables: readonly IndoorPrefabRenderable[];
}
export interface IndoorPrefabDecodedScene {
    readonly scene: DecodedGltfScene | null;
    readonly sourceCount: number;
    readonly occurrenceCount: number;
    readonly byteLength: number;
    readonly closed: boolean;
}
export interface IndoorPrefabDecodedSourcePlan {
    readonly plan: NestedPrefabPlan | null;
    readonly sourceKey: string;
    readonly nodeCount: number;
    readonly byteLength: number;
    readonly transferred: boolean;
    readonly closed: boolean;
}
export interface IndoorPrefabResidentScene {
    readonly scene: DecodedGltfScene | null;
    readonly sourceCount: number;
    readonly nodeCount: number;
    readonly byteLength: number;
    readonly taken: boolean;
    readonly closed: boolean;
}
export interface IndoorBlockoutScene {
    readonly scene: DecodedGltfScene | null;
    readonly roomCount: number;
    readonly byteLength: number;
    readonly closed: boolean;
}
interface RecipeState {
    readonly nodes: readonly IndoorMissionNode[];
    readonly edges: readonly IndoorMissionEdge[];
    readonly archetypes: readonly IndoorArchetype[];
    readonly overrides: readonly IndoorGenerationOverride[];
    readonly start: number;
    readonly goal: number;
    readonly maximumAttempts: number;
    readonly maximumSearchNodes: number;
    readonly neighbors: readonly Uint16Array[];
    readonly incoming: readonly Uint16Array[];
}
interface ResultState {
    readonly recipe: IndoorGenerationRecipe;
    readonly hash: number;
}
interface ScenePlanState {
    rooms: readonly IndoorRoomPlacement[];
    portals: readonly PortalVisibilitySource[];
    navigation: readonly IndoorNavigationIntent[];
    bounds: Float64Array;
    conflicts: readonly IndoorGenerationConflict[];
    planHash: number;
    closed: boolean;
}
interface ProjectEditState {
    before: ProjectEnvelopeV1 | null;
    after: ProjectEnvelopeV1 | null;
    command: ProjectCommandRecord | null;
    closed: boolean;
}
interface PrefabSceneState {
    descriptors: readonly EntityDescriptor[];
    roomAssignments: readonly PortalEntityRoomAssignment[];
    sources: readonly IndoorPrefabSourceRow[];
    occurrences: readonly IndoorPrefabOccurrenceRow[];
    overrides: readonly IndoorPrefabInstanceOverride[];
    planHash: number;
    roomCount: number;
    byteLength: number;
    closed: boolean;
}
interface PrefabDecodedSceneState {
    scene: DecodedGltfScene | null;
    sourceCount: number;
    occurrenceCount: number;
    byteLength: number;
    closed: boolean;
}
interface DecodedSourcePlanState {
    scene: DecodedGltfScene | null;
    template: PrefabTemplate | null;
    plan: NestedPrefabPlan | null;
    readonly sourceKey: string;
    readonly sourceNodes: ReadonlyMap<string, number>;
    nodeCount: number;
    byteLength: number;
    transferred: boolean;
    closed: boolean;
}
interface PrefabResidentSceneState {
    scene: DecodedGltfScene | null;
    sourceCount: number;
    nodeCount: number;
    byteLength: number;
    taken: boolean;
    closed: boolean;
}
interface BlockoutSceneState {
    scene: DecodedGltfScene | null;
    roomCount: number;
    byteLength: number;
    closed: boolean;
}
const recipes = new WeakMap<IndoorGenerationRecipe, RecipeState>();
const results = new WeakMap<IndoorGenerationResult, ResultState>();
const scenePlans = new WeakMap<IndoorScenePlan, ScenePlanState>();
const assignedPlans = new WeakMap<IndoorAssignedScenePlan, number>();
const projectEdits = new WeakMap<IndoorSceneProjectEdit, ProjectEditState>();
const prefabScenes = new WeakMap<IndoorPrefabSceneInstantiation, PrefabSceneState>();
const prefabDecodedScenes = new WeakMap<IndoorPrefabDecodedScene, PrefabDecodedSceneState>();
const decodedSourcePlans = new WeakMap<IndoorPrefabDecodedSourcePlan, DecodedSourcePlanState>();
const prefabResidentScenes = new WeakMap<IndoorPrefabResidentScene, PrefabResidentSceneState>();
const blockoutScenes = new WeakMap<IndoorBlockoutScene, BlockoutSceneState>();
const durableId = /^[a-z][a-z0-9._-]{0,127}$/u;
const prefabIdPattern = /^[0-9a-f]{32}$/u;
const entityIdPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/u;
const uuidV7Pattern = /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/u;
const canonicalLimits = { maximumDepth: 128, maximumNodes: 4000000,
    maximumStringCodeUnits: 1048576, maximumOutputBytes: 67108864 } as const;
const directions = Object.freeze([
    Object.freeze([1, 0, 0]), Object.freeze([-1, 0, 0]), Object.freeze([0, 1, 0]),
    Object.freeze([0, -1, 0]), Object.freeze([0, 0, 1]), Object.freeze([0, 0, -1]),
]);
const opposite = new Uint8Array([1, 0, 3, 2, 5, 4]);
function dataRecord(value: unknown, label: string): Record<string, unknown> {
    if (typeof value !== "object" || value === null || Array.isArray(value) || !Object.isFrozen(value)
        || Object.getPrototypeOf(value) !== Object.prototype || Object.getOwnPropertySymbols(value).length !== 0)
        throw new TypeError(`${label} must be a frozen data record`);
    const descriptors = Object.getOwnPropertyDescriptors(value);
    for (const descriptor of Object.values(descriptors))
        if (!("value" in descriptor) || !descriptor.enumerable)
            throw new TypeError(`${label} contains an accessor`);
    return value as Record<string, unknown>;
}
function exactKeys(value: Record<string, unknown>, expected: readonly string[], label: string): void {
    const actual = Object.keys(value).sort(), sorted = [...expected].sort();
    if (actual.length !== sorted.length || actual.some((key, index) => key !== sorted[index]))
        throw new TypeError(`${label} fields are invalid`);
}
function dataArray(value: unknown, maximum: number, label: string): readonly unknown[] {
    if (!Array.isArray(value) || !Object.isFrozen(value) || value.length > maximum || Object.keys(value).length !== value.length
        || Reflect.ownKeys(Object.getOwnPropertyDescriptors(value)).length !== value.length + 1)
        throw new TypeError(`${label} must be a frozen bounded dense array`);
    return value;
}
function integer(value: unknown, minimum: number, maximum: number, label: string): number {
    if (typeof value !== "number" || !Number.isSafeInteger(value) || value < minimum || value > maximum)
        throw new RangeError(`${label} is invalid`);
    return value;
}
function popcount6(value: number): number {
    let bits = value & 63, count = 0;
    while (bits !== 0) {
        bits &= bits - 1;
        count += 1;
    }
    return count;
}
function mix32(value: number): number {
    let mixed = value >>> 0;
    mixed = Math.imul(mixed ^ mixed >>> 16, 0x45d9f3b);
    mixed = Math.imul(mixed ^ mixed >>> 16, 0x45d9f3b);
    return (mixed ^ mixed >>> 16) >>> 0;
}
function rotatedDirection(direction: number, orientation: number): number {
    if (direction >= 2 && direction <= 3)
        return direction;
    const ring = direction === 0 ? 0 : direction === 4 ? 1 : direction === 1 ? 2 : 3;
    return [0, 4, 1, 5][(ring + orientation) & 3]!;
}
function hasSocket(mask: number, worldDirection: number, orientation: number): boolean {
    for (let local = 0; local < 6; local += 1)
        if ((mask & 1 << local) !== 0 && rotatedDirection(local, orientation) === worldDirection)
            return true;
    return false;
}
function requireRecipe(recipe: IndoorGenerationRecipe): RecipeState {
    if (typeof recipe !== "object" || recipe === null || !Object.isFrozen(recipe))
        throw new TypeError("indoor generation recipe is foreign");
    const state = recipes.get(recipe);
    if (state === undefined)
        throw new TypeError("indoor generation recipe is foreign");
    return state;
}
function reachable(count: number, edges: readonly IndoorMissionEdge[], start: number, removed = -1, reverse = false): Uint8Array {
    const seen = new Uint8Array(count), queue = new Uint16Array(count);
    if (start === removed)
        return seen;
    let head = 0, tail = 1;
    queue[0] = start;
    seen[start] = 1;
    while (head < tail) {
        const node = queue[head++]!;
        for (const edge of edges) {
            const from = reverse ? edge.to : edge.from, to = reverse ? edge.from : edge.to;
            if (from === node && to !== removed && seen[to] === 0) {
                seen[to] = 1;
                queue[tail++] = to;
            }
        }
    }
    return seen;
}
function layoutHash(result: IndoorGenerationResult): number {
    let hash = 2166136261;
    const add = (value: number) => { hash = Math.imul(hash ^ value, 16777619) >>> 0; };
    add(result.status === "solved" ? 1 : 0);
    add(result.attempt);
    add(result.searchNodes);
    for (const column of [result.x, result.y, result.z, result.archetypes, result.orientations,
        result.edgeDirections, result.parents, result.acquiredKeys])
        for (const value of column)
            add(value);
    for (const conflict of result.conflicts)
        for (const character of `${conflict.nodeId}:${conflict.reason}`)
            add(character.charCodeAt(0));
    return hash;
}
/** AX-GEN-001 */
export function createIndoorGenerationRecipe(nodesInput:
readonly IndoorMissionNode[], edgesInput: readonly IndoorMissionEdge[], archetypesInput: readonly IndoorArchetype[], overridesInput:
readonly IndoorGenerationOverride[], startNode: number, goalNode: number, maximumAttempts = 8, maximumSearchNodes = 100000): IndoorGenerationRecipe {
    const nodeValues = dataArray(nodesInput, 128, "indoor nodes"), edgeValues = dataArray(edgesInput, 1024, "indoor edges");
    const archetypeValues = dataArray(archetypesInput, 256, "indoor archetypes");
    const overrideValues = dataArray(overridesInput, 128, "indoor overrides");
    if (nodeValues.length < 2 || edgeValues.length < 1 || archetypeValues.length < 1)
        throw new RangeError("indoor recipe collections are empty");
    const nodes: IndoorMissionNode[] = [], nodeIds = new Set<string>();
    for (const value of nodeValues) {
        const record = dataRecord(value, "indoor node");
        exactKeys(record, ["id", "requiredCapabilities", "acquiredKey", "requiredKey"], "indoor node");
        if (typeof record["id"] !== "string" || !durableId.test(record["id"]) || nodeIds.has(record["id"]))
            throw new RangeError("indoor node ID is invalid or duplicated");
        nodeIds.add(record["id"]);
        nodes.push(Object.freeze({ id: record["id"], requiredCapabilities: integer(record["requiredCapabilities"],
        0, 0xffffffff, "indoor node capabilities"), acquiredKey: integer(record["acquiredKey"], -1, 15, "indoor acquired key"),
            requiredKey: integer(record["requiredKey"], -1, 15, "indoor required key") }));
    }
    const start = integer(startNode, 0, nodes.length - 1, "indoor start"), goal = integer(goalNode, 0, nodes.length - 1, "indoor goal");
    if (start === goal || nodes[start]!.requiredKey !== -1)
        throw new Error("indoor start and goal are invalid");
    const edges: IndoorMissionEdge[] = [], edgeKeys = new Set<string>(), degree = new Uint8Array(nodes.length);
    const incomingLists = Array.from({ length: nodes.length }, () => [] as number[]);
    const neighborLists = Array.from({ length: nodes.length }, () => [] as number[]);
    for (const value of edgeValues) {
        const record = dataRecord(value, "indoor edge");
        exactKeys(record, ["from", "to"], "indoor edge");
        const from = integer(record["from"], 0, nodes.length - 1, "indoor edge from");
        const to = integer(record["to"], 0, nodes.length - 1, "indoor edge to");
        if (from >= to || edgeKeys.has(`${from}:${to}`))
            throw new Error("indoor edge is cyclic or duplicated");
        edgeKeys.add(`${from}:${to}`);
        degree[from]! += 1;
        degree[to]! += 1;
        if (degree[from]! > 6 || degree[to]! > 6)
            throw new RangeError("indoor node degree exceeds sockets");
        edges.push(Object.freeze({ from, to }));
        incomingLists[to]!.push(from);
        neighborLists[from]!.push(to);
        neighborLists[to]!.push(from);
    }
    const fromStart = reachable(nodes.length, edges, start), toGoal = reachable(nodes.length, edges, goal, -1, true);
    if (fromStart[goal] === 0 || fromStart.some(value => value === 0) || toGoal[start] === 0)
        throw new Error("indoor mission graph is unreachable");
    for (let node = 0; node < nodes.length; node += 1) {
        const key = nodes[node]!.requiredKey;
        if (key < 0)
            continue;
        const acquisitions = nodes.flatMap((entry, index) => entry.acquiredKey === key ? [index] : []);
        if (acquisitions.length !== 1 || reachable(nodes.length, edges, start, acquisitions[0]!)[node] !== 0)
            throw new Error("indoor required key does not dominate its gate");
    }
    const archetypes: IndoorArchetype[] = [], archetypeIds = new Set<string>();
    for (const value of archetypeValues) {
        const record = dataRecord(value, "indoor archetype");
        exactKeys(record, ["id", "capabilities", "socketMask"], "indoor archetype");
        if (typeof record["id"] !== "string" || !durableId.test(record["id"]) || archetypeIds.has(record["id"]))
            throw new RangeError("indoor archetype ID is invalid or duplicated");
        archetypeIds.add(record["id"]);
        archetypes.push(Object.freeze({ id: record["id"], capabilities: integer(record["capabilities"],
        0, 0xffffffff, "indoor archetype capabilities"), socketMask: integer(record["socketMask"], 1, 63, "indoor socket mask") }));
    }
    for (let node = 0; node < nodes.length; node += 1)
        if (!archetypes.some(entry => (entry.capabilities & nodes[node]!.requiredCapabilities) === nodes[node]!.requiredCapabilities
            && popcount6(entry.socketMask) >= degree[node]!))
            throw new Error("indoor node archetype domain is empty");
    const overrides: IndoorGenerationOverride[] = [], overrideNodes = new Set<string>();
    for (const value of overrideValues) {
        const record = dataRecord(value, "indoor override");
        exactKeys(record, ["nodeId", "archetypeId", "expectedSignature", "x", "y", "z", "orientation"], "indoor override");
        if (typeof record["nodeId"] !== "string" || !durableId.test(record["nodeId"]) || overrideNodes.has(record["nodeId"])
            || typeof record["archetypeId"] !== "string" || !durableId.test(record["archetypeId"])
            || typeof record["expectedSignature"] !== "string" || record["expectedSignature"].length > 192)
            throw new RangeError("indoor override identity is invalid");
        overrideNodes.add(record["nodeId"]);
        overrides.push(Object.freeze({ nodeId: record["nodeId"], archetypeId: record["archetypeId"], expectedSignature: record["expectedSignature"],
            x: integer(record["x"], -32768, 32767, "indoor override x"), y: integer(record["y"], -32768, 32767, "indoor override y"),
            z: integer(record["z"], -32768, 32767, "indoor override z"), orientation: integer(record["orientation"], 0, 3, "indoor override orientation") }));
    }
    const facade = Object.freeze({ kind: "axiom-indoor-generation-recipe" as const });
    recipes.set(facade, { nodes: Object.freeze(nodes), edges: Object.freeze(edges), archetypes: Object.freeze(archetypes),
        overrides: Object.freeze(overrides), start, goal, maximumAttempts: integer(maximumAttempts, 1, 8, "indoor attempts"),
        maximumSearchNodes: integer(maximumSearchNodes, 1, 100000, "indoor search nodes"),
        neighbors: Object.freeze(neighborLists.map(values => new Uint16Array(values))),
        incoming: Object.freeze(incomingLists.map(values => new Uint16Array(values))) });
    return facade;
}
interface Candidate {
    readonly x: number;
    readonly y: number;
    readonly z: number;
    readonly archetype: number;
    readonly orientation: number;
    readonly order: number;
}
function directionBetween(ax: number, ay: number, az: number, bx: number, by: number, bz: number): number {
    const dx = bx - ax, dy = by - ay, dz = bz - az;
    for (let direction = 0; direction < 6; direction += 1) {
        const delta = directions[direction]!;
        if (dx === delta[0] && dy === delta[1] && dz === delta[2])
            return direction;
    }
    return -1;
}
function publishResult(recipe: IndoorGenerationRecipe, status: "solved"
| "exhausted", attempt: number, searchNodes: number, x: Int32Array, y: Int32Array, z: Int32Array, archetypes: Uint16Array, orientations: Uint8Array,
edgeDirections: Uint8Array, parents: Int16Array, acquiredKeys: Uint16Array, conflicts: readonly IndoorGenerationConflict[]): IndoorGenerationResult {
    const result = Object.freeze({ status, attempt, searchNodes, x, y, z, archetypes, orientations,
        edgeDirections, parents, acquiredKeys, conflicts: Object.freeze([...conflicts]) });
    results.set(result, { recipe, hash: layoutHash(result) });
    return result;
}
function resolveOverrides(state: RecipeState): {
    readonly forcedArchetype: Int16Array;
    readonly forcedPosition: Int32Array;
    readonly forcedOrientation: Int8Array;
    readonly conflicts: readonly IndoorGenerationConflict[];
} {
    const count = state.nodes.length, forcedArchetype = new Int16Array(count), forcedPosition = new Int32Array(count * 3);
    const forcedOrientation = new Int8Array(count), conflicts: IndoorGenerationConflict[] = [];
    forcedArchetype.fill(-1);
    forcedOrientation.fill(-1);
    const occupied = new Map<string, number>();
    for (const override of state.overrides) {
        const node = state.nodes.findIndex(value => value.id === override.nodeId);
        const archetype = state.archetypes.findIndex(value => value.id === override.archetypeId);
        if (node < 0) {
            conflicts.push(Object.freeze({ nodeId: override.nodeId, reason: "missing-node" }));
            continue;
        }
        if (archetype < 0 || override.expectedSignature !== `${override.archetypeId}:${state.archetypes[archetype]!.socketMask}`) {
            conflicts.push(Object.freeze({ nodeId: override.nodeId, reason: "signature-mismatch" }));
            continue;
        }
        const key = `${override.x}:${override.y}:${override.z}`, prior = occupied.get(key);
        if (prior !== undefined) {
            conflicts.push(Object.freeze({ nodeId: override.nodeId, reason: "occupancy-conflict" }));
            const priorId = state.nodes[prior]!.id;
            if (!conflicts.some(value => value.nodeId === priorId && value.reason === "occupancy-conflict"))
                conflicts.push(Object.freeze({ nodeId: priorId, reason: "occupancy-conflict" }));
            forcedArchetype[prior] = -1;
            forcedOrientation[prior] = -1;
            occupied.delete(key);
            continue;
        }
        occupied.set(key, node);
        forcedArchetype[node] = archetype;
        forcedOrientation[node] = override.orientation;
        forcedPosition[node * 3] = override.x;
        forcedPosition[node * 3 + 1] = override.y;
        forcedPosition[node * 3 + 2] = override.z;
    }
    conflicts.sort((left, right) => left.nodeId === right.nodeId ? left.reason.localeCompare(right.reason) : left.nodeId.localeCompare(right.nodeId));
    return { forcedArchetype, forcedPosition, forcedOrientation, conflicts: Object.freeze(conflicts) };
}
/** AX-GEN-002 */
export function generateIndoorLayout(recipe: IndoorGenerationRecipe, seed: number): IndoorGenerationResult {
    const state = requireRecipe(recipe), normalizedSeed = integer(seed, 0, 0xffffffff, "indoor seed"), overrideState = resolveOverrides(state);
    const count = state.nodes.length;
    let searchNodes = 0;
    for (let attempt = 0; attempt < state.maximumAttempts && searchNodes < state.maximumSearchNodes; attempt += 1) {
        const x = new Int32Array(count), y = new Int32Array(count), z = new Int32Array(count), placed = new Uint8Array(count);
        const archetypes = new Uint16Array(count), orientations = new Uint8Array(count);
        archetypes.fill(0xffff);
        const occupancy = new Map<string, number>();
        const solve = (placedCount: number): boolean => {
            if (placedCount === count)
                return true;
            let selected = -1, selectedPlacedNeighbors = -1, selectedDegree = -1;
            for (let node = 0; node < count; node += 1)
                if (placed[node] === 0) {
                    let placedNeighbors = 0;
                    for (const neighbor of state.neighbors[node]!)
                        if (placed[neighbor] !== 0)
                            placedNeighbors += 1;
                    const degree = state.neighbors[node]!.length;
                    if ((placedCount === 0 && node === state.start) || placedCount > 0 && placedNeighbors > 0
                        && (placedNeighbors > selectedPlacedNeighbors || placedNeighbors === selectedPlacedNeighbors && degree > selectedDegree
                            || placedNeighbors === selectedPlacedNeighbors && degree === selectedDegree
                                && (selected < 0 || state.nodes[node]!.id < state.nodes[selected]!.id))) {
                        selected = node;
                        selectedPlacedNeighbors = placedNeighbors;
                        selectedDegree = degree;
                    }
                }
            if (selected < 0)
                return false;
            const positions = new Map<string, readonly [
                number,
                number,
                number
            ]>(), forced = overrideState.forcedArchetype[selected]! >= 0;
            if (forced) {
                const base = selected * 3, px = overrideState.forcedPosition[base]!, py = overrideState.forcedPosition[base + 1]!;
                const pz = overrideState.forcedPosition[base + 2]!;
                positions.set(`${px}:${py}:${pz}`, [px, py, pz]);
            }
            else if (placedCount === 0)
                positions.set("0:0:0", [0, 0, 0]);
            else
                for (const neighbor of state.neighbors[selected]!)
                    if (placed[neighbor] !== 0)
                        for (const delta of directions) {
                            const px = x[neighbor]! + delta[0]!, py = y[neighbor]! + delta[1]!, pz = z[neighbor]! + delta[2]!;
                            positions.set(`${px}:${py}:${pz}`, [px, py, pz]);
                        }
            const candidates: Candidate[] = [];
            for (const position of positions.values())
                for (let archetype = 0; archetype < state.archetypes.length; archetype += 1) {
                    if (forced && archetype !== overrideState.forcedArchetype[selected])
                        continue;
                    const source = state.archetypes[archetype]!, node = state.nodes[selected]!;
                    if ((source.capabilities & node.requiredCapabilities) !== node.requiredCapabilities
                        || popcount6(source.socketMask) < state.neighbors[selected]!.length)
                        continue;
                    for (let orientation = 0; orientation < 4; orientation += 1) {
                        if (forced && orientation !== overrideState.forcedOrientation[selected])
                            continue;
                        if (occupancy.has(`${position[0]}:${position[1]}:${position[2]}`))
                            continue;
                        let compatible = true;
                        for (const neighbor of state.neighbors[selected]!)
                            if (placed[neighbor] !== 0) {
                                const direction = directionBetween(position[0], position[1], position[2], x[neighbor]!, y[neighbor]!, z[neighbor]!);
                                if (direction < 0 || !hasSocket(source.socketMask, direction, orientation)
                                    || !hasSocket(state.archetypes[archetypes[neighbor]!]!.socketMask, opposite[direction]!, orientations[neighbor]!)) {
                                    compatible = false;
                                    break;
                                }
                            }
                        if (compatible)
                            candidates.push({ x: position[0], y: position[1], z: position[2], archetype, orientation,
                                order: mix32(normalizedSeed ^ Math.imul(attempt + 1, 0x9e3779b9) ^ Math.imul(selected + 1, 0x85ebca6b)
                                    ^ Math.imul(archetype + 1, 0xc2b2ae35) ^ orientation ^ position[0] ^ position[1] << 8 ^ position[2] << 16) });
                    }
                }
            candidates.sort((left, right) => left.order - right.order || left.archetype - right.archetype
                || left.orientation - right.orientation || left.x - right.x || left.y - right.y || left.z - right.z);
            for (const candidate of candidates) {
                searchNodes += 1;
                if (searchNodes > state.maximumSearchNodes)
                    return false;
                placed[selected] = 1;
                x[selected] = candidate.x;
                y[selected] = candidate.y;
                z[selected] = candidate.z;
                archetypes[selected] = candidate.archetype;
                orientations[selected] = candidate.orientation;
                const key = `${candidate.x}:${candidate.y}:${candidate.z}`;
                occupancy.set(key, selected);
                if (solve(placedCount + 1))
                    return true;
                occupancy.delete(key);
                placed[selected] = 0;
                archetypes[selected] = 0xffff;
            }
            return false;
        };
        if (solve(0)) {
            const edgeDirections = new Uint8Array(state.edges.length), parents = new Int16Array(count), acquiredKeys = new Uint16Array(count);
            parents.fill(-1);
            for (let edge = 0; edge < state.edges.length; edge += 1) {
                const source = state.edges[edge]!;
                edgeDirections[edge] = directionBetween(x[source.from]!, y[source.from]!, z[source.from]!, x[source.to]!, y[source.to]!, z[source.to]!);
            }
            for (let node = 0; node < count; node += 1) {
                const incoming = state.incoming[node]!;
                let mask = incoming.length === 0 ? 0 : 0xffff;
                for (const predecessor of incoming) {
                    mask &= acquiredKeys[predecessor]!;
                    if (parents[node] === -1)
                        parents[node] = predecessor;
                }
                if (state.nodes[node]!.acquiredKey >= 0)
                    mask |= 1 << state.nodes[node]!.acquiredKey;
                acquiredKeys[node] = mask;
            }
            return publishResult(recipe,
            "solved", attempt, searchNodes, x, y, z, archetypes, orientations, edgeDirections, parents, acquiredKeys, overrideState.conflicts);
        }
    }
    return publishResult(recipe, "exhausted", Math.min(state.maximumAttempts, 8), searchNodes, new Int32Array(0), new Int32Array(0),
    new Int32Array(0), new Uint16Array(0), new Uint8Array(0), new Uint8Array(0), new Int16Array(0), new Uint16Array(0), overrideState.conflicts);
}
/** AX-GEN-003 */
export function verifyIndoorLayout(recipe: IndoorGenerationRecipe, result: IndoorGenerationResult): boolean {
    const state = requireRecipe(recipe);
    if (typeof result !== "object" || result === null || !Object.isFrozen(result) || results.get(result)?.recipe !== recipe)
        throw new TypeError("indoor generation result is foreign");
    if (results.get(result)!.hash !== layoutHash(result))
        throw new Error("indoor generation result was mutated");
    if (result.status === "exhausted") {
        if (result.x.length !== 0 || result.y.length !== 0 || result.z.length !== 0 || result.archetypes.length !== 0
            || result.orientations.length !== 0 || result.edgeDirections.length !== 0 || result.parents.length !== 0
            || result.acquiredKeys.length !== 0)
            throw new Error("exhausted indoor result published partial layout");
        return false;
    }
    const count = state.nodes.length;
    if (result.x.length !== count || result.y.length !== count || result.z.length !== count || result.archetypes.length !== count
        || result.orientations.length !== count || result.edgeDirections.length !== state.edges.length || result.parents.length !== count
        || result.acquiredKeys.length !== count)
        return false;
    const occupied = new Set<string>();
    for (let node = 0; node < count; node += 1) {
        const key = `${result.x[node]}:${result.y[node]}:${result.z[node]}`;
        if (occupied.has(key) || result.archetypes[node]! >= state.archetypes.length || result.orientations[node]! > 3)
            return false;
        occupied.add(key);
        const archetype = state.archetypes[result.archetypes[node]!]!;
        if ((archetype.capabilities & state.nodes[node]!.requiredCapabilities) !== state.nodes[node]!.requiredCapabilities)
            return false;
        if (Math.abs(result.x[node]!) > 32768 || Math.abs(result.y[node]!) > 32768 || Math.abs(result.z[node]!) > 32768)
            return false;
    }
    for (let edge = 0; edge < state.edges.length; edge += 1) {
        const connection = state.edges[edge]!, direction = directionBetween(result.x[connection
            .from]!, result.y[connection.from]!, result.z[connection.from]!, result.x[connection.to]!, result.y[connection.to]!, result.z[connection.to]!);
        if (direction < 0 || result.edgeDirections[edge] !== direction
            || !hasSocket(state.archetypes[result.archetypes[connection.from]!]!.socketMask, direction, result.orientations[connection.from]!)
            || !hasSocket(state.archetypes[result.archetypes[connection.to]!]!.socketMask, opposite[direction]!, result.orientations[connection.to]!))
            return false;
    }
    for (let node = 0; node < count; node += 1) {
        const incoming = state.incoming[node]!;
        if (node !== state.start && (result.parents[node]! < 0 || !incoming.includes(result.parents[node]!)))
            return false;
        let mask = incoming.length === 0 ? 0 : 0xffff;
        for (const predecessor of incoming)
            mask &= result.acquiredKeys[predecessor]!;
        if (state.nodes[node]!.requiredKey >= 0 && (mask & 1 << state.nodes[node]!.requiredKey) === 0)
            return false;
        if (state.nodes[node]!.acquiredKey >= 0)
            mask |= 1 << state.nodes[node]!.acquiredKey;
        if (result.acquiredKeys[node] !== mask)
            return false;
    }
    return true;
}
function portalVertices(cx: number, cy: number, cz: number, direction: number): readonly (readonly [
    number,
    number,
    number
])[] {
    const halfWidth = 1, halfHeight = 1.5, halfHatch = 1;
    if (direction === 0 || direction === 1) {
        const x = cx + (direction === 0 ? 4 : -4);
        return Object.freeze([Object.freeze([x, cy - halfHeight, cz - halfWidth]) as readonly [
                number,
                number,
                number
            ],
            Object.freeze([x, cy + halfHeight, cz - halfWidth]) as readonly [
                number,
                number,
                number
            ],
            Object.freeze([x, cy + halfHeight, cz + halfWidth]) as readonly [
                number,
                number,
                number
            ],
            Object.freeze([x, cy - halfHeight, cz + halfWidth]) as readonly [
                number,
                number,
                number
            ]]);
    }
    if (direction === 4 || direction === 5) {
        const z = cz + (direction === 4 ? 4 : -4);
        return Object.freeze([Object.freeze([cx - halfWidth, cy - halfHeight, z]) as readonly [
                number,
                number,
                number
            ],
            Object.freeze([cx + halfWidth, cy - halfHeight, z]) as readonly [
                number,
                number,
                number
            ],
            Object.freeze([cx + halfWidth, cy + halfHeight, z]) as readonly [
                number,
                number,
                number
            ],
            Object.freeze([cx - halfWidth, cy + halfHeight, z]) as readonly [
                number,
                number,
                number
            ]]);
    }
    const y = cy + (direction === 2 ? 2 : -2);
    return Object.freeze([Object.freeze([cx - halfHatch, y, cz - halfHatch]) as readonly [
            number,
            number,
            number
        ],
        Object.freeze([cx - halfHatch, y, cz + halfHatch]) as readonly [
            number,
            number,
            number
        ],
        Object.freeze([cx + halfHatch, y, cz + halfHatch]) as readonly [
            number,
            number,
            number
        ],
        Object.freeze([cx + halfHatch, y, cz - halfHatch]) as readonly [
            number,
            number,
            number
        ]]);
}
function hashScenePlan(rooms: readonly IndoorRoomPlacement[],
portals: readonly PortalVisibilitySource[], navigation: readonly IndoorNavigationIntent[], bounds: Float64Array, sourceHash: number): number {
    let hash = sourceHash >>> 0;
    const add = (value: number) => { hash = Math.imul(hash ^ value, 16777619) >>> 0; };
    for (const room of rooms) {
        for (const character of `${room.provenance}:${room.prefabId}`)
            add(character.charCodeAt(0));
        for (const value of room.translation)
            add(Math.fround(value) * 1000);
        add(room.orientation);
        add(room.room);
        add(room.capabilities);
    }
    for (const portal of portals) {
        add(portal.from);
        add(portal.to);
        add(portal.open ? 1 : 0);
        for (const vertex of portal.vertices)
            for (const value of vertex)
                add(Math.fround(value) * 1000);
    }
    for (const link of navigation) {
        add(link.from);
        add(link.to);
        add(link.requiredKey);
        add(link.cost * 1000);
    }
    for (const value of bounds)
        add(Math.fround(value) * 1000);
    return hash;
}
function requireScenePlan(plan: IndoorScenePlan): ScenePlanState {
    if (typeof plan !== "object" || plan === null || !Object.isFrozen(plan))
        throw new TypeError("indoor scene plan is foreign");
    const state = scenePlans.get(plan);
    if (state === undefined)
        throw new TypeError("indoor scene plan is foreign");
    if (state.closed)
        throw new Error("indoor scene plan is closed");
    return state;
}
function copyScenePlanState(state: ScenePlanState): IndoorScenePlanSnapshot {
    const rooms = Object.freeze(state.rooms.map(room => Object.freeze({ ...room,
        translation: Object.freeze([...room.translation]) as readonly [
            number,
            number,
            number
        ] })));
    const portals = Object.freeze(state.portals.map(portal => Object.freeze({ ...portal,
        vertices: Object.freeze(portal.vertices.map(vertex => Object.freeze([...vertex]) as readonly [
            number,
            number,
            number
        ])) })));
    const navigation = Object.freeze(state.navigation.map(link => Object.freeze({ ...link })));
    const conflicts = Object.freeze(state.conflicts.map(conflict => Object.freeze({ ...conflict })));
    return Object.freeze({ planHash: state.planHash, rooms, portals, navigation, roomBounds: state.bounds.slice(), conflicts });
}
function hashAssignedPlan(plan: IndoorAssignedScenePlan): number {
    let hash = plan.planHash >>> 0;
    const add = (value: number) => { hash = Math.imul(hash ^ value, 16777619) >>> 0; };
    const addText = (value: string) => {
        for (const character of value)
            add(character.charCodeAt(0));
    };
    for (const room of plan.rooms) {
        addText(room.provenance);
        addText(room.entityId);
        addText(room.archetypeId);
        addText(room.prefabId);
        for (const value of room.translation)
            add(Math.fround(value) * 1000);
        add(room.orientation);
        add(room.room);
        add(room.capabilities);
    }
    for (const portal of plan.portals) {
        add(portal.from);
        add(portal.to);
        add(portal.open ? 1 : 0);
        for (const vertex of portal.vertices)
            for (const value of vertex)
                add(Math.fround(value) * 1000);
    }
    for (const link of plan.navigation) {
        add(link.from);
        add(link.to);
        add(link.requiredKey);
        add(link.cost * 1000);
    }
    for (const value of plan.roomBounds)
        add(Math.fround(value) * 1000);
    for (const assignment of plan.roomAssignments) {
        addText(assignment.entityId);
        add(assignment.room);
    }
    for (const conflict of plan.conflicts)
        addText(JSON.stringify(conflict));
    return hash;
}
/** AX-GEN-004 */
export function createIndoorScenePlan(recipe:
IndoorGenerationRecipe, result: IndoorGenerationResult, archetypePrefabsInput: readonly IndoorArchetypePrefab[]): IndoorScenePlan {
    const recipeState = requireRecipe(recipe);
    if (!verifyIndoorLayout(recipe, result))
        throw new Error("indoor layout is not solved and verified");
    const mappings = dataArray(archetypePrefabsInput, 256, "indoor archetype prefab mapping");
    if (mappings.length !== recipeState.archetypes.length)
        throw new RangeError("indoor archetype prefab mapping is incomplete");
    const prefabIds = new Array<string>(mappings.length), seenPrefabs = new Set<string>();
    for (let index = 0; index < mappings.length; index += 1) {
        const record = dataRecord(mappings[index], "indoor archetype prefab mapping");
        exactKeys(record, ["archetypeId", "prefabId"], "indoor archetype prefab mapping");
        if (record["archetypeId"] !== recipeState.archetypes[index]!.id || typeof record["prefabId"] !== "string"
            || !prefabIdPattern.test(record["prefabId"]) || seenPrefabs.has(`${record["archetypeId"]}:${record["prefabId"]}`))
            throw new RangeError("indoor archetype prefab mapping is invalid");
        seenPrefabs.add(`${record["archetypeId"]}:${record["prefabId"]}`);
        prefabIds[index] = record["prefabId"];
    }
    const rooms: IndoorRoomPlacement[] = [], bounds = new Float64Array(recipeState.nodes.length * 6);
    for (let room = 0; room < recipeState.nodes.length; room += 1) {
        const archetype = recipeState.archetypes[result.archetypes[room]!]!, cx = result.x[room]! * 8;
        const cy = result.y[room]! * 4, cz = result.z[room]! * 8;
        if (![cx, cy, cz].every(value => Number.isSafeInteger(value) && Math.abs(value) <= 262144))
            throw new RangeError("indoor room metre conversion is unsafe");
        rooms.push(Object.freeze({ provenance: `generated.${recipeState.nodes[room]!.id}.${archetype.id}.${result.attempt}`,
            archetypeId: archetype.id, prefabId: prefabIds[result.archetypes[room]!]!,
            translation: Object.freeze([cx, cy, cz]) as readonly [
                number,
                number,
                number
            ],
            orientation: result.orientations[room]!, room, capabilities: archetype.capabilities }));
        bounds.set([cx - 3.95, cy - 1.95, cz - 3.95, cx + 3.95, cy + 1.95, cz + 3.95], room * 6);
    }
    const portals: PortalVisibilitySource[] = [], navigation: IndoorNavigationIntent[] = [];
    for (let edge = 0; edge < recipeState.edges.length; edge += 1) {
        const connection = recipeState.edges[edge]!, direction = result.edgeDirections[edge]!;
        const vertices = portalVertices(rooms[connection
            .from]!.translation[0], rooms[connection.from]!.translation[1], rooms[connection.from]!.translation[2], direction);
        portals.push(Object.freeze({ from: connection.from, to: connection.to, open: true, vertices }));
        portals.push(Object.freeze({ from: connection.to, to: connection.from, open: true, vertices: Object.freeze([...vertices].reverse()) }));
        navigation.push(Object.freeze({ from: connection.from, to: connection.to,
            requiredKey: recipeState.nodes[connection.to]!.requiredKey, cost: direction === 2 || direction === 3 ? 4 : 8 }));
    }
    createPortalVisibilityGraph(rooms.length, Object.freeze(portals));
    const frozenRooms = Object.freeze(rooms), frozenPortals = Object.freeze(portals), frozenNavigation = Object.freeze(navigation);
    const planHash = hashScenePlan(frozenRooms, frozenPortals, frozenNavigation, bounds, results.get(result)!.hash);
    const state: ScenePlanState = { rooms: frozenRooms, portals: frozenPortals, navigation: frozenNavigation,
        bounds, conflicts: result.conflicts, planHash, closed: false };
    let facade: IndoorScenePlan;
    facade = Object.freeze(Object.defineProperties({}, { kind: { enumerable: true, value: "axiom-indoor-scene-plan" },
        roomCount: { enumerable: true, get: () => state.closed ? 0 : state.rooms.length },
        planHash: { enumerable: true, get: () => state.closed ? 0 : state.planHash },
        closed: { enumerable: true, get: () => state.closed } })) as IndoorScenePlan;
    scenePlans.set(facade, state);
    return facade;
}
/** AX-GEN-005 */
export function assignIndoorSceneEntityIds(plan: IndoorScenePlan, assignmentsInput: readonly IndoorProvenanceEntityAssignment[]): IndoorAssignedScenePlan {
    const state = requireScenePlan(plan), assignments = dataArray(assignmentsInput, 128, "indoor entity assignments");
    if (assignments.length !== state.rooms.length)
        throw new RangeError("indoor entity assignments are incomplete");
    const entityIds = new Set<string>(), rooms: IndoorAssignedRoomPlacement[] = [], roomAssignments: PortalEntityRoomAssignment[] = [];
    for (let room = 0; room < assignments.length; room += 1) {
        const record = dataRecord(assignments[room], "indoor entity assignment");
        exactKeys(record, ["provenance", "entityId"], "indoor entity assignment");
        if (record["provenance"] !== state.rooms[room]!.provenance || typeof record["entityId"] !== "string"
            || !entityIdPattern.test(record["entityId"]) || entityIds.has(record["entityId"]))
            throw new RangeError("indoor entity assignment is invalid");
        entityIds.add(record["entityId"]);
        rooms.push(Object.freeze({ ...state.rooms[room]!, entityId: record["entityId"] }));
        roomAssignments.push(Object.freeze({ entityId: record["entityId"], room }));
    }
    const portals = Object.freeze(state.portals.map(portal => Object.freeze({ ...portal,
        vertices: Object.freeze(portal.vertices.map(vertex => Object.freeze([...vertex]) as readonly [
            number,
            number,
            number
        ])) })));
    const navigation = Object.freeze(state.navigation.map(link => Object.freeze({ ...link })));
    const conflicts = Object.freeze(state.conflicts.map(conflict => Object.freeze({ ...conflict })));
    const assigned = Object.freeze({ planHash: state.planHash, rooms: Object.freeze(rooms), portals, navigation,
        roomBounds: state.bounds.slice(), roomAssignments: Object.freeze(roomAssignments), conflicts });
    assignedPlans.set(assigned, hashAssignedPlan(assigned));
    return assigned;
}
/** AX-GEN-032 */
export function assignEditedIndoorScenePlan(source: IndoorAssignedScenePlan, edited: IndoorScenePlanSnapshot): IndoorAssignedScenePlan {
    const sourceHash = assignedPlans.get(source);
    if (sourceHash === undefined || !Object.isFrozen(source) || sourceHash !== hashAssignedPlan(source)
        || typeof edited !== "object" || edited === null || !Object.isFrozen(edited)
        || !Array.isArray(edited.rooms) || !Object.isFrozen(edited.rooms) || edited.rooms.length !== source.rooms.length
        || !Array.isArray(edited.portals) || !Object.isFrozen(edited.portals)
        || !Array.isArray(edited.navigation) || !Object.isFrozen(edited.navigation)
        || !(edited.roomBounds instanceof Float64Array) || edited.roomBounds.length !== edited.rooms.length * 6)
        throw new TypeError("edited indoor scene plan is invalid or unauthenticated");
    let planHash = 2166136261;
    const rooms = edited.rooms.map((room, index) => {
        const prior = source.rooms[index]!;
        if (!Object.isFrozen(room) || room.provenance !== prior.provenance || room.room !== prior.room
            || room.archetypeId !== prior.archetypeId || room.prefabId !== prior.prefabId
            || !Array.isArray(room.translation) || !Object.isFrozen(room.translation) || room.translation.length !== 3
            || room.translation.some((value: number) => !Number.isFinite(value) || Math.abs(value) > 100000))
            throw new RangeError("edited indoor room identity or translation is invalid");
        for (const value of room.translation)
            planHash = Math.imul(planHash ^ Math.round(value * 1000), 16777619) >>> 0;
        return Object.freeze({ ...room, translation: Object.freeze([...room.translation]) as readonly [
                number,
                number,
                number
            ],
            entityId: prior.entityId });
    });
    const portals = Object.freeze(edited.portals.map(portal => Object.freeze({ ...portal,
        vertices: Object.freeze(portal.vertices.map((vertex: readonly number[]) => Object.freeze([...vertex]) as readonly [
            number,
            number,
            number
        ])) })));
    const navigation = Object.freeze(edited.navigation.map(link => Object.freeze({ ...link })));
    const conflicts = Object.freeze(edited.conflicts.map(conflict => Object.freeze({ ...conflict })));
    const assigned = Object.freeze({ planHash, rooms: Object.freeze(rooms), portals, navigation,
        roomBounds: edited.roomBounds.slice(), roomAssignments: source.roomAssignments, conflicts });
    assignedPlans.set(assigned, hashAssignedPlan(assigned));
    return assigned;
}
/** AX-GEN-007 */
export function readIndoorScenePlanSnapshot(plan: IndoorScenePlan): IndoorScenePlanSnapshot {
    return copyScenePlanState(requireScenePlan(plan));
}
function freezeEditGraph(value: unknown): unknown {
    if (typeof value !== "object" || value === null || Object.isFrozen(value))
        return value;
    for (const child of Object.values(value))
        freezeEditGraph(child);
    return Object.freeze(value);
}
function cloneEditValue<T>(value: T): T {
    const text = canonicalizeProjectValue(value, canonicalLimits);
    return freezeEditGraph(decodeCanonicalProjectValue(new TextEncoder().encode(text), canonicalLimits)) as T;
}
function requireProjectEdit(edit: IndoorSceneProjectEdit): ProjectEditState {
    if (typeof edit !== "object" || edit === null || !Object.isFrozen(edit))
        throw new TypeError("indoor project edit is foreign");
    const state = projectEdits.get(edit);
    if (state === undefined)
        throw new TypeError("indoor project edit is foreign");
    if (state.closed || state.before === null || state.after === null || state.command === null)
        throw new Error("indoor project edit is closed");
    return state;
}
function createIndoorProjectEditOwner(before: ProjectEnvelopeV1, after: ProjectEnvelopeV1, command: ProjectCommandRecord): IndoorSceneProjectEdit {
    const state: ProjectEditState = { before, after, command, closed: false };
    let facade: IndoorSceneProjectEdit;
    facade = Object.freeze(Object.defineProperties({}, { baseRevision: { enumerable: true,
            get: () => state.closed || state.before === null ? 0 : state.before.revision }, resultRevision: { enumerable: true,
            get: () => state.closed || state.after === null ? 0 : state.after.revision },
        closed: { enumerable: true, get: () => state.closed } })) as IndoorSceneProjectEdit;
    projectEdits.set(facade, state);
    return facade;
}
function requirePrefabSceneInstantiation(owner: IndoorPrefabSceneInstantiation): PrefabSceneState {
    if (typeof owner !== "object" || owner === null || !Object.isFrozen(owner))
        throw new TypeError("indoor prefab scene instantiation is foreign");
    const state = prefabScenes.get(owner);
    if (state === undefined)
        throw new TypeError("indoor prefab scene instantiation is foreign");
    if (state.closed)
        throw new Error("indoor prefab scene instantiation is closed");
    return state;
}
function createBlockoutCubePrimitive(): ScenePrimitive {
    const faces = [
        [[1, 0, 0], [[1, -1, -1], [1, 1, -1], [1, 1, 1], [1, -1, 1]]],
        [[-1, 0, 0], [[-1, -1, 1], [-1, 1, 1], [-1, 1, -1], [-1, -1, -1]]],
        [[0, 1, 0], [[-1, 1, -1], [-1, 1, 1], [1, 1, 1], [1, 1, -1]]],
        [[0, -1, 0], [[-1, -1, 1], [-1, -1, -1], [1, -1, -1], [1, -1, 1]]],
        [[0, 0, 1], [[1, -1, 1], [1, 1, 1], [-1, 1, 1], [-1, -1, 1]]],
        [[0, 0, -1], [[-1, -1, -1], [-1, 1, -1], [1, 1, -1], [1, -1, -1]]],
    ] as const;
    const vertices = new Float32Array(24 * 8), indices = new Uint16Array(36);
    const uvs = [[0, 0], [0, 1], [1, 1], [1, 0]] as const;
    for (let face = 0; face < faces.length; face += 1) {
        const [normal, corners] = faces[face]!;
        for (let corner = 0; corner < 4; corner += 1) {
            const offset = (face * 4 + corner) * 8;
            vertices.set(corners[corner]!, offset);
            vertices.set(normal, offset + 3);
            vertices.set(uvs[corner]!, offset + 6);
        }
        const vertex = face * 4, index = face * 6;
        indices.set([vertex, vertex + 1, vertex + 2, vertex, vertex + 2, vertex + 3], index);
    }
    for (let vertex = 0; vertex < 24; vertex += 1) {
        const offset = vertex * 8;
        vertices[offset] = Math.fround(vertices[offset]! * 3.9);
        vertices[offset + 1] = Math.fround(vertices[offset + 1]! * 1.9);
        vertices[offset + 2] = Math.fround(vertices[offset + 2]! * 3.9);
    }
    return Object.freeze({ vertices, indices, material: 0, boundingCenter: new Float32Array(3),
        boundingRadius: Math.hypot(3.9, 1.9, 3.9) });
}
/** AX-GEN-008 */
export async function createIndoorSceneProjectEdit(project: ProjectEnvelopeV1, assigned:
IndoorAssignedScenePlan, sceneId: string, sceneName: string, commandId: string, sha256Adapter: ProjectSha256Adapter): Promise<IndoorSceneProjectEdit> {
    const assignedHash = assignedPlans.get(assigned);
    if (assignedHash === undefined || !Object.isFrozen(assigned) || assignedHash !== hashAssignedPlan(assigned))
        throw new TypeError("assigned indoor scene plan is foreign or mutated");
    if (!uuidV7Pattern.test(sceneId) || !uuidV7Pattern.test(commandId) || sceneId === commandId || typeof sha256Adapter !== "function")
        throw new TypeError("indoor project edit identity or adapter is invalid");
    const before = validateProjectEnvelope(project);
    if (before.revision === Number.MAX_SAFE_INTEGER)
        throw new RangeError("indoor project revision is exhausted");
    const existingIds = new Set<string>();
    for (const section of [before.worlds, before.assets, before.scenes, before.gameplay, before.data])
        for (const entry of section)
            existingIds.add(entry.id);
    if (existingIds.has(sceneId) || existingIds.has(commandId))
        throw new RangeError("indoor project edit identity already exists");
    const sourceKeyToAsset = new Map<string, string>();
    for (const asset of before.assets) {
        if (typeof asset.payload !== "object" || asset.payload === null || Array.isArray(asset.payload))
            continue;
        const sourceKey = (asset.payload as Record<string, unknown>)["sourceKey"];
        if (typeof sourceKey === "string" && prefabIdPattern.test(sourceKey) && !sourceKeyToAsset.has(sourceKey))
            sourceKeyToAsset.set(sourceKey, asset.id);
    }
    const readIds = new Set<string>(), writeIds = new Set<string>([sceneId]), roomPayload = assigned.rooms.map(room => {
        if (!uuidV7Pattern.test(room.entityId) || existingIds.has(room.entityId) || writeIds.has(room.entityId))
            throw new RangeError("indoor room durable identity is invalid or duplicated");
        const assetId = sourceKeyToAsset.get(room.prefabId);
        if (assetId === undefined)
            throw new Error("indoor room prefab asset is missing");
        readIds.add(assetId);
        writeIds.add(room.entityId);
        return { entityId: room.entityId, provenance: room.provenance, prefabSourceKey: room.prefabId,
            translation: [...room.translation], orientation: room.orientation, room: room.room, capabilities: room.capabilities };
    });
    const payload = { generator: "axiom.indoor.v1", planHash: assigned.planHash, rooms: roomPayload,
        portals: assigned.portals.map(portal => ({ from: portal.from, to: portal.to, open: portal.open,
            vertices: portal.vertices.map(vertex => [...vertex]) })), navigation: assigned.navigation.map(link => ({ ...link })),
        roomBounds: Array.from(assigned.roomBounds), roomAssignments: assigned.roomAssignments.map(value => ({ ...value })),
        conflicts: assigned.conflicts.map(value => ({ ...value })) };
    const sceneEntry = { id: sceneId, name: sceneName, kind: "generated-indoor", payload };
    const after = validateProjectEnvelope({ ...before, revision: before.revision + 1,
        scenes: [...before.scenes, sceneEntry] });
    const previousHash = await sha256ProjectBytes(encodeProjectFile(before), sha256Adapter);
    const resultHash = await sha256ProjectBytes(encodeProjectFile(after), sha256Adapter);
    if (assignedPlans.get(assigned) !== assignedHash || hashAssignedPlan(assigned) !== assignedHash)
        throw new Error("assigned indoor scene plan changed during project edit");
    const command = cloneEditValue<ProjectCommandRecord>({ id: commandId, baseRevision: before.revision,
        resultRevision: after.revision, previousHash, resultHash,
        payload: { operation: "add-generated-indoor-scene", scene: sceneEntry },
        inverse: { operation: "remove-generated-indoor-scene", sceneId }, checkpointBarrier: false,
        readIds: [...readIds].sort(), writeIds: [...writeIds].sort() });
    return createIndoorProjectEditOwner(before, after, command);
}
/** AX-GEN-009 */
export function applyIndoorSceneProjectEdit(edit: IndoorSceneProjectEdit, direction: "forward" | "inverse"): ProjectEnvelopeV1 {
    const state = requireProjectEdit(edit);
    if (direction !== "forward" && direction !== "inverse")
        throw new TypeError("indoor project edit direction is invalid");
    return validateProjectEnvelope(direction === "forward" ? state.after! : state.before!);
}
/** AX-GEN-010 */
export function readIndoorSceneProjectCommand(edit: IndoorSceneProjectEdit): ProjectCommandRecord {
    return cloneEditValue(requireProjectEdit(edit).command!);
}
/** AX-GEN-011 */
export function destroyIndoorSceneProjectEdit(edit: IndoorSceneProjectEdit): void {
    if (typeof edit !== "object" || edit === null || !Object.isFrozen(edit))
        throw new TypeError("indoor project edit is foreign");
    const state = projectEdits.get(edit);
    if (state === undefined)
        throw new TypeError("indoor project edit is foreign");
    if (state.closed)
        return;
    state.before = null;
    state.after = null;
    state.command = null;
    state.closed = true;
}
/** AX-GEN-017 */
export async function createIndoorBlockoutProjectEdit(project: ProjectEnvelopeV1, assigned:
IndoorAssignedScenePlan, sceneId: string, sceneName: string, commandId: string, sha256Adapter: ProjectSha256Adapter): Promise<IndoorSceneProjectEdit> {
    const assignedHash = assignedPlans.get(assigned);
    if (assignedHash === undefined || !Object.isFrozen(assigned) || assignedHash !== hashAssignedPlan(assigned))
        throw new TypeError("assigned indoor scene plan is foreign or mutated");
    if (!uuidV7Pattern.test(sceneId) || !uuidV7Pattern.test(commandId) || sceneId === commandId || typeof sha256Adapter !== "function")
        throw new TypeError("indoor blockout project edit identity or adapter is invalid");
    const before = validateProjectEnvelope(project);
    if (before.revision === Number.MAX_SAFE_INTEGER)
        throw new RangeError("indoor blockout project revision is exhausted");
    const existingIds = new Set<string>();
    for (const section of [before.worlds, before.assets, before.scenes, before.gameplay, before.data])
        for (const entry of section)
            existingIds.add(entry.id);
    if (existingIds.has(sceneId) || existingIds.has(commandId))
        throw new RangeError("indoor blockout project identity already exists");
    const writeIds = new Set<string>([sceneId]), roomPayload = assigned.rooms.map(room => {
        if (!uuidV7Pattern.test(room.entityId) || existingIds.has(room.entityId) || writeIds.has(room.entityId))
            throw new RangeError("indoor blockout room durable identity is invalid or duplicated");
        writeIds.add(room.entityId);
        return { entityId: room.entityId, provenance: room.provenance, prefabSourceKey: room.prefabId,
            translation: [...room.translation], orientation: room.orientation, room: room.room, capabilities: room.capabilities };
    });
    const payload = { generator: "axiom.indoor.blockout.v1", planHash: assigned.planHash, rooms: roomPayload,
        portals: assigned.portals.map(portal => ({ from: portal.from, to: portal.to, open: portal.open,
            vertices: portal.vertices.map(vertex => [...vertex]) })), navigation: assigned.navigation.map(link => ({ ...link })),
        roomBounds: Array.from(assigned.roomBounds), roomAssignments: assigned.roomAssignments.map(value => ({ ...value })),
        conflicts: assigned.conflicts.map(value => ({ ...value })) };
    const sceneEntry = { id: sceneId, name: sceneName, kind: "generated-indoor-blockout", payload };
    const after = validateProjectEnvelope({ ...before, revision: before.revision + 1, scenes: [...before.scenes, sceneEntry] });
    const previousHash = await sha256ProjectBytes(encodeProjectFile(before), sha256Adapter);
    const resultHash = await sha256ProjectBytes(encodeProjectFile(after), sha256Adapter);
    if (assignedPlans.get(assigned) !== assignedHash || hashAssignedPlan(assigned) !== assignedHash)
        throw new Error("assigned indoor scene plan changed during blockout project edit");
    const command = cloneEditValue<ProjectCommandRecord>({ id: commandId, baseRevision: before.revision,
        resultRevision: after.revision, previousHash, resultHash,
        payload: { operation: "add-generated-indoor-blockout-scene", scene: sceneEntry },
        inverse: { operation: "remove-generated-indoor-blockout-scene", sceneId }, checkpointBarrier: false,
        readIds: [], writeIds: [...writeIds].sort() });
    return createIndoorProjectEditOwner(before, after, command);
}
function validateIndoorPrefabOverrides(overridesInput: readonly IndoorPrefabInstanceOverride[], assigned: IndoorAssignedScenePlan, plans: ReadonlyMap<string, {
    plan: NestedPrefabPlan;
    occurrences: ReturnType<typeof readNestedPrefabPlanSnapshot>;
}>): readonly IndoorPrefabInstanceOverride[] {
    const inputs = dataArray(overridesInput, 400000, "indoor prefab overrides"), rows: IndoorPrefabInstanceOverride[] = [];
    const roomDomains = new Map<string, ReadonlySet<string>>();
    for (const room of assigned.rooms) {
        const bound = plans.get(room.prefabId);
        if (bound === undefined)
            throw new RangeError("indoor prefab binding is missing");
        roomDomains.set(room.provenance, new Set(bound.occurrences.map(value => value.key)));
    }
    let prior = "";
    for (const input of inputs) {
        const row = dataRecord(input, "indoor prefab override");
        exactKeys(row, ["provenance", "key", "field", "value"], "indoor prefab override");
        const provenance = row["provenance"], key = row["key"], field = row["field"], value = row["value"];
        if (typeof provenance !== "string" || typeof key !== "string" || typeof field !== "string"
            || !["componentMask", "translation.x", "translation.y", "translation.z"].includes(field)
            || typeof value !== "number" || !Number.isFinite(value) || !roomDomains.get(provenance)?.has(key))
            throw new RangeError("indoor prefab override domain is invalid");
        const order = `${provenance}:${key}:${field}`;
        if (order <= prior || field === "componentMask" && (!Number.isSafeInteger(value) || value < 0 || value > 0xffffff)
            || field !== "componentMask" && (value < -100000 || value > 100000))
            throw new RangeError("indoor prefab override order or value is invalid");
        prior = order;
        rows.push(Object.freeze({ provenance, key,
            field: field as IndoorPrefabInstanceOverride["field"], value }));
    }
    return Object.freeze(rows);
}
function compileIndoorPrefabScene(assigned: IndoorAssignedScenePlan, bindingsInput: readonly IndoorPrefabPlanBinding[],
mappingsInput: readonly IndoorPrefabEntityMapping[], overridesInput: readonly IndoorPrefabInstanceOverride[]): IndoorPrefabSceneInstantiation {
    const assignedHash = assignedPlans.get(assigned);
    if (assignedHash === undefined || !Object.isFrozen(assigned) || assignedHash !== hashAssignedPlan(assigned))
        throw new TypeError("assigned indoor scene plan is foreign or mutated");
    const bindings = dataArray(bindingsInput, 256, "indoor prefab bindings");
    const mappings = dataArray(mappingsInput, 100000, "indoor prefab entity mappings");
    if (bindings.length < 1 || mappings.length < 1)
        throw new RangeError("indoor prefab inputs are empty");
    const plans = new Map<string, {
        plan: NestedPrefabPlan;
        occurrences: ReturnType<typeof readNestedPrefabPlanSnapshot>;
    }>();
    let priorPrefab = "";
    for (const bindingInput of bindings) {
        const binding = dataRecord(bindingInput, "indoor prefab binding");
        exactKeys(binding, ["prefabId", "plan"], "indoor prefab binding");
        if (typeof binding["prefabId"] !== "string" || !prefabIdPattern.test(binding["prefabId"])
            || binding["prefabId"] <= priorPrefab)
            throw new RangeError("indoor prefab binding order is invalid");
        const plan = binding["plan"] as NestedPrefabPlan, occurrences = readNestedPrefabPlanSnapshot(plan);
        if (occurrences.length < 1 || occurrences.some(value => !value.key.startsWith(`${binding["prefabId"]}/`)))
            throw new RangeError("indoor prefab binding root is invalid");
        plans.set(binding["prefabId"], { plan, occurrences });
        priorPrefab = binding["prefabId"];
    }
    const validatedOverrides = validateIndoorPrefabOverrides(overridesInput, assigned, plans);
    const overridesByRoom = new Map<string, IndoorPrefabInstanceOverride[]>();
    for (const row of validatedOverrides) {
        const list = overridesByRoom.get(row.provenance) ?? [];
        list.push(row);
        overridesByRoom.set(row.provenance, list);
    }
    const descriptors: EntityDescriptor[] = [], roomAssignments: PortalEntityRoomAssignment[] = [];
    const sources: IndoorPrefabSourceRow[] = [], occurrences: IndoorPrefabOccurrenceRow[] = [];
    const identities = new Set<string>(), usedPlans = new Set<string>();
    let mappingCursor = 0;
    for (const room of assigned.rooms) {
        if (Math.max(...room.translation.map(Math.abs)) > 100000 || identities.has(room.entityId))
            throw new RangeError("indoor prefab room anchor is invalid");
        identities.add(room.entityId);
        descriptors.push(Object.freeze({ id: room.entityId, parentId: null, componentMask: 0,
            translation: Object.freeze(room.translation.map(value => Math.fround(value))) as readonly [
                number,
                number,
                number
            ] }));
        roomAssignments.push(Object.freeze({ entityId: room.entityId, room: room.room }));
        sources.push(Object.freeze({ provenance: room.provenance, prefabId: room.prefabId }));
        const bound = plans.get(room.prefabId);
        if (bound === undefined)
            throw new Error("indoor prefab binding is missing");
        usedPlans.add(room.prefabId);
        const nestedMappings = [];
        for (const occurrence of bound.occurrences) {
            const mapping = dataRecord(mappings[mappingCursor], "indoor prefab entity mapping");
            exactKeys(mapping, ["provenance", "key", "entityId"], "indoor prefab entity mapping");
            if (mapping["provenance"] !== room.provenance || mapping["key"] !== occurrence.key
                || typeof mapping["entityId"] !== "string" || !entityIdPattern.test(mapping["entityId"])
                || identities.has(mapping["entityId"]))
                throw new RangeError("indoor prefab entity mapping is invalid or stale");
            identities.add(mapping["entityId"]);
            mappingCursor += 1;
            nestedMappings.push(Object.freeze({ key: occurrence.key, entityId: mapping["entityId"] }));
            occurrences.push(Object.freeze({ provenance: room.provenance, key: occurrence.key, entityId: mapping["entityId"] }));
        }
        const roomOverrides = Object.freeze((overridesByRoom.get(room.provenance) ?? []).map(row => Object.freeze({
            key: row.key, field: row.field, value: row.value
        })));
        const compiled = instantiateNestedPrefabPlan(bound.plan, Object.freeze(nestedMappings), room.entityId, roomOverrides);
        if (compiled.consumedOverrides.length !== roomOverrides.length)
            throw new Error("indoor prefab overrides were not completely consumed");
        descriptors.push(...compiled.descriptors);
        if (descriptors.length > 100000)
            throw new RangeError("indoor prefab entity capacity is exceeded");
    }
    if (mappingCursor !== mappings.length || usedPlans.size !== plans.size)
        throw new RangeError("indoor prefab inputs contain unused records");
    if (assignedPlans.get(assigned) !== assignedHash || hashAssignedPlan(assigned) !== assignedHash)
        throw new Error("assigned indoor scene plan changed during prefab compilation");
    const descriptorCodeUnits = descriptors.reduce((sum, value) => sum + value.id.length + (value.parentId?.length ?? 0), 0);
    const assignmentCodeUnits = roomAssignments.reduce((sum, value) => sum + value.entityId.length, 0);
    const sourceCodeUnits = sources.reduce((sum, value) => sum + value.provenance.length + value.prefabId.length, 0);
    const occurrenceCodeUnits = occurrences.reduce((sum, value) => sum + value.provenance.length + value.key.length + value.entityId.length, 0);
    const overrideCodeUnits = validatedOverrides.reduce((sum, value) => sum + value.provenance.length + value.key.length + value.field.length, 0);
    const byteLength = descriptors.length * 40 + roomAssignments.length * 8
        + validatedOverrides.length * 8 + (descriptorCodeUnits + assignmentCodeUnits + sourceCodeUnits + occurrenceCodeUnits + overrideCodeUnits) * 2;
    if (!Number.isSafeInteger(byteLength) || byteLength < 1 || byteLength > 67108864)
        throw new RangeError("indoor prefab scene byte capacity is exceeded");
    const state: PrefabSceneState = { descriptors: Object.freeze(descriptors), roomAssignments: Object.freeze(roomAssignments),
        sources: Object.freeze(sources), occurrences: Object.freeze(occurrences), overrides: validatedOverrides,
        planHash: assigned.planHash, roomCount: assigned.rooms.length, byteLength, closed: false };
    let facade: IndoorPrefabSceneInstantiation;
    facade = Object.freeze(Object.defineProperties({}, { roomCount: { enumerable: true, get: () => state.closed ? 0 : state.roomCount },
        entityCount: { enumerable: true, get: () => state.closed ? 0 : state.descriptors.length }, byteLength: { enumerable: true,
            get: () => state.closed ? 0 : state.byteLength }, closed: { enumerable: true, get: () => state.closed } })) as IndoorPrefabSceneInstantiation;
    prefabScenes.set(facade, state);
    return facade;
}
/** AX-GEN-012 */
export function createIndoorPrefabSceneInstantiation(assigned: IndoorAssignedScenePlan,
bindingsInput: readonly IndoorPrefabPlanBinding[], mappingsInput: readonly IndoorPrefabEntityMapping[]): IndoorPrefabSceneInstantiation {
    return compileIndoorPrefabScene(assigned, bindingsInput, mappingsInput, Object.freeze([]));
}
/** AX-GEN-019 */
export function createIndoorPrefabSceneInstantiationWithOverrides(assigned: IndoorAssignedScenePlan, bindingsInput: readonly IndoorPrefabPlanBinding[],
mappingsInput: readonly IndoorPrefabEntityMapping[], overridesInput: readonly IndoorPrefabInstanceOverride[]): IndoorPrefabSceneInstantiation {
    return compileIndoorPrefabScene(assigned, bindingsInput, mappingsInput, overridesInput);
}
/** AX-GEN-013 */
export function readIndoorPrefabSceneSnapshot(owner: IndoorPrefabSceneInstantiation): IndoorPrefabSceneSnapshot {
    const state = requirePrefabSceneInstantiation(owner);
    const descriptors = Object.freeze(state.descriptors.map(value => Object.freeze({ ...value,
        translation: Object.freeze([...value.translation]) as readonly [
            number,
            number,
            number
        ] })));
    return Object.freeze({ descriptors,
        roomAssignments: Object.freeze(state.roomAssignments.map(value => Object.freeze({ ...value }))),
        sources: Object.freeze(state.sources.map(value => Object.freeze({ ...value }))),
        occurrences: Object.freeze(state.occurrences.map(value => Object.freeze({ ...value }))) });
}
/** AX-GEN-020 */
export function readIndoorPrefabInstanceOverrides(owner: IndoorPrefabSceneInstantiation): readonly IndoorPrefabInstanceOverride[] {
    const state = requirePrefabSceneInstantiation(owner);
    return Object.freeze(state.overrides.map(value => Object.freeze({ ...value })));
}
function matchesAssignedPrefabScene(assigned: IndoorAssignedScenePlan, state: PrefabSceneState): boolean {
    if (state.planHash !== assigned.planHash || state.sources.length !== assigned.rooms.length
        || state.roomAssignments.length !== assigned.rooms.length)
        return false;
    let descriptor = 0, occurrence = 0;
    for (let roomIndex = 0; roomIndex < assigned.rooms.length; roomIndex += 1) {
        const room = assigned.rooms[roomIndex]!, source = state.sources[roomIndex]!, assignment = state.roomAssignments[roomIndex]!;
        const anchor = state.descriptors[descriptor++];
        if (source.provenance !== room.provenance || source.prefabId !== room.prefabId || assignment.entityId !== room.entityId
            || assignment.room !== room.room || anchor?.id !== room.entityId || anchor.parentId !== null || anchor.componentMask !== 0
            || anchor.translation.length !== 3 || anchor.translation.some((value, axis) => value !== Math.fround(room.translation[axis]!)))
            return false;
        while (occurrence < state.occurrences.length && state.occurrences[occurrence]!.provenance === room.provenance) {
            if (state.descriptors[descriptor]?.id !== state.occurrences[occurrence]!.entityId)
                return false;
            descriptor += 1;
            occurrence += 1;
        }
    }
    return descriptor === state.descriptors.length && occurrence === state.occurrences.length;
}
/** AX-GEN-021 */
export async function createIndoorPrefabProjectEdit(project:
ProjectEnvelopeV1, assigned: IndoorAssignedScenePlan, compiled: IndoorPrefabSceneInstantiation,
sceneId: string, sceneName: string, commandId: string, sha256Adapter: ProjectSha256Adapter): Promise<IndoorSceneProjectEdit> {
    const assignedHash = assignedPlans.get(assigned), compiledState = requirePrefabSceneInstantiation(compiled);
    if (assignedHash === undefined || !Object.isFrozen(assigned) || assignedHash !== hashAssignedPlan(assigned)
        || !matchesAssignedPrefabScene(assigned, compiledState))
        throw new TypeError("indoor prefab project owners are mismatched or mutated");
    if (!uuidV7Pattern.test(sceneId) || !uuidV7Pattern.test(commandId) || sceneId === commandId || typeof sha256Adapter !== "function")
        throw new TypeError("indoor prefab project edit identity or adapter is invalid");
    const before = validateProjectEnvelope(project);
    if (before.revision === Number.MAX_SAFE_INTEGER)
        throw new RangeError("indoor prefab project revision is exhausted");
    const existingIds = new Set<string>();
    for (const section of [before.worlds, before.assets, before.scenes, before.gameplay, before.data])
        for (const entry of section)
            existingIds.add(entry.id);
    if (existingIds.has(sceneId) || existingIds.has(commandId))
        throw new RangeError("indoor prefab project identity already exists");
    const sourceKeyAssets = new Map<string, string[]>();
    for (const asset of before.assets) {
        if (typeof asset.payload !== "object" || asset.payload === null || Array.isArray(asset.payload))
            continue;
        const sourceKey = (asset.payload as Record<string, unknown>)["sourceKey"];
        if (typeof sourceKey === "string" && prefabIdPattern.test(sourceKey)) {
            const list = sourceKeyAssets.get(sourceKey) ?? [];
            list.push(asset.id);
            sourceKeyAssets.set(sourceKey, list);
        }
    }
    const readIds = new Set<string>(), writeIds = new Set<string>([sceneId]);
    for (const source of compiledState.sources) {
        const assets = sourceKeyAssets.get(source.prefabId);
        if (assets?.length !== 1)
            throw new Error("indoor prefab source asset is missing or ambiguous");
        readIds.add(assets[0]!);
    }
    for (const descriptor of compiledState.descriptors) {
        if (!uuidV7Pattern.test(descriptor.id) || existingIds.has(descriptor.id) || writeIds.has(descriptor.id))
            throw new RangeError("indoor prefab durable entity identity is invalid or duplicated");
        writeIds.add(descriptor.id);
    }
    const roomPayload = assigned.rooms.map(room => ({ entityId: room.entityId, provenance: room.provenance,
        prefabSourceKey: room.prefabId, translation: [...room.translation], orientation: room.orientation,
        room: room.room, capabilities: room.capabilities }));
    const payload = { generator: "axiom.indoor.prefab.v1", planHash: assigned.planHash, rooms: roomPayload,
        mappings: compiledState.occurrences.map(value => ({ ...value })), overrides: compiledState.overrides.map(value => ({ ...value })),
        portals: assigned.portals.map(portal => ({ from: portal.from, to: portal.to, open: portal.open,
            vertices: portal.vertices.map(vertex => [...vertex]) })), navigation: assigned.navigation.map(link => ({ ...link })),
        roomBounds: Array.from(assigned.roomBounds), roomAssignments: assigned.roomAssignments.map(value => ({ ...value })),
        conflicts: assigned.conflicts.map(value => ({ ...value })) };
    const sceneEntry = { id: sceneId, name: sceneName, kind: "generated-indoor-prefab", payload };
    const after = validateProjectEnvelope({ ...before, revision: before.revision + 1, scenes: [...before.scenes, sceneEntry] });
    const previousHash = await sha256ProjectBytes(encodeProjectFile(before), sha256Adapter);
    const resultHash = await sha256ProjectBytes(encodeProjectFile(after), sha256Adapter);
    if (assignedPlans.get(assigned) !== assignedHash || hashAssignedPlan(assigned) !== assignedHash
        || !matchesAssignedPrefabScene(assigned, requirePrefabSceneInstantiation(compiled)))
        throw new Error("indoor prefab project owners changed during hashing");
    const command = cloneEditValue<ProjectCommandRecord>({ id: commandId, baseRevision: before.revision,
        resultRevision: after.revision, previousHash, resultHash,
        payload: { operation: "add-generated-indoor-prefab-scene", scene: sceneEntry },
        inverse: { operation: "remove-generated-indoor-prefab-scene", sceneId }, checkpointBarrier: false,
        readIds: [...readIds].sort(), writeIds: [...writeIds].sort() });
    return createIndoorProjectEditOwner(before, after, command);
}
/** AX-GEN-014 */
export function destroyIndoorPrefabSceneInstantiation(owner: IndoorPrefabSceneInstantiation): void {
    if (typeof owner !== "object" || owner === null || !Object.isFrozen(owner))
        throw new TypeError("indoor prefab scene instantiation is foreign");
    const state = prefabScenes.get(owner);
    if (state === undefined)
        throw new TypeError("indoor prefab scene instantiation is foreign");
    if (state.closed)
        return;
    state.descriptors = [];
    state.roomAssignments = [];
    state.sources = [];
    state.occurrences = [];
    state.overrides = [];
    state.planHash = 0;
    state.roomCount = 0;
    state.byteLength = 0;
    state.closed = true;
}
function samePrefabOccurrences(left: ReturnType<typeof readNestedPrefabPlanSnapshot>, right: ReturnType<typeof readNestedPrefabPlanSnapshot>): boolean {
    if (left.length !== right.length)
        return false;
    for (let index = 0; index < left.length; index += 1) {
        const a = left[index]!, b = right[index]!;
        if (a.key !== b.key || a.prefabId !== b.prefabId || a.localId !== b.localId || a.parentKey !== b.parentKey)
            return false;
    }
    return true;
}
/** AX-GEN-018 */
export function createIndoorPrefabEntityMappings(assigned: IndoorAssignedScenePlan,
bindingsInput: readonly IndoorPrefabPlanBinding[], factory: IndoorPrefabEntityIdFactory): readonly IndoorPrefabEntityMapping[] {
    const assignedHash = assignedPlans.get(assigned);
    if (assignedHash === undefined || !Object.isFrozen(assigned) || assignedHash !== hashAssignedPlan(assigned)
        || typeof factory !== "function")
        throw new TypeError("indoor prefab mapping allocation input is invalid");
    const bindings = dataArray(bindingsInput, 256, "indoor prefab bindings");
    if (bindings.length < 1)
        throw new RangeError("indoor prefab bindings are empty");
    const plans = new Map<string, {
        readonly plan: NestedPrefabPlan;
        readonly occurrences: ReturnType<typeof readNestedPrefabPlanSnapshot>;
    }>();
    let priorPrefab = "";
    for (const bindingInput of bindings) {
        const binding = dataRecord(bindingInput, "indoor prefab binding");
        exactKeys(binding, ["prefabId", "plan"], "indoor prefab binding");
        if (typeof binding["prefabId"] !== "string" || !prefabIdPattern.test(binding["prefabId"])
            || binding["prefabId"] <= priorPrefab)
            throw new RangeError("indoor prefab binding order is invalid");
        const plan = binding["plan"] as NestedPrefabPlan, occurrences = readNestedPrefabPlanSnapshot(plan);
        if (occurrences.length < 1 || occurrences.some(value => !value.key.startsWith(`${binding["prefabId"]}/`)))
            throw new RangeError("indoor prefab binding root is invalid");
        plans.set(binding["prefabId"], { plan, occurrences });
        priorPrefab = binding["prefabId"];
    }
    const used = new Set<string>();
    let entityCount = assigned.rooms.length;
    for (const room of assigned.rooms) {
        const bound = plans.get(room.prefabId);
        if (bound === undefined)
            throw new RangeError("indoor prefab binding is missing");
        used.add(room.prefabId);
        entityCount += bound.occurrences.length;
        if (entityCount > 100000)
            throw new RangeError("indoor prefab entity capacity is exceeded");
    }
    if (used.size !== plans.size)
        throw new RangeError("indoor prefab bindings contain unused plans");
    const identities = new Set(assigned.rooms.map(room => room.entityId));
    const rows: IndoorPrefabEntityMapping[] = [];
    let ordinal = 0;
    for (const room of assigned.rooms) {
        const bound = plans.get(room.prefabId);
        if (bound === undefined)
            throw new RangeError("indoor prefab binding is missing");
        used.add(room.prefabId);
        for (const occurrence of bound.occurrences) {
            const entityId = factory(room.provenance, occurrence.key, ordinal);
            if (typeof entityId !== "string" || !entityIdPattern.test(entityId) || identities.has(entityId))
                throw new RangeError("indoor prefab allocated identity is invalid or duplicated");
            identities.add(entityId);
            rows.push(Object.freeze({ provenance: room.provenance, key: occurrence.key, entityId }));
            ordinal += 1;
        }
    }
    if (assignedPlans.get(assigned) !== assignedHash || hashAssignedPlan(assigned) !== assignedHash)
        throw new Error("assigned indoor scene plan changed during prefab identity allocation");
    for (const bound of plans.values())
        if (!samePrefabOccurrences(bound.occurrences, readNestedPrefabPlanSnapshot(bound.plan)))
            throw new Error("nested prefab plan changed during identity allocation");
    return Object.freeze(rows);
}
/** AX-GEN-015 */
export function createIndoorBlockoutScene(assigned: IndoorAssignedScenePlan): IndoorBlockoutScene {
    const assignedHash = assignedPlans.get(assigned);
    if (assignedHash === undefined || !Object.isFrozen(assigned) || assignedHash !== hashAssignedPlan(assigned))
        throw new TypeError("assigned indoor scene plan is foreign or mutated");
    const primitive = createBlockoutCubePrimitive(), nodes = assigned.rooms.map(room => {
        if (!Number.isInteger(room.orientation) || room.orientation < 0 || room.orientation > 3
            || room.translation.some(value => !Number.isFinite(value) || Math.abs(value) > 100000))
            throw new RangeError("indoor blockout room transform is invalid");
        const angle = room.orientation * Math.PI * .5, translation = new Float32Array(room.translation);
        const rotation = new Float32Array([0, Math.sin(angle * .5), 0, Math.cos(angle * .5)]);
        const scale = new Float32Array([1, 1, 1]), localMatrix = new Float32Array(16);
        mat4FromTrs(localMatrix, translation, rotation, scale);
        return Object.freeze({ parent: -1, mesh: 0, skin: -1, localMatrix, translation, rotation, scale });
    });
    const roots = Uint32Array.from({ length: nodes.length }, (_value, index) => index);
    const material = Object.freeze({ baseColorFactor: new Float32Array([.18, .42, .55, 1]), metallicFactor: .05,
        roughnessFactor: .72, baseColorImage: -1, metallicRoughnessImage: -1, normalImage: -1,
        baseColorSampler: -1, metallicRoughnessSampler: -1, normalSampler: -1, occlusionImage: -1,
        occlusionSampler: -1, emissiveImage: -1, emissiveSampler: -1, normalScale: 1, occlusionStrength: 1,
        emissiveFactor: new Float32Array(3), alphaMode: "OPAQUE" as const, alphaCutoff: .5, doubleSided: false });
    const scene: DecodedGltfScene = Object.freeze({ meshes: Object.freeze([Object.freeze({ primitives: Object.freeze([primitive]) })]),
        nodes: Object.freeze(nodes), roots, materials: Object.freeze([material]), images: Object.freeze([]), samplers: Object.freeze([]),
        primitiveCount: 1, skins: Object.freeze([]), animations: Object.freeze([]), decodedImages: Object.freeze([]) });
    if (assignedPlans.get(assigned) !== assignedHash || hashAssignedPlan(assigned) !== assignedHash)
        throw new Error("assigned indoor scene plan changed during blockout creation");
    const byteLength = primitive.vertices.byteLength + primitive.indices.byteLength + primitive.boundingCenter.byteLength
        + roots.byteLength + nodes.length * (16 + 3 + 4 + 3) * 4 + material.baseColorFactor.byteLength
        + material.emissiveFactor.byteLength;
    if (byteLength < 1 || byteLength > 131072)
        throw new RangeError("indoor blockout byte capacity is exceeded");
    const state: BlockoutSceneState = { scene, roomCount: nodes.length, byteLength, closed: false };
    let facade: IndoorBlockoutScene;
    facade = Object.freeze(Object.defineProperties({}, { scene: { enumerable: true, get: () => state.scene }, roomCount: { enumerable: true,
            get: () => state.closed ? 0 : state.roomCount }, byteLength: { enumerable: true, get: () => state.closed ? 0 : state.byteLength },
        closed: { enumerable: true, get: () => state.closed } })) as IndoorBlockoutScene;
    blockoutScenes.set(facade, state);
    return facade;
}
/** AX-GEN-016 */
export function destroyIndoorBlockoutScene(owner: IndoorBlockoutScene): void {
    if (typeof owner !== "object" || owner === null || !Object.isFrozen(owner))
        throw new TypeError("indoor blockout scene is foreign");
    const state = blockoutScenes.get(owner);
    if (state === undefined)
        throw new TypeError("indoor blockout scene is foreign");
    if (state.closed)
        return;
    state.scene = null;
    state.roomCount = 0;
    state.byteLength = 0;
    state.closed = true;
}
/** AX-GEN-022 */
export function createIndoorPrefabDecodedScene(compiled:
IndoorPrefabSceneInstantiation, sourcesInput: readonly IndoorPrefabDecodedSource[]): IndoorPrefabDecodedScene {
    const compiledState = requirePrefabSceneInstantiation(compiled);
    if (!Array.isArray(sourcesInput) || !Object.isFrozen(sourcesInput)
        || sourcesInput.length < 1 || sourcesInput.length > 4096)
        throw new RangeError("indoor prefab decoded sources are invalid");
    const sourceByKey = new Map<string, {
        source: IndoorPrefabDecodedSource;
        scene: DecodedGltfScene;
        meshes: DecodedGltfScene["meshes"];
        materials: DecodedGltfScene["materials"];
        renderableRows: readonly IndoorPrefabRenderable[];
        meshOffset: number;
        materialOffset: number;
        renderables: Map<string, number>;
    }>();
    const meshes = [], materials = [], samplers = [];
    let priorSource = "", ownedBytes = 0;
    for (const source of sourcesInput) {
        if (typeof source !== "object" || source === null || !Object.isFrozen(source)
            || JSON.stringify(Object.keys(source)) !== '["sourceKey","scene","renderables"]'
            || !prefabIdPattern.test(source.sourceKey) || source.sourceKey <= priorSource)
            throw new RangeError("indoor prefab decoded source order is invalid");
        const scene = source.scene;
        if (typeof scene !== "object" || scene === null || !Array.isArray(scene.meshes)
            || !Array.isArray(scene.materials) || !Array.isArray(scene.images)
            || !Array.isArray(scene.decodedImages) || !Array.isArray(scene.skins)
            || !Array.isArray(scene.animations) || scene.meshes.length < 1 || scene.meshes.length > 4096
            || scene.images.length !== 0 || scene.decodedImages.length !== 0
            || scene.skins.length !== 0 || scene.animations.length !== 0)
            throw new RangeError("indoor prefab decoded source scene is unsupported");
        const sourceSamplers = scene.samplers ?? [];
        if (!Array.isArray(sourceSamplers) || !Array.isArray(source.renderables)
            || !Object.isFrozen(source.renderables) || source.renderables.length < 1
            || source.renderables.length > 100000)
            throw new RangeError("indoor prefab decoded renderables are invalid");
        const renderables = new Map<string, number>();
        let priorKey = "";
        for (const row of source.renderables) {
            if (typeof row !== "object" || row === null || !Object.isFrozen(row)
                || JSON.stringify(Object.keys(row)) !== '["key","mesh"]'
                || typeof row.key !== "string" || row.key.length < 1 || row.key.length > 512
                || row.key <= priorKey || !Number.isInteger(row.mesh)
                || row.mesh < -1 || row.mesh >= scene.meshes.length)
                throw new RangeError("indoor prefab decoded renderable is invalid");
            renderables.set(row.key, row.mesh);
            priorKey = row.key;
            ownedBytes += row.key.length * 2 + 8;
        }
        const materialOffset = materials.length, samplerOffset = samplers.length;
        for (const material of scene.materials) {
            const imageFields = [material.baseColorImage, material.metallicRoughnessImage,
                material.normalImage, material.occlusionImage, material.emissiveImage];
            if (imageFields.some(value => value !== -1))
                throw new RangeError("indoor prefab decoded material uses an image");
            const remapSampler = (value: number): number => {
                if (!Number.isInteger(value) || value < -1 || value >= sourceSamplers.length)
                    throw new RangeError("indoor prefab decoded material sampler is invalid");
                return value < 0 ? -1 : value + samplerOffset;
            };
            materials.push(Object.freeze({ ...material,
                baseColorSampler: remapSampler(material.baseColorSampler),
                metallicRoughnessSampler: remapSampler(material.metallicRoughnessSampler),
                normalSampler: remapSampler(material.normalSampler),
                occlusionSampler: remapSampler(material.occlusionSampler),
                emissiveSampler: remapSampler(material.emissiveSampler) }));
        }
        samplers.push(...sourceSamplers);
        const meshOffset = meshes.length;
        for (const mesh of scene.meshes)
            meshes.push(Object.freeze({ primitives: Object.freeze(mesh.primitives.map((primitive: ScenePrimitive) => {
                    if (!Number.isInteger(primitive.material) || primitive.material < 0
                        || primitive.material >= scene.materials.length)
                        throw new RangeError("indoor prefab decoded primitive material is invalid");
                    return Object.freeze({ ...primitive, material: primitive.material + materialOffset });
                })) }));
        sourceByKey.set(source.sourceKey, { source, scene, meshes: scene.meshes,
            materials: scene.materials, renderableRows: source.renderables,
            meshOffset, materialOffset, renderables });
        ownedBytes += scene.meshes.length * 16 + scene.materials.length * 32 + sourceSamplers.length * 16;
        priorSource = source.sourceKey;
    }
    const usedSources = new Set<string>(), sourceForProvenance = new Map<string, string>();
    for (const row of compiledState.sources)
        sourceForProvenance.set(row.provenance, row.prefabId);
    const occurrenceById = new Map<string, IndoorPrefabOccurrenceRow>();
    for (const row of compiledState.occurrences)
        occurrenceById.set(row.entityId, row);
    const descriptorIndex = new Map<string, number>();
    compiledState.descriptors.forEach((descriptor, index) => descriptorIndex.set(descriptor.id, index));
    const nodes = compiledState.descriptors.map(descriptor => {
        const occurrence = occurrenceById.get(descriptor.id);
        let mesh = -1;
        if (occurrence !== undefined) {
            const sourceKey = sourceForProvenance.get(occurrence.provenance);
            const binding = sourceKey === undefined ? undefined : sourceByKey.get(sourceKey);
            const localMesh = binding?.renderables.get(occurrence.key);
            if (binding === undefined || localMesh === undefined)
                throw new Error("indoor prefab decoded occurrence is unresolved");
            if (localMesh >= 0)
                mesh = binding.meshOffset + localMesh;
            usedSources.add(sourceKey!);
        }
        const parent = descriptor.parentId === null ? -1 : descriptorIndex.get(descriptor.parentId);
        if (parent === undefined)
            throw new Error("indoor prefab decoded parent is unresolved");
        const translation = Float32Array.from(descriptor.translation), rotation = new Float32Array([0, 0, 0, 1]);
        const scale = new Float32Array([1, 1, 1]), localMatrix = new Float32Array(16);
        mat4FromTrs(localMatrix, translation, rotation, scale);
        ownedBytes += localMatrix.byteLength + translation.byteLength + rotation.byteLength + scale.byteLength + 32;
        return Object.freeze({ parent, mesh, skin: -1, localMatrix, translation, rotation, scale });
    });
    if (usedSources.size !== sourcesInput.length)
        throw new Error("indoor prefab decoded source is unused");
    const roots = Uint32Array.from(nodes.flatMap((node, index) => node.parent < 0 ? [index] : []));
    ownedBytes += roots.byteLength;
    if (ownedBytes > 67108864)
        throw new RangeError("indoor prefab decoded scene exceeds 64 MiB");
    for (const binding of sourceByKey.values())
        if (binding.source.scene !== binding.scene || binding.scene.meshes !== binding.meshes
            || binding.scene.materials !== binding.materials
            || binding.source.renderables !== binding.renderableRows)
            throw new Error("indoor prefab decoded source changed during composition");
    const scene: DecodedGltfScene = Object.freeze({ meshes: Object.freeze(meshes), nodes: Object.freeze(nodes), roots,
        materials: Object.freeze(materials), images: Object.freeze([]), samplers: Object.freeze(samplers),
        primitiveCount: meshes.reduce((sum, mesh) => sum + mesh.primitives.length, 0), skins: Object.freeze([]),
        animations: Object.freeze([]), decodedImages: Object.freeze([]) });
    const state: PrefabDecodedSceneState = { scene, sourceCount: sourcesInput.length,
        occurrenceCount: compiledState.occurrences.length, byteLength: ownedBytes, closed: false };
    let owner: IndoorPrefabDecodedScene;
    owner = Object.freeze(Object.defineProperties({}, {
        scene: { enumerable: true, get: () => state.closed ? null : state.scene },
        sourceCount: { enumerable: true, get: () => state.closed ? 0 : state.sourceCount },
        occurrenceCount: { enumerable: true, get: () => state.closed ? 0 : state.occurrenceCount },
        byteLength: { enumerable: true, get: () => state.closed ? 0 : state.byteLength },
        closed: { enumerable: true, get: () => state.closed },
    })) as IndoorPrefabDecodedScene;
    prefabDecodedScenes.set(owner, state);
    return owner;
}
/** AX-GEN-023 */
export function destroyIndoorPrefabDecodedScene(owner: IndoorPrefabDecodedScene): void {
    if (typeof owner !== "object" || owner === null || !Object.isFrozen(owner))
        throw new TypeError("indoor prefab decoded scene is foreign");
    const state = prefabDecodedScenes.get(owner);
    if (state === undefined)
        throw new TypeError("indoor prefab decoded scene is foreign");
    if (state.closed)
        return;
    state.scene = null;
    state.sourceCount = 0;
    state.occurrenceCount = 0;
    state.byteLength = 0;
    state.closed = true;
}
function closeDecodedSceneImages(scene: DecodedGltfScene): unknown | null {
    let failure: unknown | null = null;
    for (const image of scene.decodedImages) {
        try {
            image.close?.();
        }
        catch (error) {
            failure ??= error;
        }
    }
    return failure;
}
/** AX-GEN-024 */
export function createIndoorPrefabDecodedSourcePlan(sourceKey: string, scene: DecodedGltfScene): IndoorPrefabDecodedSourcePlan {
    if (!prefabIdPattern.test(sourceKey) || typeof scene !== "object" || scene === null
        || !Array.isArray(scene.nodes) || scene.nodes.length < 1 || scene.nodes.length > 10000
        || !Array.isArray(scene.meshes) || scene.meshes.length < 1 || scene.meshes.length > 4096
        || !Array.isArray(scene.materials) || !Array.isArray(scene.images)
        || !Array.isArray(scene.decodedImages) || scene.images.length !== scene.decodedImages.length
        || !Array.isArray(scene.skins) || scene.skins.length !== 0
        || !Array.isArray(scene.animations) || scene.animations.length !== 0)
        throw new RangeError("indoor prefab decoded source plan input is unsupported");
    const imageOwners = new Set<object>();
    for (const image of scene.decodedImages) {
        if (typeof image !== "object" || image === null || imageOwners.has(image)
            || typeof image.width !== "number" || !Number.isInteger(image.width) || image.width < 1
            || typeof image.height !== "number" || !Number.isInteger(image.height) || image.height < 1
            || image.close !== undefined && typeof image.close !== "function")
            throw new RangeError("indoor prefab decoded image owner is invalid or aliased");
        imageOwners.add(image);
    }
    const localIds = scene.nodes.map((_node, index) => index.toString(16).padStart(32, "0"));
    const descriptors = scene.nodes.map((node, index) => {
        if (!Number.isInteger(node.parent) || node.parent < -1 || node.parent >= scene.nodes.length
            || !Number.isInteger(node.mesh) || node.mesh < -1 || node.mesh >= scene.meshes.length
            || !Number.isInteger(node.skin) || node.skin !== -1 || !(node.localMatrix instanceof Float32Array)
            || node.localMatrix.length !== 16 || !(node.rotation instanceof Float32Array) || node.rotation.length !== 4
            || !(node.scale instanceof Float32Array) || node.scale.length !== 3)
            throw new RangeError("indoor prefab decoded source node is invalid");
        const translation = [node.localMatrix[12]!, node.localMatrix[13]!, node.localMatrix[14]!] as const;
        if (![...node.localMatrix, ...node.rotation, ...node.scale].every(Number.isFinite)
            || translation.some(value => value < -100000 || value > 100000))
            throw new RangeError("indoor prefab decoded source transform is invalid");
        return Object.freeze({ localId: localIds[index]!, parentLocalId: node.parent < 0 ? null : localIds[node.parent]!,
            componentMask: node.mesh < 0 ? 0 : 1,
            translation: Object.freeze([...translation]) as readonly [
                number,
                number,
                number
            ] });
    });
    let template: PrefabTemplate | null = null, plan: NestedPrefabPlan | null = null;
    try {
        template = createPrefabTemplate(sourceKey, Object.freeze(descriptors));
        plan = createNestedPrefabPlan(sourceKey, Object.freeze([template]), Object.freeze([]));
        const occurrences = readNestedPrefabPlanSnapshot(plan);
        if (occurrences.length !== scene.nodes.length)
            throw new Error("indoor prefab decoded source plan is incomplete");
        const sourceNodes = new Map<string, number>();
        for (let index = 0; index < occurrences.length; index += 1)
            sourceNodes.set(occurrences[index]!.key, index);
        const byteLength = occurrences.reduce((sum, value) => sum + value.key.length * 2 + 8, 0)
            + descriptors.length * 80;
        if (byteLength > 67108864)
            throw new RangeError("indoor prefab decoded source plan exceeds 64 MiB");
        const state: DecodedSourcePlanState = { scene, template, plan, sourceKey,
            sourceNodes, nodeCount: scene.nodes.length, byteLength, transferred: false, closed: false };
        let owner: IndoorPrefabDecodedSourcePlan;
        owner = Object.freeze(Object.defineProperties({}, {
            plan: { enumerable: true, get: () => state.closed ? null : state.plan },
            sourceKey: { enumerable: true, get: () => state.closed ? "" : state.sourceKey },
            nodeCount: { enumerable: true, get: () => state.closed ? 0 : state.nodeCount },
            byteLength: { enumerable: true, get: () => state.closed ? 0 : state.byteLength },
            transferred: { enumerable: true, get: () => state.transferred },
            closed: { enumerable: true, get: () => state.closed },
        })) as IndoorPrefabDecodedSourcePlan;
        decodedSourcePlans.set(owner, state);
        return owner;
    }
    catch (error) {
        if (plan !== null)
            destroyNestedPrefabPlan(plan);
        if (template !== null)
            destroyPrefabTemplate(template);
        throw error;
    }
}
/** AX-GEN-025 */
export function createIndoorPrefabResidentScene(compiled:
IndoorPrefabSceneInstantiation, sourcesInput: readonly IndoorPrefabDecodedSourcePlan[]): IndoorPrefabResidentScene {
    const compiledState = requirePrefabSceneInstantiation(compiled);
    if (!Array.isArray(sourcesInput) || !Object.isFrozen(sourcesInput)
        || sourcesInput.length < 1 || sourcesInput.length > 4096)
        throw new RangeError("indoor prefab resident sources are invalid");
    const sources = new Map<string, {
        state: DecodedSourcePlanState;
        meshOffset: number;
        materialOffset: number;
        samplerOffset: number;
        imageOffset: number;
    }>();
    const meshes = [], materials = [], samplers = [], images = [], decodedImages = [];
    const imageOwners = new Set<object>();
    let previousKey = "", ownedBytes = 0;
    for (const owner of sourcesInput) {
        const state = decodedSourcePlans.get(owner);
        if (state === undefined || !Object.isFrozen(owner) || state.closed || state.transferred || state.scene === null)
            throw new TypeError("indoor prefab resident source is unavailable");
        if (state.sourceKey <= previousKey)
            throw new RangeError("indoor prefab resident source order is invalid");
        const scene = state.scene, samplerOffset = samplers.length, imageOffset = images.length;
        const materialOffset = materials.length, meshOffset = meshes.length, sourceSamplers = scene.samplers ?? [];
        if (!Array.isArray(sourceSamplers))
            throw new RangeError("indoor prefab resident samplers are invalid");
        for (const material of scene.materials) {
            const remapImage = (value: number): number => {
                if (!Number.isInteger(value) || value < -1 || value >= scene.images.length)
                    throw new RangeError("indoor prefab resident material image is invalid");
                return value < 0 ? -1 : value + imageOffset;
            };
            const remapSampler = (value: number): number => {
                if (!Number.isInteger(value) || value < -1 || value >= sourceSamplers.length)
                    throw new RangeError("indoor prefab resident material sampler is invalid");
                return value < 0 ? -1 : value + samplerOffset;
            };
            materials.push(Object.freeze({ ...material,
                baseColorImage: remapImage(material.baseColorImage),
                metallicRoughnessImage: remapImage(material.metallicRoughnessImage),
                normalImage: remapImage(material.normalImage), occlusionImage: remapImage(material.occlusionImage),
                emissiveImage: remapImage(material.emissiveImage),
                baseColorSampler: remapSampler(material.baseColorSampler),
                metallicRoughnessSampler: remapSampler(material.metallicRoughnessSampler),
                normalSampler: remapSampler(material.normalSampler), occlusionSampler: remapSampler(material.occlusionSampler),
                emissiveSampler: remapSampler(material.emissiveSampler) }));
        }
        for (const mesh of scene.meshes)
            meshes.push(Object.freeze({ primitives: Object.freeze(mesh.primitives.map(primitive => {
                    if (!Number.isInteger(primitive.material) || primitive.material < 0
                        || primitive.material >= scene.materials.length)
                        throw new RangeError("indoor prefab resident primitive material is invalid");
                    return Object.freeze({ ...primitive, material: primitive.material + materialOffset });
                })) }));
        for (const image of scene.decodedImages) {
            if (imageOwners.has(image))
                throw new RangeError("indoor prefab resident image owner is aliased");
            imageOwners.add(image);
        }
        samplers.push(...sourceSamplers);
        images.push(...scene.images);
        decodedImages.push(...scene.decodedImages);
        sources.set(state.sourceKey, { state, meshOffset, materialOffset, samplerOffset, imageOffset });
        ownedBytes += scene.meshes.length * 16 + scene.materials.length * 48 + sourceSamplers.length * 16;
        previousKey = state.sourceKey;
    }
    const sourceForProvenance = new Map(compiledState.sources.map(value => [value.provenance, value.prefabId]));
    const occurrenceById = new Map(compiledState.occurrences.map(value => [value.entityId, value]));
    const descriptorIndex = new Map(compiledState.descriptors.map((value, index) => [value.id, index]));
    const usedSources = new Set<string>();
    const nodes = compiledState.descriptors.map(descriptor => {
        const occurrence = occurrenceById.get(descriptor.id);
        let mesh = -1;
        let rotation = new Float32Array([0, 0, 0, 1]), scale = new Float32Array([1, 1, 1]);
        let localMatrix = new Float32Array(16), sourceNode: DecodedGltfScene["nodes"][number] | undefined;
        if (occurrence !== undefined) {
            const sourceKey = sourceForProvenance.get(occurrence.provenance), binding = sourceKey === undefined ? undefined : sources.get(sourceKey);
            const sourceIndex = binding?.state.sourceNodes.get(occurrence.key);
            sourceNode = sourceIndex === undefined ? undefined : binding!.state.scene!.nodes[sourceIndex];
            if (binding === undefined || sourceNode === undefined)
                throw new Error("indoor prefab resident occurrence is unresolved");
            mesh = sourceNode.mesh < 0 ? -1 : sourceNode.mesh + binding.meshOffset;
            rotation = sourceNode.rotation.slice();
            scale = sourceNode.scale.slice();
            localMatrix = sourceNode.localMatrix.slice();
            usedSources.add(sourceKey!);
        }
        else
            mat4FromTrs(localMatrix, new Float32Array(descriptor.translation), rotation, scale);
        const translation = Float32Array.from(descriptor.translation);
        localMatrix[12] = translation[0]!;
        localMatrix[13] = translation[1]!;
        localMatrix[14] = translation[2]!;
        const parent = descriptor.parentId === null ? -1 : descriptorIndex.get(descriptor.parentId);
        if (parent === undefined)
            throw new Error("indoor prefab resident parent is unresolved");
        ownedBytes += localMatrix.byteLength + translation.byteLength + rotation.byteLength + scale.byteLength + 32;
        return Object.freeze({ parent, mesh, skin: -1, localMatrix, translation, rotation, scale });
    });
    if (usedSources.size !== sourcesInput.length)
        throw new Error("indoor prefab resident source is unused");
    const roots = Uint32Array.from(nodes.flatMap((node, index) => node.parent < 0 ? [index] : []));
    ownedBytes += roots.byteLength;
    if (nodes.length > 100000 || ownedBytes > 67108864)
        throw new RangeError("indoor prefab resident scene exceeds its capacity");
    const scene: DecodedGltfScene = Object.freeze({ meshes: Object.freeze(meshes), nodes: Object.freeze(nodes), roots,
        materials: Object.freeze(materials), images: Object.freeze(images), samplers: Object.freeze(samplers),
        primitiveCount: meshes.reduce((sum, mesh) => sum + mesh.primitives.length, 0), skins: Object.freeze([]),
        animations: Object.freeze([]), decodedImages: Object.freeze(decodedImages) });
    for (const binding of sources.values()) {
        binding.state.transferred = true;
        binding.state.scene = null;
    }
    const state: PrefabResidentSceneState = { scene, sourceCount: sourcesInput.length,
        nodeCount: nodes.length, byteLength: ownedBytes, taken: false, closed: false };
    let owner: IndoorPrefabResidentScene;
    owner = Object.freeze(Object.defineProperties({}, {
        scene: { enumerable: true, get: () => state.closed || state.taken ? null : state.scene },
        sourceCount: { enumerable: true, get: () => state.closed ? 0 : state.sourceCount },
        nodeCount: { enumerable: true, get: () => state.closed ? 0 : state.nodeCount },
        byteLength: { enumerable: true, get: () => state.closed ? 0 : state.byteLength },
        taken: { enumerable: true, get: () => state.taken }, closed: { enumerable: true, get: () => state.closed },
    })) as IndoorPrefabResidentScene;
    prefabResidentScenes.set(owner, state);
    return owner;
}
/** AX-GEN-026 */
export function takeIndoorPrefabResidentScene(owner: IndoorPrefabResidentScene): DecodedGltfScene {
    const state = prefabResidentScenes.get(owner);
    if (state === undefined || !Object.isFrozen(owner))
        throw new TypeError("indoor prefab resident scene is foreign");
    if (state.closed || state.taken || state.scene === null)
        throw new Error("indoor prefab resident scene is unavailable");
    const scene = state.scene;
    state.scene = null;
    state.taken = true;
    return scene;
}
/** AX-GEN-027 */
export function destroyIndoorPrefabResidentScene(owner: IndoorPrefabResidentScene): void {
    const state = prefabResidentScenes.get(owner);
    if (state === undefined || !Object.isFrozen(owner))
        throw new TypeError("indoor prefab resident scene is foreign");
    if (state.closed)
        return;
    const failure = !state.taken && state.scene !== null ? closeDecodedSceneImages(state.scene) : null;
    state.scene = null;
    state.sourceCount = 0;
    state.nodeCount = 0;
    state.byteLength = 0;
    state.closed = true;
    if (failure !== null)
        throw failure;
}
/** AX-GEN-028 */
export function destroyIndoorPrefabDecodedSourcePlan(owner: IndoorPrefabDecodedSourcePlan): void {
    const state = decodedSourcePlans.get(owner);
    if (state === undefined || !Object.isFrozen(owner))
        throw new TypeError("indoor prefab decoded source plan is foreign");
    if (state.closed)
        return;
    const failure = !state.transferred && state.scene !== null ? closeDecodedSceneImages(state.scene) : null;
    if (state.plan !== null)
        destroyNestedPrefabPlan(state.plan);
    if (state.template !== null)
        destroyPrefabTemplate(state.template);
    state.scene = null;
    state.plan = null;
    state.template = null;
    state.nodeCount = 0;
    state.byteLength = 0;
    state.closed = true;
    if (failure !== null)
        throw failure;
}
/** AX-GEN-006 */
export function destroyIndoorScenePlan(plan: IndoorScenePlan): void {
    if (typeof plan !== "object" || plan === null || !Object.isFrozen(plan))
        throw new TypeError("indoor scene plan is foreign");
    const state = scenePlans.get(plan);
    if (state === undefined)
        throw new TypeError("indoor scene plan is foreign");
    if (state.closed)
        return;
    state.rooms = [];
    state.portals = [];
    state.navigation = [];
    state.bounds = new Float64Array(0);
    state.conflicts = [];
    state.planHash = 0;
    state.closed = true;
}
