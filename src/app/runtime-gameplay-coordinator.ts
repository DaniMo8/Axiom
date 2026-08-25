import { advanceProductionQueue, type ProductionQueueState } from "../gameplay/resource-production-queue.ts";
import { advanceUnitNavigationDispatch, composeProductionSpawnBatch, projectRuntimeStatusValues,
type ProductionSpawnBatch, type ProductionSpawnTransform, type RuntimeStatusValues } from "../gameplay/runtime-command-consumers.ts";
import type { UnitNavigationDispatch } from "../gameplay/unit-command-formation.ts";
import { projectFogVisibilityGrid, type FogObserver, type FogVisibilityGrid, type FogWorldBounds } from "../render/fog-minimap-projection.ts";
import type { SceneComponentRecord } from "../world/component-schema-registry.ts";
import { readWorldSceneSessionDocument, replaceWorldSceneSessionDocument, type WorldSceneSession } from "../world/world-scene-session.ts";
import type { WorldSceneDocument } from "../world/world-scene-document.ts";
export interface GameplayRuntimeFrameRequest {
    readonly productionState: ProductionQueueState;
    readonly tick: number;
    readonly completionBudget: number;
    readonly producerTransforms: readonly ProductionSpawnTransform[];
    readonly existingEntityIds: readonly string[];
    readonly navigationDispatch: UnitNavigationDispatch | null;
    readonly deltaSeconds: number;
    readonly movementSpeed: number;
    readonly arrivalRadius: number;
    readonly fogWidth: number;
    readonly fogHeight: number;
    readonly fogBounds: FogWorldBounds;
    readonly priorFogCells: readonly number[];
    readonly fogObservers: readonly FogObserver[];
    readonly selectedEntities: number;
}
export interface GameplayRuntimeFrameReceipt {
    readonly productionState: ProductionQueueState;
    readonly spawnBatch: ProductionSpawnBatch;
    readonly navigationDispatch: UnitNavigationDispatch | null;
    readonly fog: FogVisibilityGrid;
    readonly ui: RuntimeStatusValues;
}
export interface ProductionSpawnTemplate {
    readonly assetId: string;
    readonly name: string;
    readonly components: readonly SceneComponentRecord[];
}
const ID = /^[0-9a-f]{32}$/u;
function exact(value: unknown, keys: readonly string[]): value is Record<string, unknown> {
    return typeof value === "object" && value !== null && !Array.isArray(value) && Object.isFrozen(value)
        && Reflect.ownKeys(value).length === keys.length && Reflect.ownKeys(value).every(key => typeof key === "string" && keys.includes(key));
}
function spawnUuid(id: string): string {
    return `${id.slice(0, 8)}-${id.slice(8, 12)}-4${id.slice(13, 16)}-8${id.slice(17, 20)}-${id.slice(20)}`;
}
/** AX-APP-171 */
export function advanceGameplayRuntimeFrame(request: GameplayRuntimeFrameRequest): GameplayRuntimeFrameReceipt {
    if (!exact(request, ["productionState", "tick", "completionBudget", "producerTransforms", "existingEntityIds", "navigationDispatch",
        "deltaSeconds", "movementSpeed", "arrivalRadius", "fogWidth", "fogHeight", "fogBounds", "priorFogCells", "fogObservers",
        "selectedEntities"]))
        throw new TypeError("gameplay runtime frame request is invalid");
    const production
    = advanceProductionQueue(request.productionState, request.tick, request.completionBudget), spawnBatch = composeProductionSpawnBatch(production
        .completions, request.producerTransforms, request.existingEntityIds), navigationDispatch = request.navigationDispatch === null ? null
        : advanceUnitNavigationDispatch(request.navigationDispatch, request.deltaSeconds,
        request.movementSpeed, request.arrivalRadius), fog = projectFogVisibilityGrid(request.fogWidth, request.fogHeight, request.fogBounds, request
        .priorFogCells, request.fogObservers), ui = projectRuntimeStatusValues(production.state, navigationDispatch, request.selectedEntities, fog);
    return Object.freeze({ productionState: production.state, spawnBatch, navigationDispatch, fog, ui });
}
/** AX-APP-172 */
export function commitProductionSpawnsToWorld(session:
WorldSceneSession, batch: ProductionSpawnBatch, templates: readonly ProductionSpawnTemplate[]): WorldSceneDocument {
    if (!exact(batch, ["accepted", "diagnostics", "spawns"]) || !batch.accepted || batch.diagnostics.length !== 0 || !Object.isFrozen(batch.spawns)
        || !Array.isArray(templates) || !Object.isFrozen(templates) || templates.length < 1 || templates.length > 4096)
        throw new RangeError("production spawn World commit input is invalid");
    const byAsset = new Map<string, ProductionSpawnTemplate>();
    let prior = "";
    for (const unknownTemplate of templates) {
        if (!exact(unknownTemplate, ["assetId", "name", "components"]))
            throw new TypeError("production spawn template is invalid");
        const template = unknownTemplate as unknown as ProductionSpawnTemplate;
        if (!ID.test(template.assetId) || template.assetId <= prior || typeof template.name !== "string" || template.name.length < 1
            || template.name.length > 256 || !Array.isArray(template.components) || !Object.isFrozen(template.components))
            throw new RangeError("production spawn templates are non-canonical");
        prior = template.assetId;
        byAsset.set(template.assetId, template);
    }
    const current = readWorldSceneSessionDocument(session);
    if (current.revision === Number.MAX_SAFE_INTEGER)
        throw new RangeError("World scene revision is exhausted");
    const existing = new Set(current
        .entities.map(entity => entity.id)), additions = [], rootCount = current.entities.filter(entity => entity.parentId === null).length;
    for (let index = 0; index < batch.spawns.length; index += 1) {
        const spawn = batch.spawns[index]!, template = byAsset.get(spawn.assetId), id = spawnUuid(spawn.entityId);
        if (template === undefined)
            throw new Error(`production spawn template is missing: ${spawn.assetId}`);
        if (existing.has(id))
            throw new Error(`production spawn scene identity collides: ${id}`);
        existing.add(id);
        const components = Object.freeze(template.components.map(component => {
            if (component.kind !== "world.transform" || typeof component.payload !== "object" || component.payload === null)
                return component;
            const payload = component.payload as Record<string, unknown>, next = { ...payload };
            if (typeof next["positionX"] === "number")
                next["positionX"] = spawn.position[0];
            if (typeof next["positionY"] === "number")
                next["positionY"] = spawn.position[1];
            if (typeof next["positionZ"] === "number")
                next["positionZ"] = spawn.position[2];
            return Object.freeze({ kind: component.kind, version: component.version, payload: Object.freeze(next) });
        }));
        additions.push(Object.freeze({ id, name: template.name, parentId: null, siblingOrder: rootCount + index,
            enabled: true, visible: true, locked: false, components }));
    }
    const candidate = Object.freeze({ sceneId: current.sceneId, revision: current.revision + 1,
        entities: Object.freeze([...current.entities, ...additions]) });
    return replaceWorldSceneSessionDocument(session, candidate as unknown as WorldSceneDocument);
}
