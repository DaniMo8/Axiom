import { compileAuthoredEventProgram,
destroyAuthoredEventProgram, stageAuthoredEvent, type AuthoredEventNode, type AuthoredEventProgram } from "../gameplay/authored-event-program.ts";
import { compileNarrativeGraph, destroyNarrativeGraph, readNarrativeNode, type NarrativeGraph, type NarrativeNode } from "../gameplay/narrative-graph.ts";
import type { DataAuthoringSnapshot } from "./data-authoring-ui.ts";
import type { AssetEditorMetadata } from "../project/asset-editor-metadata.ts";
import type { WorldSceneDocument } from "../world/world-scene-document.ts";
export interface RuntimeDocumentLaunch {
    readonly entryEventId: string;
    readonly eventNodeCount: number;
    readonly narrativeNodeCount: number;
    readonly dataDefinitionCount: number;
    readonly closed: boolean;
}
export interface RuntimeDocumentLaunchSnapshot {
    readonly entryEventId: string;
    readonly data: DataAuthoringSnapshot;
    readonly eventNodeCount: number;
    readonly narrativeNodeCount: number;
}
interface State {
    events: AuthoredEventProgram | null;
    narrative: NarrativeGraph | null;
    eventNodes: readonly AuthoredEventNode[];
    narrativeNodes: readonly NarrativeNode[];
    data: DataAuthoringSnapshot | null;
    entryEventId: string;
    closed: boolean;
}
const states = new WeakMap<RuntimeDocumentLaunch, State>(), eventId = /^[0-9a-f]{32}$/u;
export interface RuntimeDocumentPlayFork {
    readonly entryEventId: string;
    readonly closed: boolean;
}
export interface RuntimeDocumentEntryReceipt {
    readonly eventTypeId: string;
    readonly sourceNodeId: string;
    readonly narrativeText: string | null;
    readonly tick: 0;
}
export interface RuntimeDocumentPlayReceipt {
    readonly operation: number;
    readonly projectId: string;
    readonly projectRevision: number;
    readonly forkEntryEventId: string;
    readonly eventTypeId: string;
    readonly sourceNodeId: string;
    readonly narrativeText: string | null;
    readonly tick: 0;
    readonly behavior: Readonly<Record<string, boolean | number | string | null>>;
}
export interface RuntimeDocumentDataChange {
    readonly id: string;
    readonly ownerId: string;
    readonly definitionId: string;
    readonly before: boolean | number;
    readonly after: boolean | number;
}
interface ForkState {
    events: AuthoredEventProgram | null;
    narrative: NarrativeGraph | null;
    eventNodes: readonly AuthoredEventNode[];
    narrativeNodes: readonly NarrativeNode[];
    data: DataAuthoringSnapshot | null;
    entryEventId: string;
    serviced: boolean;
    closed: boolean;
}
const forks = new WeakMap<RuntimeDocumentPlayFork, ForkState>();
interface PlayAuthorityState {
    world: WorldSceneDocument;
    assets: readonly AssetEditorMetadata[];
}
const playAuthorities = new WeakMap<RuntimeDocumentPlayFork, PlayAuthorityState>();
function ownAssets(values: readonly AssetEditorMetadata[]): readonly AssetEditorMetadata[] {
    return Object.freeze(values.map(value => Object.freeze({ assetId: value.assetId, tags: Object.freeze([...value.tags]), sourceName: value.sourceName,
        folder: value.folder, favorite: value.favorite, trashed: value.trashed })));
}
function ownData(source: DataAuthoringSnapshot): DataAuthoringSnapshot {
    const definitions = Object.freeze(source.definitions.map(value => Object.freeze({ ...value })));
    const owners = Object.freeze(source.owners.map(value => Object.freeze({ ...value })));
    const values = Object.freeze(Object.fromEntries(Object.entries(source.values).map(([owner, record]) => [owner, Object.freeze({ ...record })])));
    return Object.freeze({ definitions, owners, values });
}
function requireLaunch(owner: RuntimeDocumentLaunch): State {
    const state = states.get(owner);
    if (state === undefined || state.closed || !Object.isFrozen(owner))
        throw new TypeError("Runtime document launch is closed or foreign");
    return state;
}
/** AX-APP-300 */
export function compileRuntimeDocumentLaunch(events:
readonly AuthoredEventNode[], narrative: readonly NarrativeNode[], data: DataAuthoringSnapshot, entryEventId: string): RuntimeDocumentLaunch {
    if (!eventId.test(entryEventId) || !Object.isFrozen(data))
        throw new TypeError("Runtime launch input is invalid");
    let eventOwner: AuthoredEventProgram | null = null, narrativeOwner: NarrativeGraph | null = null;
    try {
        eventOwner = compileAuthoredEventProgram(events);
        if (!events.some(node => node.id === entryEventId))
            throw new RangeError("Runtime launch entry is missing");
        const ownedData = ownData(data), eventIds = Object.freeze(events.map(node => node.id).sort()), definitions
        = Object.freeze(ownedData.definitions.map(value => value.id).sort()), owners = Object.freeze(ownedData.owners.map(value => value.id).sort());
        narrativeOwner = compileNarrativeGraph(narrative, eventIds, definitions, owners);
        const eventNodes = Object.freeze(events.map(node => Object.freeze({ ...node, nextIds: Object.freeze([...node.nextIds]) })));
        const narrativeNodes = Object.freeze(narrative.map(node => Object.freeze({ ...node, nextIds: Object.freeze([...node.nextIds]) })));
        const state: State = { events: eventOwner, narrative: narrativeOwner, eventNodes, narrativeNodes,
            data: ownedData, entryEventId, closed: false };
        const facade = Object.freeze(Object.defineProperties({}, { entryEventId: { enumerable: true, value: entryEventId },
            eventNodeCount: { enumerable: true, value: events.length }, narrativeNodeCount: { enumerable: true, value: narrative.length },
            dataDefinitionCount: { enumerable: true, value: ownedData.definitions.length },
            closed: { enumerable: true, get: () => state.closed },
        })) as RuntimeDocumentLaunch;
        states.set(facade, state);
        return facade;
    }
    catch (error) {
        if (narrativeOwner !== null)
            destroyNarrativeGraph(narrativeOwner);
        if (eventOwner !== null)
            destroyAuthoredEventProgram(eventOwner);
        throw error;
    }
}
/** AX-APP-301 */
export function copyRuntimeDocumentLaunchSnapshot(owner: RuntimeDocumentLaunch): RuntimeDocumentLaunchSnapshot {
    const state = requireLaunch(owner);
    return Object.freeze({ entryEventId: state.entryEventId, data: ownData(state.data!),
        eventNodeCount: owner.eventNodeCount, narrativeNodeCount: owner.narrativeNodeCount });
}
/** AX-APP-302 */
export function destroyRuntimeDocumentLaunch(owner: RuntimeDocumentLaunch): void {
    const state = states.get(owner);
    if (state === undefined || !Object.isFrozen(owner))
        throw new TypeError("Runtime document launch is foreign");
    if (state.closed)
        return;
    destroyNarrativeGraph(state.narrative!);
    destroyAuthoredEventProgram(state.events!);
    state.narrative = null;
    state.events = null;
    state.eventNodes = Object.freeze([]);
    state.narrativeNodes = Object.freeze([]);
    state.data = null;
    state.entryEventId = "";
    state.closed = true;
}
/** AX-APP-303 */
export function createRuntimeDocumentPlayFork(owner: RuntimeDocumentLaunch): RuntimeDocumentPlayFork {
    const source = requireLaunch(owner), data = ownData(source.data!), events = compileAuthoredEventProgram(source.eventNodes);
    let narrative: NarrativeGraph | null = null;
    try {
        narrative = compileNarrativeGraph(source.narrativeNodes, Object.freeze(source.eventNodes.map(node =>
        node.id).sort()), Object.freeze(data.definitions.map(value => value.id).sort()), Object.freeze(data.owners.map(value => value.id).sort()));
    }
    catch (error) {
        destroyAuthoredEventProgram(events);
        throw error;
    }
    const eventNodes = Object.freeze(source.eventNodes.map(node => Object.freeze({ ...node, nextIds: Object.freeze([...node.nextIds]) }))),
    narrativeNodes = Object.freeze(source.narrativeNodes.map(node => Object.freeze({ ...node, nextIds: Object.freeze([...node.nextIds]) })));
    const state: ForkState = { events, narrative, eventNodes, narrativeNodes, data, entryEventId: source.entryEventId, serviced: false, closed: false };
    const facade = Object.freeze(Object.defineProperties({}, { entryEventId: { enumerable: true, value: state.entryEventId },
        closed: { enumerable: true, get: () => state.closed } })) as RuntimeDocumentPlayFork;
    forks.set(facade, state);
    return facade;
}
function requireFork(fork: RuntimeDocumentPlayFork): ForkState {
    const state = forks.get(fork);
    if (state === undefined || state.closed || !Object.isFrozen(fork))
        throw new TypeError("Runtime document fork is closed or foreign");
    return state;
}
/** AX-APP-304 */
export function serviceRuntimeDocumentEntry(fork: RuntimeDocumentPlayFork): RuntimeDocumentEntryReceipt {
    const state = requireFork(fork);
    if (state.serviced)
        throw new RangeError("Runtime document entry was already serviced");
    const envelope = stageAuthoredEvent(state.events!, state.entryEventId, 0, 0, Object.freeze({}));
    let narrativeText: string | null = null;
    try {
        narrativeText = readNarrativeNode(state.narrative!, state.entryEventId).text;
    }
    catch {
        narrativeText = null;
    }
    state.serviced = true;
    return Object.freeze({ eventTypeId: envelope.typeId, sourceNodeId: envelope.sourceNodeId, narrativeText, tick: 0 as const });
}
/** AX-APP-305 */
export function copyRuntimeDocumentPlayData(fork: RuntimeDocumentPlayFork): DataAuthoringSnapshot {
    return ownData(requireFork(fork).data!);
}
/** AX-APP-362 */
export function reviewRuntimeDocumentPlayChanges(fork: RuntimeDocumentPlayFork, current: DataAuthoringSnapshot): readonly RuntimeDocumentDataChange[] {
    const runtime = requireFork(fork).data!;
    if (!Object.isFrozen(current))
        throw new TypeError("Runtime change review source is invalid");
    const changes: RuntimeDocumentDataChange[] = [];
    for (const owner of runtime.owners)
        for (const definition of runtime.definitions) {
            const before = current.values[owner.id]?.[definition.id], after = runtime.values[owner.id]?.[definition.id];
            if (before === undefined || after === undefined)
                throw new RangeError("Runtime change identity is missing");
            if (!Object.is(before, after))
                changes.push(Object.freeze({ id: `${owner.id}:${definition.id}`, ownerId: owner.id,
                    definitionId: definition.id, before, after }));
        }
    return Object.freeze(changes.sort((left, right) => left.id.localeCompare(right.id)));
}
/** AX-APP-363 */
export function composeRuntimeDocumentSelectedChanges(current:
DataAuthoringSnapshot, review: readonly RuntimeDocumentDataChange[], selectedIds: readonly string[]): DataAuthoringSnapshot {
    if (!Object.isFrozen(current) || !Object.isFrozen(review) || !Object.isFrozen(selectedIds))
        throw new TypeError("Runtime selected changes are invalid");
    const byId = new Map(review.map(change => [change.id, change])), values: Record<string, Readonly<Record<string,
    boolean | number>>> = Object.fromEntries(Object.entries(current.values).map(([owner, record]) => [owner, Object.freeze({ ...record })]));
    let previous = "";
    for (const id of selectedIds) {
        if (id <= previous)
            throw new RangeError("Selected changes are noncanonical");
        const change = byId.get(id);
        if (change === undefined || values[change.ownerId]?.[change.definitionId] === undefined)
            throw new RangeError("Selected runtime change is unavailable");
        values[change.ownerId] = Object.freeze({ ...values[change.ownerId],
            [change.definitionId]: change.after });
        previous = id;
    }
    return Object.freeze({ definitions: Object.freeze(current.definitions.map(value =>
    Object.freeze({ ...value }))), owners: Object.freeze(current.owners.map(value => Object.freeze({ ...value }))), values: Object.freeze(values) });
}
export interface RuntimeDocumentGraphChange {
    readonly id: string;
    readonly domain: "event" | "narrative";
    readonly nodeId: string;
    readonly before: string | null;
    readonly after: string | null;
}
/** AX-APP-365 */
export function reviewRuntimeDocumentGraphChanges(fork: RuntimeDocumentPlayFork,
currentEvents: readonly AuthoredEventNode[], currentNarrative: readonly NarrativeNode[]): readonly RuntimeDocumentGraphChange[] {
    const state = requireFork(fork), output: RuntimeDocumentGraphChange[] = [];
    const compare = <T extends {
        readonly id: string;
    }>(domain: "event" | "narrative", current: readonly T[], runtime: readonly T[]) => {
        const currentById
        = new Map(current.map(node => [node.id, JSON.stringify(node)])), runtimeById = new Map(runtime.map(node => [node.id, JSON.stringify(node)]));
        for (const nodeId of [...new Set([...currentById.keys(), ...runtimeById.keys()])].sort()) {
            const before = currentById.get(nodeId) ?? null, after = runtimeById.get(nodeId) ?? null;
            if (before !== after)
                output.push(Object.freeze({ id: `${domain}:${nodeId}`, domain, nodeId, before, after }));
        }
    };
    compare("event", currentEvents, state.eventNodes);
    compare("narrative", currentNarrative, state.narrativeNodes);
    return Object.freeze(output.sort((left, right) => left.id.localeCompare(right.id)));
}
/** AX-APP-366 */
export function composeRuntimeDocumentSelectedGraphChanges(fork: RuntimeDocumentPlayFork, currentEvents: readonly AuthoredEventNode[],
currentNarrative: readonly NarrativeNode[], review: readonly RuntimeDocumentGraphChange[], selectedIds: readonly string[]): Readonly<{
    readonly events: readonly AuthoredEventNode[];
    readonly narrative: readonly NarrativeNode[];
}> {
    const state = requireFork(fork);
    if (!Object.isFrozen(review) || !Object.isFrozen(selectedIds))
        throw new TypeError("Runtime graph selection is invalid");
    const selected = new Set(selectedIds), changes = new Map(review.map(change => [change.id, change]));
    let prior = "";
    for (const id of selectedIds) {
        if (id <= prior || !changes.has(id))
            throw new RangeError("Runtime graph selection is noncanonical");
        prior = id;
    }
    const apply = <T extends {
        readonly id: string;
    }>(domain: "event" | "narrative", current: readonly T[]): T[] => {
        const byId = new Map(current.map(node => [node.id, node]));
        for (const id of selected) {
            const change = changes.get(id)!;
            if (change.domain !== domain)
                continue;
            if (change.after === null)
                byId.delete(change.nodeId);
            else
                byId.set(change.nodeId, JSON.parse(change.after) as T);
        }
        return [...byId.values()].sort((left, right) => left.id.localeCompare(right.id));
    };
    const events = Object.freeze(apply("event", currentEvents).map(node => Object.freeze({ ...node, nextIds: Object.freeze([...node.nextIds]) }))),
    narrative = Object.freeze(apply("narrative", currentNarrative).map(node => Object.freeze({ ...node, nextIds: Object.freeze([...node.nextIds]) })));
    const eventOwner = compileAuthoredEventProgram(events), data = state.data!;
    destroyAuthoredEventProgram(eventOwner);
    const narrativeOwner = compileNarrativeGraph(narrative, Object.freeze(events.map(node =>
    node.id).sort()), Object.freeze(data.definitions.map(value => value.id).sort()), Object.freeze(data.owners.map(value => value.id).sort()));
    destroyNarrativeGraph(narrativeOwner);
    return Object.freeze({ events, narrative });
}
export interface RuntimeDocumentAuthorityChange {
    readonly id: string;
    readonly domain: "world" | "asset";
    readonly recordId: string;
    readonly before: string | null;
    readonly after: string | null;
}
/** AX-APP-368 */
export function bindRuntimeDocumentPlayAuthorities(fork: RuntimeDocumentPlayFork, world: WorldSceneDocument, assets: readonly AssetEditorMetadata[]): void {
    requireFork(fork);
    if (!Object.isFrozen(world) || !Object.isFrozen(assets))
        throw new TypeError("Runtime authority snapshots are invalid");
    playAuthorities.set(fork, { world, assets: ownAssets(assets) });
}
/** AX-APP-369 */
export function replaceRuntimeDocumentPlayAuthorities(fork: RuntimeDocumentPlayFork, world: WorldSceneDocument, assets: readonly AssetEditorMetadata[]): void {
    requireFork(fork);
    if (!playAuthorities.has(fork))
        throw new RangeError("Runtime authority snapshots are not bound");
    bindRuntimeDocumentPlayAuthorities(fork, world, assets);
}
/** AX-APP-370 */
export function reviewRuntimeDocumentAuthorityChanges(fork:
RuntimeDocumentPlayFork, currentWorld: WorldSceneDocument, currentAssets: readonly AssetEditorMetadata[]): readonly RuntimeDocumentAuthorityChange[] {
    requireFork(fork);
    const runtime = playAuthorities.get(fork);
    if (runtime === undefined)
        throw new RangeError("Runtime authority snapshots are not bound");
    const output: RuntimeDocumentAuthorityChange[] = [], currentEntities = new Map(currentWorld.entities.map(value =>
    [value.id, JSON.stringify(value)])), runtimeEntities = new Map(runtime.world.entities.map(value => [value.id, JSON.stringify(value)]));
    for (const recordId of [...new Set([...currentEntities.keys(), ...runtimeEntities.keys()])].sort()) {
        const before = currentEntities.get(recordId) ?? null, after = runtimeEntities.get(recordId) ?? null;
        if (before !== after)
            output.push(Object.freeze({ id: `world:${recordId}`, domain: "world",
                recordId, before, after }));
    }
    const currentById = new Map(currentAssets
        .map(value => [value.assetId, JSON.stringify(value)])), runtimeById = new Map(runtime.assets.map(value => [value.assetId, JSON.stringify(value)]));
    for (const recordId of [...new Set([...currentById.keys(), ...runtimeById.keys()])].sort()) {
        const before = currentById.get(recordId) ?? null, after = runtimeById.get(recordId) ?? null;
        if (before !== after)
            output.push(Object.freeze({ id: `asset:${recordId}`, domain: "asset",
                recordId, before, after }));
    }
    return Object.freeze(output.sort((left, right) => left.id.localeCompare(right.id)));
}
/** AX-APP-371 */
export function composeRuntimeDocumentSelectedAuthorityChanges(fork: RuntimeDocumentPlayFork, currentWorld: WorldSceneDocument,
currentAssets: readonly AssetEditorMetadata[], review: readonly RuntimeDocumentAuthorityChange[], selectedIds: readonly string[]): Readonly<{
    readonly world: WorldSceneDocument;
    readonly assets: readonly AssetEditorMetadata[];
}> {
    requireFork(fork);
    const runtime = playAuthorities.get(fork);
    if (runtime === undefined || !Object.isFrozen(review) || !Object.isFrozen(selectedIds))
        throw new TypeError("Runtime authority selection is invalid");
    const known = new Map(review.map(value => [value.id, value])), selected = new Set<string>();
    let prior = "";
    for (const id of selectedIds) {
        if (id <= prior || !known.has(id))
            throw new RangeError("Runtime authority selection is noncanonical");
        selected.add(id);
        prior = id;
    }
    const entities = new Map(currentWorld.entities.map(value => [value.id, value]));
    for (const change of review)
        if (change.domain === "world" && selected.has(change.id)) {
            const value = runtime.world.entities
                .find(entity => entity.id === change.recordId);
            if (value === undefined)
                entities.delete(change.recordId);
            else
                entities.set(change.recordId, value);
        }
    const assets = new Map(currentAssets.map(value => [value.assetId, value]));
    for (const change of review)
        if (change.domain === "asset" && selected.has(change.id)) {
            const value = runtime.assets
                .find(asset => asset.assetId === change.recordId);
            if (value === undefined)
                assets.delete(change.recordId);
            else
                assets.set(change.recordId, value);
        }
    return Object.freeze({ world: Object.freeze({ sceneId: currentWorld.sceneId, revision: currentWorld.revision + 1,
            entities: Object.freeze([...entities.values()].sort((left, right) => left.id.localeCompare(right.id))) }),
        assets: ownAssets([...assets.values()].sort((left, right) => left.assetId.localeCompare(right.assetId))) });
}
/** AX-APP-306 */
export function destroyRuntimeDocumentPlayFork(fork: RuntimeDocumentPlayFork): void {
    const state = forks.get(fork);
    if (state === undefined || !Object.isFrozen(fork))
        throw new TypeError("Runtime document fork is foreign");
    if (state.closed)
        return;
    destroyNarrativeGraph(state.narrative!);
    destroyAuthoredEventProgram(state.events!);
    state.events = null;
    state.narrative = null;
    state.eventNodes = Object.freeze([]);
    state.narrativeNodes = Object.freeze([]);
    state.data = null;
    state.entryEventId = "";
    state.serviced = false;
    state.closed = true;
    playAuthorities.delete(fork);
}
/** AX-APP-315 */
export function copyRuntimeDocumentEventNodes(owner: RuntimeDocumentLaunch): readonly AuthoredEventNode[] {
    return Object.freeze(requireLaunch(owner).eventNodes.map(node => Object.freeze({ ...node,
        nextIds: Object.freeze([...node.nextIds]) })));
}
/** AX-APP-326 */
export function composeRuntimeDocumentPlayReceipt(operation: number, projectId: string, projectRevision: number, fork: RuntimeDocumentPlayFork, entry:
RuntimeDocumentEntryReceipt, behavior: Readonly<Record<string, boolean | number | string | null>> = Object.freeze({})): RuntimeDocumentPlayReceipt {
    if (!Number.isSafeInteger(operation) || operation < 1 || !eventId.test(projectId)
        || !Number.isSafeInteger(projectRevision) || projectRevision < 0 || projectRevision > 4294967295
        || !Object.isFrozen(entry) || !Object.isFrozen(behavior))
        throw new TypeError("Runtime Play receipt input is invalid");
    const state = requireFork(fork);
    if (!state.serviced || entry.sourceNodeId !== state.entryEventId)
        throw new RangeError("Runtime Play receipt does not match the serviced fork entry");
    return Object.freeze({ operation, projectId, projectRevision,
        forkEntryEventId: state.entryEventId, eventTypeId: entry.eventTypeId,
        sourceNodeId: entry.sourceNodeId, narrativeText: entry.narrativeText, tick: 0 as const, behavior: Object.freeze({ ...behavior }) });
}
