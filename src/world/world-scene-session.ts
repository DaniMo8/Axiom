import { resolveComponentSchema, type ComponentSchemaRegistry, type SceneComponentRecord } from "./component-schema-registry.ts";
import { arrangeWorldSelectionTranslations, composeWorldSelectionTranslations,
type WorldArrangementMode, type WorldTransformPivot, type WorldTransformSpace } from "./world-transform-authoring.ts";
import { decodeWorldSceneDocument, encodeWorldSceneDocument, type WorldSceneDocument, type WorldSceneEntity } from "./world-scene-document.ts";
export interface WorldSceneSession {
    readonly revision: number;
    readonly undoCount: number;
    readonly redoCount: number;
    readonly closed: boolean;
}
export interface NewWorldSceneEntity {
    readonly id: string;
    readonly name: string;
    readonly parentId: string | null;
    readonly siblingOrder: number;
    readonly enabled: boolean;
    readonly visible: boolean;
    readonly locked: boolean;
    readonly components: readonly SceneComponentRecord[];
}
export interface WorldEntityReferenceImpact {
    readonly sourceEntityId: string;
    readonly componentKind: string;
    readonly fieldPath: string;
    readonly targetEntityId: string;
}
export interface WorldEntityDeletePreview {
    readonly sceneId: string;
    readonly revision: number;
    readonly rootEntityId: string;
    readonly deletedEntityIds: readonly string[];
    readonly externalReferences: readonly WorldEntityReferenceImpact[];
}
export interface WorldEntityDuplicateMapping {
    readonly sourceId: string;
    readonly newId: string;
}
interface State {
    registry: ComponentSchemaRegistry;
    document: WorldSceneDocument;
    undo: WorldSceneDocument[];
    redo: WorldSceneDocument[];
    capacity: number;
    closed: boolean;
}
const states = new WeakMap<WorldSceneSession,
State>(), previews = new WeakSet<WorldEntityDeletePreview>(), uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/u,
kindPattern = /^[a-z][a-z0-9-]*(?:\.[a-z][a-z0-9-]*)*$/u, fieldPattern = /^[a-z][A-Za-z0-9]*(?:\.[a-z][A-Za-z0-9]*)*$/u;
function requireSession(session: WorldSceneSession): State {
    const state = states.get(session);
    if (state === undefined || state.closed || !Object.isFrozen(session))
        throw new TypeError("World scene session is unavailable");
    return state;
}
function withRevision(documentValue: WorldSceneDocument, revision: number): WorldSceneDocument {
    return Object.freeze({ sceneId: documentValue.sceneId, revision, entities: documentValue.entities });
}
function revalidate(registry: ComponentSchemaRegistry, documentValue: WorldSceneDocument): WorldSceneDocument {
    return decodeWorldSceneDocument(registry, encodeWorldSceneDocument(documentValue));
}
function publish(state: State, entities: readonly WorldSceneEntity[]): WorldSceneDocument {
    const candidate = revalidate(state.registry, Object.freeze({ sceneId: state.document.sceneId,
        revision: state.document.revision + 1, entities: Object.freeze([...entities]) })), prior = state.document;
    state.document = candidate;
    state.undo.push(prior);
    if (state.undo.length > state.capacity)
        state.undo.shift();
    state.redo.length = 0;
    return candidate;
}
function validName(value: string): boolean {
    if (typeof value !== "string" || value.length < 1 || value.length > 256)
        return false;
    for (let index = 0; index < value.length; index += 1) {
        const unit = value.charCodeAt(index);
        if (unit >= 0xd800 && unit <= 0xdbff) {
            const low = value.charCodeAt(++index);
            if (low < 0xdc00 || low > 0xdfff)
                return false;
        }
        else if (unit >= 0xdc00 && unit <= 0xdfff)
            return false;
    }
    return true;
}
function normalizeOrders(entities: readonly WorldSceneEntity[]): WorldSceneEntity[] {
    const groups = new Map<string | null, WorldSceneEntity[]>();
    for (const entity of entities) {
        const group = groups.get(entity.parentId) ?? [];
        group.push(entity);
        groups.set(entity.parentId, group);
    }
    const orders = new Map<string, number>();
    for (const group of groups.values()) {
        group.sort((a, b) => a.siblingOrder - b.siblingOrder || (a.id < b.id ? -1 : 1));
        group.forEach((entity, index) => orders.set(entity.id, index));
    }
    return entities.map(entity => Object.freeze({ ...entity, siblingOrder: orders.get(entity.id)! }));
}
function findEditableEntity(state: State, entityId: string, allowUnlock: boolean): WorldSceneEntity {
    if (!uuid.test(entityId))
        throw new RangeError("World entity identity is invalid");
    const entity = state.document.entities.find(value => value.id === entityId);
    if (entity === undefined || entity.locked && !allowUnlock)
        throw new RangeError("World entity is missing or locked");
    return entity;
}
/** AX-WLD-008 */
export function createWorldSceneSession(registry: ComponentSchemaRegistry, documentValue: WorldSceneDocument, historyCapacity: number): WorldSceneSession {
    if (!Number.isInteger(historyCapacity) || historyCapacity < 1 || historyCapacity > 4096)
        throw new RangeError("World history capacity is invalid");
    const document = revalidate(registry,
    documentValue), state: State = { registry, document, undo: [], redo: [], capacity: historyCapacity, closed: false }, facade = Object.freeze(Object
        .defineProperties({}, { revision: { enumerable: true, get: () => state.closed ? 0 : state.document.revision }, undoCount: { enumerable: true,
            get: () => state.closed ? 0 : state.undo.length }, redoCount: { enumerable: true, get: () => state.closed ? 0 : state.redo.length },
        closed: { enumerable: true, get: () => state.closed } })) as WorldSceneSession;
    states.set(facade, state);
    return facade;
}
/** AX-WLD-009 */
export function readWorldSceneSessionDocument(session: WorldSceneSession): WorldSceneDocument { return requireSession(session).document; }
/** AX-WLD-010 */
export function commitWorldComponentField(session:
WorldSceneSession, expectedRevision: number, entityId: string, componentKind: string, fieldName: string, value: unknown): WorldSceneDocument {
    const state = requireSession(session);
    if (!Number.isSafeInteger(expectedRevision) || expectedRevision !== state.document.revision
        || !uuid.test(entityId) || !kindPattern.test(componentKind) || !fieldPattern.test(fieldName))
        throw new RangeError("World field transaction is invalid");
    let entityFound = false, componentFound = false;
    const entities = state.document.entities.map(entity => {
        if (entity.id !== entityId)
            return entity;
        entityFound = true;
        const components = entity.components.map(component => {
            if (component.kind !== componentKind)
                return component;
            componentFound = true;
            if (typeof component.payload !== "object" || component.payload === null || Array.isArray(component.payload))
                throw new TypeError("World component payload cannot be edited");
            return Object.freeze({ kind: component.kind, version: component.version, known: component.known,
                payload: Object.freeze({ ...(component.payload as Record<string, unknown>), [fieldName]: value }) });
        });
        return Object.freeze({ id: entity.id, name: entity.name, parentId: entity.parentId, siblingOrder: entity.siblingOrder, enabled: entity.enabled,
            visible: entity.visible, locked: entity.locked, components: Object.freeze(components) });
    });
    if (!entityFound || !componentFound)
        throw new RangeError("World field target is missing");
    return publish(state, entities);
}
function restore(state: State, source: WorldSceneDocument[], target: WorldSceneDocument[]): boolean {
    const prior = source.pop();
    if (prior === undefined)
        return false;
    const current = state.document;
    const candidate = revalidate(state.registry, withRevision(prior, current.revision + 1));
    state.document = candidate;
    target.push(current);
    if (target.length > state.capacity)
        target.shift();
    return true;
}
/** AX-WLD-011 */
export function undoWorldSceneSession(session:
WorldSceneSession): boolean { const state = requireSession(session); return restore(state, state.undo, state.redo); }
/** AX-WLD-012 */
export function redoWorldSceneSession(session:
WorldSceneSession): boolean { const state = requireSession(session); return restore(state, state.redo, state.undo); }
/** AX-WLD-013 */
export function destroyWorldSceneSession(session: WorldSceneSession): void {
    const state = states.get(session);
    if (state === undefined || !Object.isFrozen(session))
        throw new TypeError("World scene session is foreign");
    if (!state.closed) {
        state.closed = true;
        state.undo.length = 0;
        state.redo.length = 0;
    }
}
/** AX-WLD-014 */
export function createWorldEntity(session: WorldSceneSession, expectedRevision: number, entity: NewWorldSceneEntity): WorldSceneDocument {
    const state = requireSession(session);
    if (!Number.isSafeInteger(expectedRevision) || expectedRevision !== state.document.revision || typeof entity !== "object" || entity === null
        || !Object.isFrozen(entity) || !Array.isArray(entity.components) || !Object.isFrozen(entity.components))
        throw new RangeError("World entity creation is invalid");
    return publish(state, [...state.document.entities, entity as unknown as WorldSceneEntity]);
}
/** AX-WLD-035 */
export function createWorldEntities(session: WorldSceneSession, expectedRevision: number, entities: readonly NewWorldSceneEntity[]): WorldSceneDocument {
    const state = requireSession(session);
    if (!Number.isSafeInteger(expectedRevision) || expectedRevision !== state.document.revision || !Array.isArray(entities)
        || !Object.isFrozen(entities) || entities.length < 1 || entities.length > 4096 || entities.some(entity => !Object.isFrozen(entity)))
        throw new RangeError("World entity batch creation is invalid");
    return publish(state, [...state.document.entities, ...entities as readonly WorldSceneEntity[]]);
}
/** AX-WLD-015 */
export function renameWorldEntity(session: WorldSceneSession, expectedRevision: number, entityId: string, name: string): WorldSceneDocument {
    const state = requireSession(session);
    if (!Number.isSafeInteger(expectedRevision) || expectedRevision !== state.document.revision || !uuid.test(entityId) || !validName(name))
        throw new RangeError("World entity rename is invalid");
    let found = false;
    const entities = state.document.entities.map(entity => {
        if (entity.id !== entityId)
            return entity;
        if (entity.locked)
            throw new RangeError("Locked world entity cannot be renamed");
        found = true;
        return Object.freeze({ ...entity, name });
    });
    if (!found)
        throw new RangeError("World entity is missing");
    return publish(state, entities);
}
/** AX-WLD-016 */
export function reparentWorldEntity(session:
WorldSceneSession, expectedRevision: number, entityId: string, parentId: string | null, siblingOrder: number): WorldSceneDocument {
    const state = requireSession(session);
    if (!Number.isSafeInteger(expectedRevision) || expectedRevision !== state.document.revision || !uuid.test(entityId)
        || parentId !== null && !uuid.test(parentId) || !Number.isSafeInteger(siblingOrder) || siblingOrder < 0)
        throw new RangeError("World entity reparent is invalid");
    const byId = new Map(state.document.entities.map(entity => [entity.id, entity])), target = byId.get(entityId);
    if (target === undefined || target.locked || parentId === entityId || parentId !== null && !byId.has(parentId))
        throw new RangeError("World entity reparent target is invalid");
    let cursor = parentId;
    while (cursor !== null) {
        if (cursor === entityId)
            throw new RangeError("World entity reparent would create a cycle");
        cursor = byId.get(cursor)!.parentId;
    }
    const destinationCount = state.document.entities.filter(entity => entity.parentId === parentId && entity.id !== entityId).length;
    if (siblingOrder > destinationCount)
        throw new RangeError("World entity sibling position is invalid");
    const without = normalizeOrders(state.document.entities.filter(entity => entity.id !== entityId));
    const shifted = without.map(entity => entity.parentId === parentId && entity.siblingOrder >= siblingOrder
        ? Object.freeze({ ...entity, siblingOrder: entity.siblingOrder + 1 }) : entity);
    return publish(state, [...shifted, Object.freeze({ ...target, parentId, siblingOrder })]);
}
function collectReferences(value:
unknown, path: string, targets: ReadonlySet<string>, output: WorldEntityReferenceImpact[], sourceEntityId: string, componentKind: string): void {
    if (typeof value === "string") {
        if (targets.has(value))
            output.push(Object.freeze({ sourceEntityId, componentKind, fieldPath: path, targetEntityId: value }));
        return;
    }
    if (typeof value !== "object" || value === null)
        return;
    if (Array.isArray(value))
        value.forEach((child, index) => collectReferences(child, `${path}[${index}]`, targets, output, sourceEntityId, componentKind));
    else
        Object.entries(value).forEach(([key,
        child]) => collectReferences(child, path.length === 0 ? key : `${path}.${key}`, targets, output, sourceEntityId, componentKind));
}
/** AX-WLD-017 */
export function previewDeleteWorldEntity(session: WorldSceneSession, entityId: string): WorldEntityDeletePreview {
    const state = requireSession(session), byId = new Map(state.document.entities.map(entity => [entity.id, entity])), root = byId.get(entityId);
    if (!uuid.test(entityId) || root === undefined || root.locked)
        throw new RangeError("World entity deletion target is invalid");
    const deleted = new Set([entityId]);
    let changed = true;
    while (changed) {
        changed = false;
        for (const entity of state.document.entities)
            if (entity.parentId !== null && deleted.has(entity.parentId) && !deleted.has(entity.id)) {
                deleted.add(entity.id);
                changed = true;
            }
    }
    const externalReferences: WorldEntityReferenceImpact[] = [];
    for (const entity of state.document.entities)
        if (!deleted.has(entity.id))
            for (const component of entity.components)
                collectReferences(component.payload, "", deleted, externalReferences, entity.id, component.kind);
    externalReferences.sort((a, b) => `${a.sourceEntityId}\0${a.componentKind}\0${a.fieldPath}`
        .localeCompare(`${b.sourceEntityId}\0${b.componentKind}\0${b.fieldPath}`));
    const preview = Object.freeze({ sceneId: state.document.sceneId, revision: state.document.revision, rootEntityId: entityId,
        deletedEntityIds: Object.freeze([...deleted].sort()), externalReferences: Object.freeze(externalReferences) });
    previews.add(preview);
    return preview;
}
/** AX-WLD-018 */
export function deleteWorldEntity(session: WorldSceneSession, expectedRevision: number, preview: WorldEntityDeletePreview): WorldSceneDocument {
    const state = requireSession(session);
    if (!Number.isSafeInteger(expectedRevision) || expectedRevision !== state.document.revision || !previews.has(preview)
        || preview.sceneId !== state.document.sceneId || preview.revision !== state.document.revision || preview.externalReferences.length !== 0)
        throw new RangeError("World entity deletion preview is stale or blocked");
    const deleted = new Set(preview.deletedEntityIds);
    return publish(state, normalizeOrders(state.document.entities.filter(entity => !deleted.has(entity.id))));
}
/** AX-WLD-021 */
export function addWorldEntityComponent(session:
WorldSceneSession, expectedRevision: number, entityId: string, record: SceneComponentRecord): WorldSceneDocument {
    const state = requireSession(session);
    if (!Number.isSafeInteger(expectedRevision) || expectedRevision !== state.document.revision || typeof record !== "object" || record === null
        || !Object.isFrozen(record))
        throw new RangeError("World component addition is invalid");
    const target = findEditableEntity(state, entityId, false);
    if (target.components.some(component => component.kind === record.kind))
        throw new RangeError("World component is duplicated");
    const entities = state.document.entities.map(entity => entity.id === entityId
        ? Object.freeze({ ...entity, components: Object.freeze([...entity.components, record]) }) as WorldSceneEntity : entity);
    return publish(state, entities);
}
/** AX-WLD-022 */
export function removeWorldEntityComponent(session: WorldSceneSession, expectedRevision: number, entityId: string, componentKind: string): WorldSceneDocument {
    const state = requireSession(session);
    if (!Number.isSafeInteger(expectedRevision) || expectedRevision !== state.document.revision || !kindPattern.test(componentKind)
        || componentKind === "world.identity" || componentKind === "world.transform")
        throw new RangeError("World component removal is invalid");
    const target = findEditableEntity(state, entityId, false);
    if (!target.components.some(component => component.kind === componentKind))
        throw new RangeError("World component is missing");
    for (const entity of state.document.entities)
        for (const component of entity.components) {
            const schema = resolveComponentSchema(state.registry, component.kind, component.version);
            for (const field of schema?.fields ?? [])
                if (field.type === "entity" && field.entityComponent === componentKind
                    && (component.payload as Record<string, unknown>)[field.name] === entityId)
                    throw new RangeError("World component is required by an entity reference");
        }
    const entities = state.document.entities.map(entity => entity.id === entityId
        ? Object.freeze({ ...entity, components: Object.freeze(entity.components.filter(component => component.kind !== componentKind)) }) : entity);
    return publish(state, entities);
}
/** AX-WLD-023 */
export function resetWorldEntityComponent(session: WorldSceneSession, expectedRevision: number, entityId: string, componentKind: string): WorldSceneDocument {
    const state = requireSession(session);
    if (!Number.isSafeInteger(expectedRevision) || expectedRevision !== state.document.revision || !kindPattern.test(componentKind))
        throw new RangeError("World component reset is invalid");
    const target = findEditableEntity(state, entityId, false), component = target.components.find(value => value.kind === componentKind);
    if (component === undefined)
        throw new RangeError("World component is missing");
    const schema = resolveComponentSchema(state.registry, component.kind, component.version);
    if (schema === null)
        throw new RangeError("Unknown world component cannot be reset");
    const payload: Record<string, unknown> = {};
    for (const field of schema.fields)
        payload[field.name] = field.defaultValue;
    const record = Object.freeze({ kind: component.kind, version: component.version, payload: Object.freeze(payload), known: true });
    const entities = state.document.entities.map(entity => entity.id === entityId ? Object.freeze({ ...entity,
        components: Object.freeze(entity.components.map(value => value.kind === componentKind ? record : value)) }) : entity);
    return publish(state, entities);
}
/** AX-WLD-024 */
export function commitWorldEntityState(session: WorldSceneSession, expectedRevision: number, entityId: string, value: Readonly<{
    enabled: boolean;
    visible: boolean;
    locked: boolean;
}>): WorldSceneDocument {
    const state = requireSession(session);
    if (!Number.isSafeInteger(expectedRevision) || expectedRevision !== state.document.revision || typeof value !== "object" || value === null
        || !Object.isFrozen(value) || Object.keys(value).sort().join("\0") !== "enabled\0locked\0visible"
        || typeof value.enabled !== "boolean" || typeof value.visible !== "boolean" || typeof value.locked !== "boolean")
        throw new RangeError("World entity state is invalid");
    const target = findEditableEntity(state, entityId, true);
    if (target.locked && (value.locked || value.enabled !== target.enabled || value.visible !== target.visible))
        throw new RangeError("Locked world entity must be unlocked first");
    const entities = state.document.entities.map(entity => entity.id === entityId ? Object.freeze({ ...entity, ...value }) : entity);
    return publish(state, entities);
}
/** AX-WLD-027 */
export function replaceWorldSceneSessionDocument(session: WorldSceneSession, documentValue: WorldSceneDocument): WorldSceneDocument {
    const state = requireSession(session), candidate = revalidate(state.registry, documentValue);
    state.document = candidate;
    state.undo.length = 0;
    state.redo.length = 0;
    return candidate;
}
/** AX-WLD-028 */
export function commitWorldSelectionComponentFields(session: WorldSceneSession,
expectedRevision: number, entityIds: readonly string[], componentKind: string, patch: Readonly<Record<string, unknown>>): WorldSceneDocument {
    const state = requireSession(session), patchKeys = typeof patch === "object" && patch !== null && !Array.isArray(patch)
        ? Object.keys(patch) : [];
    if (!Number.isSafeInteger(expectedRevision) || expectedRevision !== state.document.revision || !Array.isArray(entityIds)
        || !Object.isFrozen(entityIds) || entityIds.length < 1 || entityIds.length > 512 || new Set(entityIds).size !== entityIds.length
        || entityIds.some(entityId => typeof entityId !== "string" || !uuid.test(entityId)) || !kindPattern.test(componentKind)
        || typeof patch !== "object" || patch === null || Array.isArray(patch) || !Object.isFrozen(patch)
        || Object.getPrototypeOf(patch) !== Object.prototype || patchKeys.length < 1 || patchKeys.length > 64
        || patchKeys.some(key => !fieldPattern.test(key)))
        throw new RangeError("World selection field transaction is invalid");
    const targets = new Set(entityIds), found = new Set<string>();
    const entities = state.document.entities.map(entity => {
        if (!targets.has(entity.id))
            return entity;
        if (entity.locked)
            throw new RangeError("Locked world entity cannot be edited");
        let matched = false;
        const components = entity.components.map(component => {
            if (component.kind !== componentKind)
                return component;
            matched = true;
            if (typeof component.payload !== "object" || component.payload === null || Array.isArray(component.payload))
                throw new TypeError("World component payload cannot be edited");
            return Object.freeze({ kind: component.kind, version: component.version, known: component.known,
                payload: Object.freeze({ ...(component.payload as Record<string, unknown>), ...patch }) });
        });
        if (!matched)
            throw new RangeError("World selection component is missing");
        found.add(entity.id);
        return Object.freeze({ ...entity, components: Object.freeze(components) });
    });
    if (found.size !== targets.size)
        throw new RangeError("World selection target is missing");
    return publish(state, entities);
}
/** AX-WLD-042 */
export function repairWorldEntityReferences(session: WorldSceneSession,
expectedRevision: number, entityIds: readonly string[], componentKind: string, fieldName: string, replacementEntityId: string): WorldSceneDocument {
    const state = requireSession(session);
    if (!Number.isSafeInteger(expectedRevision) || expectedRevision !== state.document.revision
        || !Array.isArray(entityIds) || !Object.isFrozen(entityIds) || entityIds.length < 1 || entityIds.length > 512
        || new Set(entityIds).size !== entityIds.length || entityIds.some(value => !uuid.test(value))
        || !kindPattern.test(componentKind) || !fieldPattern.test(fieldName) || !uuid.test(replacementEntityId))
        throw new RangeError("World entity reference repair is invalid");
    const replacement = state.document.entities.find(entity => entity.id === replacementEntityId);
    if (replacement === undefined)
        throw new RangeError("World entity reference replacement is missing");
    const targets = new Set(entityIds), found = new Set<string>();
    const entities = state.document.entities.map(entity => {
        if (!targets.has(entity.id))
            return entity;
        if (entity.locked)
            throw new RangeError("Locked world entity cannot be edited");
        const components = entity.components.map(component => {
            if (component.kind !== componentKind)
                return component;
            const schema = resolveComponentSchema(state.registry, component.kind, component.version);
            const field = schema?.fields.find(candidate => candidate.name === fieldName);
            if (field?.type !== "entity" || typeof component.payload !== "object" || component.payload === null
                || Array.isArray(component.payload))
                throw new RangeError("World entity reference field is unavailable");
            if (field.entityComponent !== undefined
                && !replacement.components.some(candidate => candidate.kind === field.entityComponent))
                throw new RangeError("World entity reference replacement violates its component constraint");
            found.add(entity.id);
            return Object.freeze({ ...component, payload: Object.freeze({ ...(component.payload as Record<string, unknown>),
                    [fieldName]: replacementEntityId }) });
        });
        return Object.freeze({ ...entity, components: Object.freeze(components) });
    });
    if (found.size !== targets.size)
        throw new RangeError("World entity reference source is missing");
    return publish(state, entities);
}
/** AX-WLD-044 */
export function commitWorldLayerVisibility(session: WorldSceneSession, expectedRevision: number, layer: string, visible: boolean): WorldSceneDocument {
    const state = requireSession(session), normalized = typeof layer === "string" ? layer.normalize("NFC").trim() : "";
    if (!Number.isSafeInteger(expectedRevision) || expectedRevision !== state.document.revision
        || normalized.length < 1 || normalized.length > 256 || typeof visible !== "boolean")
        throw new RangeError("World layer visibility transaction is invalid");
    let matched = 0;
    const entities = state.document.entities.map(entity => {
        const organization = entity.components.find(component => component.kind === "world.organization")?.payload;
        const values = typeof organization === "object" && organization !== null ? organization as Record<string, unknown> : null;
        if (values?.["layer"] !== normalized)
            return entity;
        if (entity.locked)
            throw new RangeError("Locked world layer entity cannot change visibility");
        matched += 1;
        return entity.visible === visible ? entity : Object.freeze({ ...entity, visible });
    });
    if (matched === 0)
        throw new RangeError("World layer has no entities");
    return publish(state, entities);
}
/** AX-WLD-046 */
export function commitWorldSelectionTranslation(session: WorldSceneSession, expectedRevision:
number, entityIds: readonly string[], axis: 0 | 1 | 2, value: number, space: WorldTransformSpace, pivot: WorldTransformPivot): WorldSceneDocument {
    const state = requireSession(session);
    if (!Number.isSafeInteger(expectedRevision) || expectedRevision !== state.document.revision)
        throw new RangeError("World translation revision is stale");
    const patches = composeWorldSelectionTranslations(state.document, entityIds, axis, value, space, pivot);
    const byId = new Map(patches.map(patch => [patch.entityId, patch]));
    const entities = state.document.entities.map(entity => {
        const patch = byId.get(entity.id);
        if (patch === undefined)
            return entity;
        const components = entity.components.map(component => component.kind !== "world.transform" ? component
            : Object.freeze({ ...component, payload: Object.freeze({ ...(component.payload as Record<string, unknown>),
                    positionX: patch.positionX, positionY: patch.positionY, positionZ: patch.positionZ }) }));
        return Object.freeze({ ...entity, components: Object.freeze(components) });
    });
    return publish(state, entities);
}
/** AX-WLD-057 */
export function commitWorldSelectionTransformAxisDelta(session: WorldSceneSession,
expectedRevision: number, entityIds: readonly string[], mode: "rotate" | "scale", axis: 0 | 1 | 2, delta: number): WorldSceneDocument {
    const state = requireSession(session);
    if (!Number.isSafeInteger(expectedRevision) || expectedRevision !== state.document.revision || !Array.isArray(entityIds)
        || !Object.isFrozen(entityIds) || entityIds.length < 1 || entityIds.length > 512 || new Set(entityIds).size !== entityIds.length
        || entityIds.some(value => !uuid.test(value)) || ![0, 1, 2].includes(axis) || !Number.isFinite(delta)
        || mode === "rotate" && (delta < -360 || delta > 360) || mode === "scale" && (delta <= -1 || delta > 999))
        throw new RangeError("World transform-axis transaction is invalid");
    const targets = new Set(entityIds), found = new Set<string>(), field = `${mode === "rotate" ? "rotation" : "scale"}${"XYZ"[axis]}`;
    const entities = state.document.entities.map(entity => {
        if (!targets.has(entity.id))
            return entity;
        found.add(entity.id);
        if (entity.locked)
            throw new RangeError("World transform target is locked");
        const components = entity.components.map(component => {
            if (component.kind !== "world.transform")
                return component;
            const payload = component.payload as Record<string, unknown>, prior = payload[field];
            if (typeof prior !== "number" || !Number.isFinite(prior))
                throw new TypeError("World transform field is invalid");
            const next = mode === "rotate" ? prior + delta : prior * (1 + delta);
            if (mode === "rotate" && (next < -360 || next > 360) || mode === "scale" && (next < .000001 || next > 100000))
                throw new RangeError("World transform-axis result is outside schema bounds");
            return Object.freeze({ ...component, payload: Object.freeze({ ...payload, [field]: next }) });
        });
        return Object.freeze({ ...entity, components: Object.freeze(components) });
    });
    if (found.size !== targets.size)
        throw new RangeError("World transform selection is missing");
    return publish(state, entities);
}
/** AX-WLD-047 */
export function commitWorldSelectionState(session: WorldSceneSession, expectedRevision:
number, entityIds: readonly string[], patch: Readonly<Partial<Pick<WorldSceneEntity, "enabled" | "visible" | "locked">>>): WorldSceneDocument {
    const state = requireSession(session), keys = typeof patch === "object" && patch !== null ? Object.keys(patch) : [];
    if (!Number.isSafeInteger(expectedRevision) || expectedRevision !== state.document.revision
        || !Array.isArray(entityIds) || !Object.isFrozen(entityIds) || entityIds.length < 1 || entityIds.length > 512
        || new Set(entityIds).size !== entityIds.length || entityIds.some(value => !uuid.test(value))
        || !Object.isFrozen(patch) || keys.length < 1 || keys.some(key => !["enabled", "visible", "locked"].includes(key))
        || keys.some(key => typeof (patch as Record<string, unknown>)[key] !== "boolean"))
        throw new RangeError("World selection state transaction is invalid");
    const targets = new Set(entityIds), found = new Set<string>();
    const entities = state.document.entities.map(entity => {
        if (!targets.has(entity.id))
            return entity;
        if (entity.locked && patch.locked !== false && (patch.enabled !== undefined || patch.visible !== undefined))
            throw new RangeError("Locked world entity state cannot be edited");
        found.add(entity.id);
        return Object.freeze({ ...entity, ...patch });
    });
    if (found.size !== targets.size)
        throw new RangeError("World selection state target is missing");
    return publish(state, entities);
}
/** AX-WLD-049 */
export function commitWorldSelectionArrangement(session: WorldSceneSession,
expectedRevision: number, entityIds: readonly string[], axis: 0 | 1 | 2, space: WorldTransformSpace, mode: WorldArrangementMode): WorldSceneDocument {
    const state = requireSession(session);
    if (!Number.isSafeInteger(expectedRevision) || expectedRevision !== state.document.revision)
        throw new RangeError("World arrangement revision is stale");
    const patches = arrangeWorldSelectionTranslations(state.document, entityIds, axis, space, mode);
    const byId = new Map(patches.map(patch => [patch.entityId, patch]));
    return publish(state, state.document.entities.map(entity => {
        const patch = byId.get(entity.id);
        if (patch === undefined)
            return entity;
        return Object.freeze({ ...entity, components: Object.freeze(entity.components.map(component => component.kind !== "world.transform"
                ? component : Object.freeze({ ...component, payload: Object.freeze({ ...(component.payload as Record<string, unknown>),
                    positionX: patch.positionX, positionY: patch.positionY, positionZ: patch.positionZ }) }))) });
    }));
}
function remapReferences(value: unknown, mappings: ReadonlyMap<string, string>): unknown {
    if (typeof value === "string")
        return mappings.get(value) ?? value;
    if (Array.isArray(value))
        return Object.freeze(value.map(child => remapReferences(child, mappings)));
    if (typeof value === "object" && value !== null)
        return Object.freeze(Object.fromEntries(Object.entries(value).map(([key, child]) => [key, remapReferences(child, mappings)])));
    return value;
}
/** AX-WLD-029 */
export function duplicateWorldEntitySubtrees(session: WorldSceneSession,
expectedRevision: number, rootEntityIds: readonly string[], mappings: readonly WorldEntityDuplicateMapping[], nameSuffix: string): WorldSceneDocument {
    const state = requireSession(session);
    if (!Number.isSafeInteger(expectedRevision) || expectedRevision !== state.document.revision || !Array.isArray(rootEntityIds)
        || !Object.isFrozen(rootEntityIds) || rootEntityIds.length < 1 || rootEntityIds.length > 512
        || new Set(rootEntityIds).size !== rootEntityIds.length || rootEntityIds.some(id => typeof id !== "string" || !uuid.test(id))
        || !Array.isArray(mappings) || !Object.isFrozen(mappings) || typeof nameSuffix !== "string" || nameSuffix.length > 64)
        throw new RangeError("World duplication input is invalid");
    const byId = new Map(state.document.entities.map(entity => [entity.id, entity])), roots = new Set(rootEntityIds), closure = new Set<string>();
    for (const rootId of roots) {
        const root = byId.get(rootId);
        if (root === undefined || root.locked)
            throw new RangeError("World duplication root is unavailable");
        let cursor = root.parentId;
        while (cursor !== null) {
            if (roots.has(cursor))
                throw new RangeError("World duplication roots overlap");
            cursor = byId.get(cursor)!.parentId;
        }
        closure.add(rootId);
    }
    let changed = true;
    while (changed) {
        changed = false;
        for (const entity of state.document.entities)
            if (entity.parentId !== null && closure.has(entity.parentId) && !closure.has(entity.id)) {
                if (entity.locked)
                    throw new RangeError("Locked descendant cannot be duplicated");
                closure.add(entity.id);
                changed = true;
            }
    }
    if (mappings.length !== closure.size || state.document.entities.length + closure.size > 65536)
        throw new RangeError("World duplication mapping is incomplete");
    const idMap = new Map<string, string>(), newIds = new Set<string>();
    for (const mapping of mappings) {
        if (typeof mapping !== "object" || mapping === null || !Object.isFrozen(mapping) || !closure.has(mapping.sourceId)
            || !uuid.test(mapping.newId) || byId.has(mapping.newId) || newIds.has(mapping.newId) || idMap.has(mapping.sourceId))
            throw new RangeError("World duplication mapping is invalid");
        idMap.set(mapping.sourceId, mapping.newId);
        newIds.add(mapping.newId);
    }
    const rootOffsets = new Map<string | null, number>();
    const duplicates = state.document.entities.filter(entity => closure.has(entity.id)).map(entity => {
        const isRoot = roots.has(entity.id), parentId = isRoot ? entity.parentId : idMap.get(entity.parentId!)!;
        const siblingOrder = isRoot ? rootOffsets.get(parentId)
            ?? state.document.entities.filter(value => value.parentId === parentId).length : entity.siblingOrder;
        if (isRoot)
            rootOffsets.set(parentId, siblingOrder + 1);
        return Object.freeze({ ...entity, id: idMap.get(entity.id)!, name: isRoot ? `${entity.name}${nameSuffix}` : entity.name,
            parentId, siblingOrder, components: Object.freeze(entity.components.map(component => Object.freeze({ kind: component.kind,
                version: component.version, payload: remapReferences(component.payload, idMap), known: component.known }))) });
    });
    return publish(state, normalizeOrders([...state.document.entities, ...duplicates]));
}
/** AX-WLD-030 */
export function groupWorldEntities(session:
WorldSceneSession, expectedRevision: number, entityIds: readonly string[], group: NewWorldSceneEntity): WorldSceneDocument {
    const state = requireSession(session);
    if (!Number.isSafeInteger(expectedRevision) || expectedRevision !== state.document.revision || !Array.isArray(entityIds)
        || !Object.isFrozen(entityIds) || entityIds.length < 1 || entityIds.length > 512 || new Set(entityIds).size !== entityIds.length
        || typeof group !== "object" || group === null || !Object.isFrozen(group) || state.document.entities.some(entity => entity.id === group.id))
        throw new RangeError("World grouping input is invalid");
    const selected = new Set(entityIds), targets = state.document.entities.filter(entity => selected.has(entity.id));
    if (targets.length !== selected.size || targets.some(entity => entity.locked || entity.parentId !== targets[0]!.parentId)
        || group.parentId !== targets[0]!.parentId || targets.some(entity => {
        let cursor = entity.parentId;
        while (cursor !== null) {
            if (selected.has(cursor))
                return true;
            cursor = state.document.entities.find(value => value.id === cursor)!.parentId;
        }
        return false;
    }))
        throw new RangeError("World grouping selection is incompatible");
    const parentId = targets[0]!.parentId, insertion = Math.min(...targets.map(entity => entity.siblingOrder));
    const moved = state.document.entities.map(entity => selected.has(entity.id) ? Object.freeze({ ...entity, parentId: group.id,
        siblingOrder: targets.slice().sort((a, b) => a.siblingOrder - b.siblingOrder).findIndex(value => value.id === entity.id) }) : entity);
    return publish(state, normalizeOrders([...moved, Object.freeze({ ...group, parentId, siblingOrder: insertion }) as WorldSceneEntity]));
}
/** AX-WLD-040 */
export function commitWorldPrefabPositionOverride(session:
WorldSceneSession, expectedRevision: number, entityId: string, axis: "x" | "y" | "z", value: number | null): WorldSceneDocument {
    const state = requireSession(session);
    if (!Number.isSafeInteger(expectedRevision) || expectedRevision !== state.document.revision || !uuid.test(entityId)
        || !["x", "y", "z"].includes(axis) || value !== null && (!Number.isFinite(value) || Math.abs(value) > 100000))
        throw new RangeError("World prefab position override is invalid");
    const target = findEditableEntity(state, entityId, false), prefab = target.components.find(component =>
    component.kind === "world.prefab-instance"), transform = target.components.find(component => component.kind === "world.transform");
    if (prefab === undefined || transform === undefined || typeof prefab.payload !== "object" || prefab.payload === null
        || typeof transform.payload !== "object" || transform.payload === null)
        throw new RangeError("World prefab override target is invalid");
    const suffix = axis.toUpperCase(), prefabPayload = prefab.payload as Record<string, unknown>, transformField
    = `position${suffix}`, baseField = `basePosition${suffix}`, flagField = `hasPosition${suffix}Override`, base = prefabPayload[baseField];
    if (typeof base !== "number" || !Number.isFinite(base))
        throw new RangeError("World prefab base position is unavailable");
    const entities = state.document.entities.map(entity => entity.id !== entityId ? entity : Object.freeze({ ...entity,
        components: Object.freeze(entity.components.map(component => component.kind === "world.prefab-instance"
            ? Object.freeze({ ...component, payload: Object.freeze({ ...(component.payload as Record<string, unknown>),
                    [flagField]: value !== null }) }) : component.kind === "world.transform"
            ? Object.freeze({ ...component, payload: Object.freeze({ ...(component.payload as Record<string, unknown>),
                    [transformField]: value ?? base }) }) : component)) }));
    return publish(state, entities);
}
/** AX-WLD-055 */
export function propagateWorldPrefabSelection(session:
WorldSceneSession, expectedRevision: number, entityIds: readonly string[], nextAssetId: string, variantName: string): WorldSceneDocument {
    const state = requireSession(session);
    if (!Number.isSafeInteger(expectedRevision) || expectedRevision !== state.document.revision
        || !Array.isArray(entityIds) || !Object.isFrozen(entityIds) || entityIds.length < 1 || entityIds.length > 512
        || new Set(entityIds).size !== entityIds.length || entityIds.some(id => !uuid.test(id))
        || !uuid.test(nextAssetId) || !/^[\p{L}\p{N}][\p{L}\p{N} ._-]{0,63}$/u.test(variantName))
        throw new RangeError("World prefab propagation input is invalid");
    const selected = new Set(entityIds);
    for (const id of selected) {
        const entity = findEditableEntity(state, id, false);
        if (!entity.components.some(component => component.kind === "world.prefab-instance"))
            throw new RangeError("World prefab propagation target is unavailable");
    }
    const entities = state.document.entities.map(entity => !selected.has(entity.id) ? entity : Object.freeze({
        ...entity,
        components: Object.freeze(entity.components.map(component => component.kind !== "world.prefab-instance"
            ? component : Object.freeze({ ...component, payload: Object.freeze({
                ...(component.payload as Record<string, unknown>), assetId: nextAssetId, variantName
            }) })))
    }));
    return publish(state, entities);
}
/** AX-WLD-056 */
export function unpackWorldPrefabSelection(session: WorldSceneSession, expectedRevision: number, entityIds: readonly string[]): WorldSceneDocument {
    const state = requireSession(session);
    if (!Number.isSafeInteger(expectedRevision) || expectedRevision !== state.document.revision
        || !Array.isArray(entityIds) || !Object.isFrozen(entityIds) || entityIds.length < 1 || entityIds.length > 512
        || new Set(entityIds).size !== entityIds.length || entityIds.some(id => !uuid.test(id)))
        throw new RangeError("World prefab unpack input is invalid");
    const selected = new Set(entityIds);
    for (const id of selected)
        if (!findEditableEntity(state, id, false).components
            .some(component => component.kind === "world.prefab-instance"))
            throw new RangeError("World prefab unpack target is unavailable");
    return publish(state, state.document.entities.map(entity => !selected.has(entity.id) ? entity : Object.freeze({ ...entity,
        components: Object.freeze(entity.components.filter(component => component.kind !== "world.prefab-instance")) })));
}
