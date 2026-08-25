import { resolveComponentSchema, type ComponentSchemaRegistry } from "../world/component-schema-registry.ts";
import { destroyPrefabTemplate, type PrefabTemplate } from "../entity/prefab-template.ts";
import { createWorldSelectionPrefabTemplate, summarizeWorldPrefabOverrides } from "../world/world-prefab-authoring.ts";
import { queryWorldHierarchyWindow, summarizeWorldSelection } from "../world/world-authoring-query.ts";
import { commitWorldSelectionComponentFields,
createWorldEntity, deleteWorldEntity, previewDeleteWorldEntity, readWorldSceneSessionDocument, redoWorldSceneSession, renameWorldEntity,
reparentWorldEntity, repairWorldEntityReferences, undoWorldSceneSession, commitWorldLayerVisibility, commitWorldSelectionArrangement,
commitWorldSelectionState, commitWorldSelectionTranslation, duplicateWorldEntitySubtrees, groupWorldEntities, propagateWorldPrefabSelection,
unpackWorldPrefabSelection, type NewWorldSceneEntity, type WorldEntityDeletePreview, type WorldSceneSession } from "../world/world-scene-session.ts";
export interface WorldSceneAuthorityUi {
    readonly selectedEntityIds: readonly string[];
    readonly closed: boolean;
}
export type WorldPrefabPublisher = (template: PrefabTemplate, name: string) => Promise<void>;
interface State {
    documentValue: Document | null;
    registry: ComponentSchemaRegistry | null;
    session: WorldSceneSession | null;
    filter: HTMLInputElement | null;
    layerFilter: HTMLInputElement | null;
    collectionFilter: HTMLInputElement | null;
    name: HTMLInputElement | null;
    parent: HTMLInputElement | null;
    arrangeAxis: HTMLSelectElement | null;
    commands: HTMLElement | null;
    organization: HTMLElement | null;
    snap: HTMLInputElement | null;
    transformSpace: HTMLSelectElement | null;
    transformPivot: HTMLSelectElement | null;
    hierarchy: HTMLElement | null;
    inspector: HTMLElement | null;
    status: HTMLOutputElement | null;
    expanded: Set<string>;
    selection: readonly string[];
    inputListener: EventListener;
    clickListener: EventListener;
    commandListener: EventListener;
    inspectorListener: EventListener;
    inspectorClickListener: EventListener;
    pendingDelete: WorldEntityDeletePreview | null;
    isolated: boolean;
    prefabTemplate: PrefabTemplate | null;
    prefabPublisher: WorldPrefabPublisher | null;
    closed: boolean;
}
const states = new WeakMap<WorldSceneAuthorityUi, State>();
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/u;
function requireUi(ui: WorldSceneAuthorityUi): State {
    const state = states.get(ui);
    if (state === undefined || !Object.isFrozen(ui) || state.closed)
        throw new TypeError("World scene authority UI is closed or foreign");
    return state;
}
function validateSelection(selection: readonly string[]): readonly string[] {
    if (!Array.isArray(selection) || !Object.isFrozen(selection) || selection.length > 512)
        throw new RangeError("World scene UI selection is invalid");
    const seen = new Set<string>();
    for (const id of selection)
        if (typeof id !== "string" || !uuid.test(id) || seen.has(id))
            throw new RangeError("World scene UI selection identity is invalid");
        else
            seen.add(id);
    return Object.freeze([...selection]);
}
function defaultEntity(id: string, name: string, parentId: string | null, siblingOrder: number): NewWorldSceneEntity {
    return Object.freeze({ id, name, parentId, siblingOrder, enabled: true, visible: true, locked: false,
        components: Object.freeze([
            Object.freeze({ kind: "world.identity", version: 1, payload: Object.freeze({ enabled: true }) }),
            Object.freeze({ kind: "world.transform", version: 1, payload: Object.freeze({ positionX: 0, positionY: 0,
                    positionZ: 0, rotationX: 0, rotationY: 0, rotationZ: 0, scaleX: 1, scaleY: 1, scaleZ: 1 }) })
        ]) });
}
function runCommand(ui: WorldSceneAuthorityUi, command: string): void {
    const state = requireUi(ui), session = state.session!, scene = readWorldSceneSessionDocument(session), selected = state.selection[0] ?? null;
    try {
        if (command === "undo" || command === "redo") {
            const changed = command === "undo" ? undoWorldSceneSession(session) : redoWorldSceneSession(session);
            state.pendingDelete = null;
            render(ui);
            state.status!.textContent = changed ? `${command === "undo" ? "Undo" : "Redo"} complete` : `Nothing to ${command}`;
            return;
        }
        if (command === "isolate" || command === "clear-isolate") {
            if (command === "isolate" && state.selection.length === 0)
                throw new RangeError("Select entities to isolate");
            state.isolated = command === "isolate";
            render(ui, state.selection);
            state.status!.textContent = state.isolated ? `Isolated ${state.selection.length} entity(s)` : "Isolation cleared";
            return;
        }
        if (command === "create-prefab") {
            if (state.selection.length === 0)
                throw new RangeError("Select entities for the prefab");
            const candidate = createWorldSelectionPrefabTemplate(scene, state.selection, crypto.randomUUID().replaceAll("-", "").toLowerCase());
            const publisher = state.prefabPublisher;
            if (publisher === null) {
                destroyPrefabTemplate(candidate);
                throw new Error("Prefab project publisher is unavailable");
            }
            state.status!.textContent = `Registering prefab · ${candidate.entityCount} entities`;
            void publisher(candidate, state.name!.value.trim() || "Prefab").then(() => {
                if (state.closed) {
                    destroyPrefabTemplate(candidate);
                    return;
                }
                if (state.prefabTemplate !== null)
                    destroyPrefabTemplate(state.prefabTemplate);
                state.prefabTemplate = candidate;
                state.status!.textContent = `Prefab registered · ${candidate.entityCount} entities`;
            }, error => {
                destroyPrefabTemplate(candidate);
                if (!state.closed)
                    state.status!.textContent = error instanceof Error ? error.message : "Prefab registration failed";
            });
            return;
        }
        const name = state.name!.value.trim();
        if (command === "create-root" || command === "create-child") {
            if (name.length === 0)
                throw new RangeError("Enter an entity name");
            const parentId = command === "create-child" ? selected : null;
            if (command === "create-child" && parentId === null)
                throw new RangeError("Select a parent entity first");
            const siblingOrder = scene.entities.filter(entity => entity.parentId === parentId).length;
            const id = crypto.randomUUID().toLowerCase();
            createWorldEntity(session, scene.revision, defaultEntity(id, name, parentId, siblingOrder));
            state.pendingDelete = null;
            if (parentId !== null)
                state.expanded.add(parentId);
            render(ui, Object.freeze([id]));
            state.status!.textContent = `Created ${name}`;
            return;
        }
        if (selected === null)
            throw new RangeError("Select one entity first");
        if (command === "rename")
            renameWorldEntity(session, scene.revision, selected, name);
        else if (command === "duplicate") {
            const roots = new Set(state.selection), closure = new Set(state.selection);
            let changed = true;
            while (changed) {
                changed = false;
                for (const entity of scene.entities)
                    if (entity.parentId !== null && closure.has(entity.parentId) && !closure.has(entity.id)) {
                        closure.add(entity.id);
                        changed = true;
                    }
            }
            const rootIds = Object.freeze(state.selection.filter(entityId => {
                let parentId = scene.entities.find(entity => entity.id === entityId)!.parentId;
                while (parentId !== null) {
                    if (roots.has(parentId))
                        return false;
                    parentId = scene.entities.find(entity => entity.id === parentId)!.parentId;
                }
                return true;
            })), mappings = Object.freeze([...closure].map(sourceId => Object.freeze({ sourceId, newId: crypto.randomUUID().toLowerCase() })));
            duplicateWorldEntitySubtrees(session, scene.revision, rootIds, mappings, " Copy");
            render(ui, Object.freeze(mappings.filter(mapping => rootIds.includes(mapping.sourceId)).map(mapping => mapping.newId)));
            state.status!.textContent = `Duplicated ${closure.size} entity(s)`;
            return;
        }
        else if (command === "group") {
            if (name.length === 0)
                throw new RangeError("Enter a group name");
            const targets = scene.entities.filter(entity => state.selection.includes(entity.id)), parentId = targets[0]?.parentId ?? null;
            const siblingOrder = targets.length === 0 ? 0 : Math.min(...targets.map(entity => entity.siblingOrder));
            const groupId = crypto.randomUUID().toLowerCase();
            groupWorldEntities(session, scene.revision, state.selection, defaultEntity(groupId, name, parentId, siblingOrder));
            state.expanded.add(groupId);
            render(ui, Object.freeze([groupId]));
            state.status!.textContent = `Grouped ${targets.length} entity(s)`;
            return;
        }
        else if (command === "reparent-root")
            reparentWorldEntity(session, scene.revision, selected, null, scene.entities.filter(entity => entity.parentId === null
                && entity.id !== selected).length);
        else if (command === "reparent") {
            const parentId = state.parent!.value.trim();
            reparentWorldEntity(session, scene.revision, selected, parentId, scene.entities.filter(entity => entity.parentId === parentId && entity.id !== selected).length);
            state.expanded.add(parentId);
        }
        else if (["hide", "show", "lock", "unlock"].includes(command))
            commitWorldSelectionState(session, scene.revision, state.selection, Object.freeze(command === "hide" ? { visible: false }
                : command === "show" ? { visible: true } : command === "lock" ? { locked: true } : { locked: false }));
        else if (["align-minimum", "align-center", "align-maximum", "distribute"].includes(command))
            commitWorldSelectionArrangement(session, scene.revision, state.selection,
            Number(state.arrangeAxis!.value) as 0 | 1 | 2, state.transformSpace!.value as "local" | "world", command === "distribute" ? "distribute"
                : command.slice(6) as "minimum" | "center" | "maximum");
        else if (command === "delete") {
            const preview = previewDeleteWorldEntity(session, selected);
            if (preview.externalReferences.length > 0) {
                state.pendingDelete = null;
                state.status!.textContent = `Delete blocked · ${preview.externalReferences.length} external reference(s)`;
                return;
            }
            if (state.pendingDelete?.rootEntityId !== selected || state.pendingDelete.revision !== scene.revision) {
                state.pendingDelete = preview;
                state.status!.textContent = `Delete ${preview.deletedEntityIds.length} entity(s)? Press Delete again to confirm`;
                return;
            }
            deleteWorldEntity(session, scene.revision, state.pendingDelete);
            state.pendingDelete = null;
            render(ui, Object.freeze([]));
            state.status!.textContent = `Deleted ${preview.deletedEntityIds.length} entity(s)`;
            return;
        }
        else
            throw new RangeError("World entity command is unsupported");
        state.pendingDelete = null;
        render(ui, Object.freeze([selected]));
        state.status!.textContent = command === "rename" ? `Renamed to ${name}` : "Moved entity to scene root";
    }
    catch (error) {
        state.pendingDelete = null;
        state.status!.textContent = error instanceof Error ? error.message : "World entity command failed";
    }
}
function commitInspectorField(ui: WorldSceneAuthorityUi, input: HTMLInputElement): void {
    const state = requireUi(ui), componentKind
    = input.dataset["componentKind"], fieldName = input.dataset["fieldName"], numeric = input.type === "number", boolean = input.type === "checkbox",
    value = numeric ? input.valueAsNumber : boolean ? input.checked : input.value.normalize("NFC").trim(), snap = state.snap!.valueAsNumber;
    try {
        if (componentKind === undefined || fieldName === undefined || numeric && !Number.isFinite(value)
            || !numeric && !boolean && (typeof value !== "string" || value.length < 1 || value.length > 256)
            || !Number.isFinite(snap) || snap < 0 || snap > 100000)
            throw new RangeError("Transform value or snap step is invalid");
        const snappedValue = numeric && snap !== 0 ? Math.round((value as number) / snap) * snap : value;
        const normalized = Object.is(snappedValue, -0) ? 0 : snappedValue;
        const scene = readWorldSceneSessionDocument(state.session!);
        const axis = fieldName === "positionX" ? 0 : fieldName === "positionY" ? 1 : fieldName === "positionZ" ? 2 : -1;
        if (componentKind === "world.transform" && axis >= 0 && numeric
            && (state.transformSpace!.value === "world" || state.transformPivot!.value === "median"))
            commitWorldSelectionTranslation(state.session!, scene.revision, state.selection, axis as 0
            | 1 | 2, normalized as number, state.transformSpace!.value as "local" | "world", state.transformPivot!.value as "individual" | "median");
        else
            commitWorldSelectionComponentFields(state.session!, scene.revision, state.selection, componentKind, Object.freeze({ [fieldName]: normalized }));
        render(ui, state.selection);
        state.status!.textContent = `Updated ${state.selection.length} entity transform(s)`;
    }
    catch (error) {
        state.status!.textContent = error instanceof Error ? error.message : "Transform edit failed";
        render(ui, state.selection);
    }
}
function commitReferenceField(ui: WorldSceneAuthorityUi, select: HTMLSelectElement): void {
    const state = requireUi(ui), componentKind = select.dataset["componentKind"], fieldName = select.dataset["fieldName"];
    try {
        if (componentKind === undefined || fieldName === undefined || !uuid.test(select.value))
            throw new RangeError("Choose a valid entity reference");
        const scene = readWorldSceneSessionDocument(state.session!);
        repairWorldEntityReferences(state.session!, scene.revision, state.selection, componentKind, fieldName, select.value);
        render(ui, state.selection);
        state.status!.textContent = `Repaired reference on ${state.selection.length} entity(s)`;
    }
    catch (error) {
        state.status!.textContent = error instanceof Error ? error.message : "Reference repair failed";
        render(ui, state.selection);
    }
}
function render(ui: WorldSceneAuthorityUi, replacement?: readonly string[]): void {
    const state = requireUi(ui), scene = readWorldSceneSessionDocument(state.session!), validIds = new Set(scene.entities.map(entity => entity.id));
    const selection = validateSelection(replacement ?? state.selection).filter(id => validIds.has(id)), documentValue = state.documentValue!;
    const hierarchyFragment = documentValue.createDocumentFragment(), inspectorFragment = documentValue.createDocumentFragment();
    const windowValue = queryWorldHierarchyWindow(scene, Object.freeze({ filter: state.filter!.value,
        layer: state.layerFilter!.value, collection: state.collectionFilter!.value,
        isolatedEntityIds: state.isolated ? state.selection : Object.freeze([]),
        expandedEntityIds: Object.freeze([...state.expanded]), start: 0, count: 128 }));
    for (const row of windowValue.rows) {
        const item = documentValue.createElement("button"),
        disclosure = documentValue.createElement("span"), name = documentValue.createElement("span"), flags = documentValue.createElement("small");
        item.type = "button";
        item.className = "world-entity-row";
        item.dataset["entityId"] = row.entityId;
        item.setAttribute("role", "treeitem");
        item.setAttribute("aria-level", String(row.depth + 1));
        item.setAttribute("aria-selected", String(selection.includes(row.entityId)));
        if (row.hasChildren)
            item.setAttribute("aria-expanded", String(row.expanded));
        item.style.paddingLeft = `${Math.min(row.depth, 32) * 12 + 4}px`;
        disclosure.textContent = row.hasChildren ? row.expanded ? "▾" : "▸" : "·";
        disclosure.dataset["expandEntityId"] = row.hasChildren ? row.entityId : "";
        name.textContent = row.name;
        flags.textContent = `${row.locked ? "LOCK " : ""}${row.visible ? "" : "HIDDEN "}${row.enabled ? "" : "OFF"}`.trim();
        item.append(disclosure, name, flags);
        hierarchyFragment.append(item);
    }
    if (selection.length === 0) {
        const empty = documentValue.createElement("p");
        empty.textContent = "Select an entity";
        inspectorFragment.append(empty);
    }
    else {
        const summary = summarizeWorldSelection(state.registry!, scene, Object.freeze(selection));
        const heading = documentValue.createElement("p");
        heading.textContent = summary.entityCount === 1 ? scene.entities.find(entity => entity.id === selection[0])!.name
            : `${summary.entityCount} entities selected`;
        inspectorFragment.append(heading);
        const prefabSummaries = summarizeWorldPrefabOverrides(scene, Object.freeze(selection));
        if (prefabSummaries.length > 0) {
            const card = documentValue.createElement("section"), title = documentValue.createElement("h3"), list = documentValue.createElement("ul");
            card.className = "world-component-card world-prefab-summary";
            title.textContent = "Prefab inheritance";
            for (const summaryValue of prefabSummaries) {
                const item = documentValue.createElement("li");
                item.textContent = summaryValue.overriddenFields.length === 0
                    ? `${summaryValue.assetId} · inherited` : `${summaryValue.assetId} · overrides: ${summaryValue.overriddenFields.join(", ")}`;
                list.append(item);
            }
            card.append(title, list);
            const variant
            = documentValue.createElement("input"), update = documentValue.createElement("button"), unpack = documentValue.createElement("button");
            variant.value = "Base";
            variant.maxLength = 64;
            variant.setAttribute("aria-label", "Prefab variant name");
            update.type = "button";
            update.textContent = "Propagate selected prefab";
            unpack.type = "button";
            unpack.textContent = "Unpack selected prefab";
            update.addEventListener("click", () => {
                try {
                    const asset = documentValue.querySelector<HTMLInputElement>("#prefab-asset-id")?.value.trim() ?? "";
                    propagateWorldPrefabSelection(state.session!, state.session!.revision, Object.freeze([...selection]), asset, variant.value);
                    state.status!.textContent = `Prefab ${variant.value} propagated to ${selection.length} selected instance(s).`;
                    render(ui);
                }
                catch (error) {
                    state.status!.textContent = error instanceof Error ? error.message : "Prefab propagation failed";
                }
            });
            unpack.addEventListener("click", () => {
                try {
                    unpackWorldPrefabSelection(state.session!, state.session!.revision, Object.freeze([...selection]));
                    state.status!.textContent = `${selection.length} prefab instance(s) unpacked.`;
                    render(ui);
                }
                catch (error) {
                    state.status!.textContent = error instanceof Error ? error.message : "Prefab unpack failed";
                }
            });
            card.append(variant, update, unpack);
            inspectorFragment.append(card);
        }
        for (const component of summary.components) {
            const card = documentValue.createElement("section"), title = documentValue.createElement("h3");
            card.className = "world-component-card";
            title.textContent = component.displayName;
            card.append(title);
            if (!component.known) {
                const notice = documentValue.createElement("p");
                notice.textContent = "Unknown component · preserved read-only";
                card.append(notice);
            }
            for (const field of component.fields) {
                const line = documentValue.createElement("label"), output = documentValue.createElement("output");
                line.className = "world-component-field";
                line.textContent = `${field.name}${field.unit === null ? "" : ` (${field.unit})`}`;
                if (field.editable && field.type === "entity") {
                    const select = documentValue.createElement("select"), current = typeof field.value === "string" ? field.value : "";
                    select.dataset["componentKind"] = component.kind;
                    select.dataset["fieldName"] = field.name;
                    if (!validIds.has(current)) {
                        const broken = documentValue.createElement("option");
                        broken.value = current;
                        broken.textContent = `Broken reference · ${current}`;
                        broken.disabled = true;
                        broken.selected = true;
                        select.append(broken);
                    }
                    for (const entity of scene.entities) {
                        const option = documentValue.createElement("option");
                        option.value = entity.id;
                        option.textContent = entity.name;
                        option.selected = entity.id === current;
                        select.append(option);
                    }
                    const reveal = documentValue.createElement("button");
                    reveal.type = "button";
                    reveal.textContent = "Reveal";
                    reveal.dataset["referenceAction"] = "reveal";
                    reveal.dataset["referenceEntityId"] = current;
                    reveal.disabled = !validIds.has(current);
                    line.append(select, reveal);
                }
                else if (field.editable && (field.type === "number" || field.type === "string" || field.type === "boolean")) {
                    const input
                    = documentValue.createElement("input"), sourceEntity = scene.entities.find(entity => entity.id === selection[0])!,
                    sourceComponent = sourceEntity.components.find(value => value.kind === component.kind)!, schema = resolveComponentSchema(state
                        .registry!, sourceComponent.kind, sourceComponent.version), fieldSchema = schema?.fields.find(value => value.name === field.name);
                    input.type = field.type === "number" ? "number" : field.type === "boolean" ? "checkbox" : "text";
                    if (field.type === "number")
                        input.step = "any";
                    else
                        input.maxLength = 256;
                    input.dataset["componentKind"] = component.kind;
                    input.dataset["fieldName"] = field.name;
                    input.placeholder = field.mixed ? "Mixed" : "";
                    if (!field.mixed) {
                        if (field.type === "boolean")
                            input.checked = field.value === true;
                        else
                            input.value = String(field.value);
                    }
                    if (field.type === "number" && fieldSchema?.minimum !== undefined)
                        input.min = String(fieldSchema.minimum);
                    if (field.type === "number" && fieldSchema?.maximum !== undefined)
                        input.max = String(fieldSchema.maximum);
                    line.append(input);
                }
                else {
                    output.textContent = field.mixed ? "Mixed" : String(field.value);
                    output.dataset["editable"] = String(field.editable);
                    line.append(output);
                }
                card.append(line);
            }
            inspectorFragment.append(card);
        }
    }
    state.hierarchy!.replaceChildren(hierarchyFragment);
    state.inspector!.replaceChildren(inspectorFragment);
    state.selection = Object.freeze(selection);
    state.status!.textContent = `${windowValue.total} entities · revision ${scene.revision}`;
}
/** AX-APP-155 */
export function initializeWorldSceneAuthorityUi(documentValue: Document,
registry: ComponentSchemaRegistry, session: WorldSceneSession, initialSelection: readonly string[] = Object.freeze([])): WorldSceneAuthorityUi {
    if (documentValue === null || typeof documentValue !== "object" || typeof documentValue.getElementById !== "function")
        throw new TypeError("World scene UI document is invalid");
    const filter = documentValue.getElementById("world-entity-filter"), name = documentValue.getElementById("world-entity-name"),
    parent = documentValue.getElementById("world-entity-parent"), arrangeAxis = documentValue.getElementById("world-arrange-axis"),
    layerFilter = documentValue.getElementById("world-layer-filter"), collectionFilter = documentValue.getElementById("world-collection-filter"),
    snap = documentValue.getElementById("world-transform-snap"), transformSpace = documentValue.getElementById("world-transform-space"),
    transformPivot = documentValue.getElementById("world-transform-pivot"), commands = documentValue.getElementById("world-entity-commands"),
    organization = layerFilter?.parentElement ?? null, hierarchy = documentValue.getElementById("world-entity-hierarchy"),
    inspector = documentValue.getElementById("world-component-inspector"), status = documentValue.getElementById("world-entity-status");
    if (!(filter instanceof HTMLInputElement) || !(layerFilter instanceof HTMLInputElement)
        || !(collectionFilter instanceof HTMLInputElement) || !(name instanceof HTMLInputElement)
        || !(parent instanceof HTMLInputElement) || !(arrangeAxis instanceof HTMLSelectElement) || !(snap instanceof HTMLInputElement)
        || !(transformSpace instanceof HTMLSelectElement) || !(transformPivot instanceof HTMLSelectElement)
        || !(commands instanceof HTMLElement) || !(organization instanceof HTMLElement)
        || !(hierarchy instanceof HTMLElement) || !(inspector instanceof HTMLElement)
        || !(status instanceof HTMLOutputElement) || !filter.isConnected || !hierarchy.isConnected || !inspector.isConnected || !status.isConnected)
        throw new Error("World scene authority UI ports are invalid");
    validateSelection(initialSelection);
    let facade: WorldSceneAuthorityUi;
    const state = {} as State;
    state.documentValue = documentValue;
    state.registry = registry;
    state.session = session;
    state.filter = filter;
    state.layerFilter = layerFilter;
    state.collectionFilter = collectionFilter;
    state.name = name;
    state.parent = parent;
    state.arrangeAxis = arrangeAxis;
    state.commands = commands;
    state.organization = organization;
    state.snap = snap;
    state.transformSpace = transformSpace;
    state.transformPivot = transformPivot;
    state.hierarchy = hierarchy;
    state.inspector = inspector;
    state.status = status;
    state.expanded = new Set<string>();
    state.selection = initialSelection;
    state.closed = false;
    state.pendingDelete = null;
    state.isolated = false;
    state.prefabTemplate = null;
    state.prefabPublisher = null;
    state.inputListener = () => render(facade);
    state.clickListener = (event: Event) => {
        const target = event.target;
        if (!(target instanceof Element))
            return;
        const expandId = (target.closest<HTMLElement>("[data-expand-entity-id]")?.dataset["expandEntityId"] ?? "");
        if (expandId.length > 0) {
            if (state.expanded.has(expandId))
                state.expanded.delete(expandId);
            else
                state.expanded.add(expandId);
        }
        const entityId = target.closest<HTMLElement>("[data-entity-id]")?.dataset["entityId"];
        if (entityId === undefined)
            render(facade, state.selection);
        else if (event instanceof MouseEvent && (event.ctrlKey || event.metaKey))
            render(facade, Object.freeze(state.selection.includes(entityId) ? state.selection.filter(id => id !== entityId)
                : [...state.selection, entityId]));
        else
            render(facade, Object.freeze([entityId]));
    };
    state.commandListener = (event: Event) => {
        const target = event.target;
        if (!(target instanceof Element))
            return;
        const layerVisible = target.closest<HTMLElement>("[data-layer-visible]")?.dataset["layerVisible"];
        if (layerVisible !== undefined) {
            try {
                const scene = readWorldSceneSessionDocument(state.session!);
                commitWorldLayerVisibility(state.session!, scene.revision, state.layerFilter!.value, layerVisible === "true");
                render(facade, state.selection);
            }
            catch (error) {
                state.status!.textContent = error instanceof Error ? error.message : "Layer visibility failed";
            }
            return;
        }
        const command = target.closest<HTMLElement>("[data-world-entity-command]")?.dataset["worldEntityCommand"];
        if (command !== undefined)
            runCommand(facade, command);
    };
    state.inspectorListener = (event: Event) => {
        const target = event.target;
        if (target instanceof HTMLInputElement && target.dataset["componentKind"] !== undefined)
            commitInspectorField(facade, target);
        else if (target instanceof HTMLSelectElement && target.dataset["componentKind"] !== undefined)
            commitReferenceField(facade, target);
    };
    state.inspectorClickListener = ((event: Event) => {
        const target = event.target;
        if (!(target instanceof Element))
            return;
        const button = target.closest<HTMLElement>("[data-reference-action]"), entityId = button?.dataset["referenceEntityId"];
        if (button?.dataset["referenceAction"] === "reveal" && entityId !== undefined)
            revealWorldSceneEntity(facade, entityId, true);
    }) as EventListener;
    facade = Object.freeze(Object.defineProperties({}, { selectedEntityIds: { enumerable: true, get: () => state.selection },
        closed: { enumerable: true, get: () => state.closed } })) as WorldSceneAuthorityUi;
    states.set(facade, state);
    filter.addEventListener("input", state.inputListener);
    layerFilter.addEventListener("input", state.inputListener);
    collectionFilter.addEventListener("input", state.inputListener);
    hierarchy.addEventListener("click", state.clickListener);
    commands.addEventListener("click", state.commandListener);
    organization.addEventListener("click", state.commandListener);
    inspector.addEventListener("change", state.inspectorListener);
    inspector.addEventListener("click", state.inspectorClickListener);
    try {
        render(facade, initialSelection);
    }
    catch (error) {
        filter.removeEventListener("input", state.inputListener);
        layerFilter.removeEventListener("input", state.inputListener);
        collectionFilter.removeEventListener("input", state.inputListener);
        hierarchy.removeEventListener("click", state.clickListener);
        commands.removeEventListener("click", state.commandListener);
        organization.removeEventListener("click", state.commandListener);
        inspector.removeEventListener("change", state.inspectorListener);
        inspector.removeEventListener("click", state.inspectorClickListener);
        states.delete(facade);
        throw error;
    }
    return facade;
}
/** AX-APP-156 */
export function refreshWorldSceneAuthorityUi(ui: WorldSceneAuthorityUi, selection?: readonly string[]): void { render(ui, selection); }
/** AX-APP-367 */
export function setWorldScenePrefabPublisher(ui: WorldSceneAuthorityUi, publisher: WorldPrefabPublisher | null): void {
    const state = requireUi(ui);
    if (publisher !== null && typeof publisher !== "function")
        throw new TypeError("World prefab publisher is invalid");
    state.prefabPublisher = publisher;
}
/** AX-APP-360 */
export function saveWorldSceneAuthoritySelection(ui: WorldSceneAuthorityUi, storage: Pick<Storage, "setItem">): void {
    const state = requireUi(ui), scene = readWorldSceneSessionDocument(state.session!);
    if (storage === null || typeof storage !== "object" || typeof storage.setItem !== "function")
        throw new TypeError("World selection storage is invalid");
    storage.setItem("axiom.world.selection.v1", JSON.stringify({ version: 1, sceneId: scene.sceneId,
        entityIds: [...state.selection] }));
}
/** AX-APP-361 */
export function restoreWorldSceneAuthoritySelection(ui: WorldSceneAuthorityUi, storage: Pick<Storage, "getItem">): readonly string[] {
    const state = requireUi(ui), scene = readWorldSceneSessionDocument(state.session!);
    if (storage === null || typeof storage !== "object" || typeof storage.getItem !== "function")
        throw new TypeError("World selection storage is invalid");
    try {
        const text = storage.getItem("axiom.world.selection.v1");
        if (text === null)
            return Object.freeze([]);
        const value = JSON.parse(text) as Record<string, unknown>, ids = value["entityIds"];
        if (Object.keys(value).sort().join("\0") !== "entityIds\0sceneId\0version" || value["version"] !== 1
            || value["sceneId"] !== scene.sceneId || !Array.isArray(ids) || ids.length > 512)
            return Object.freeze([]);
        const valid = new Set(scene.entities.map(entity => entity.id)), seen = new Set<string>();
        const selection = Object.freeze(ids.filter((id): id is string => typeof id === "string" && uuid.test(id)
            && valid.has(id) && !seen.has(id) && (seen.add(id), true)));
        render(ui, selection);
        return selection;
    }
    catch {
        return Object.freeze([]);
    }
}
/** AX-APP-183 */
export function revealWorldSceneEntity(ui: WorldSceneAuthorityUi, entityId: string, focus = false): void {
    const state = requireUi(ui), scene = readWorldSceneSessionDocument(state.session!), byId = new Map(scene.entities.map(entity => [entity.id, entity]));
    if (!uuid.test(entityId) || !byId.has(entityId) || typeof focus !== "boolean")
        throw new RangeError("World entity reveal target is unavailable");
    let parentId = byId.get(entityId)!.parentId;
    while (parentId !== null) {
        state.expanded.add(parentId);
        parentId = byId.get(parentId)!.parentId;
    }
    state.filter!.value = "";
    render(ui, Object.freeze([entityId]));
    const row = state.hierarchy!.querySelector<HTMLElement>(`[data-entity-id="${entityId}"]`);
    row?.scrollIntoView({ block: "nearest" });
    if (focus)
        row?.focus();
}
/** AX-APP-157 */
export function destroyWorldSceneAuthorityUi(ui: WorldSceneAuthorityUi): void {
    const state = states.get(ui);
    if (state === undefined || !Object.isFrozen(ui))
        throw new TypeError("World scene authority UI is foreign");
    if (state.closed)
        return;
    state.filter!.removeEventListener("input", state.inputListener);
    state.layerFilter!.removeEventListener("input", state.inputListener);
    state.collectionFilter!.removeEventListener("input", state.inputListener);
    state.hierarchy!.removeEventListener("click", state.clickListener);
    state.commands!.removeEventListener("click", state.commandListener);
    state.organization!.removeEventListener("click", state.commandListener);
    state.inspector!.removeEventListener("change", state.inspectorListener);
    state.inspector!.removeEventListener("click", state.inspectorClickListener);
    state.expanded.clear();
    state.isolated = false;
    if (state.prefabTemplate !== null)
        destroyPrefabTemplate(state.prefabTemplate);
    state.prefabTemplate = null;
    state.prefabPublisher = null;
    state.selection = Object.freeze([]);
    state.documentValue = null;
    state.registry = null;
    state.session = null;
    state.filter = null;
    state.layerFilter = null;
    state.collectionFilter = null;
    state.name = null;
    state.parent = null;
    state.arrangeAxis = null;
    state.commands = null;
    state.organization = null;
    state.snap = null;
    state.transformSpace = null;
    state.transformPivot = null;
    state.hierarchy = null;
    state.inspector = null;
    state.status = null;
    state.closed = true;
}
