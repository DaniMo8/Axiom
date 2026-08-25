import type { GameFlowFlagDelta, GameFlowIntent } from "./game-flow-inbox.ts";
const DURABLE = /^[0-9a-f]{32}$/u, UUID_V7
= /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/u, FLAG = /^[a-z][a-z0-9._-]{0,127}$/u, CONTROL = /[\u0000-\u001f\u007f]/u;
export interface GameFlowRouteDefinition {
    readonly intentId: string;
    readonly kind: "scene" | "ending";
    readonly title: string;
    readonly message: string;
    readonly targetSceneId: string | null;
    readonly flags: readonly Readonly<GameFlowFlagDelta>[];
    readonly allowDismiss: boolean;
}
export interface GameFlowRouteCatalog {
    readonly count: number;
    readonly byteLength: number;
    readonly closed: boolean;
}
export interface GameFlowRouteCatalogSnapshot {
    readonly count: number;
    readonly generation: 0;
    readonly byteLength: number;
    readonly definitions: readonly Readonly<GameFlowRouteDefinition>[];
}
export interface GameFlowRouteCompletenessReport {
    readonly complete: boolean;
    readonly missingIntentIds: readonly string[];
    readonly missingSceneIds: readonly string[];
    readonly hasEnding: boolean;
    readonly hasSceneTransition: boolean;
}
interface State {
    definitions: GameFlowRouteDefinition[] | null;
    index: Map<string, number> | null;
    byteLength: number;
    closed: boolean;
}
const states = new WeakMap<GameFlowRouteCatalog, State>();
function requireRouteCatalog(owner: GameFlowRouteCatalog): State {
    const state = states.get(owner);
    if (state === undefined || state.closed
        || state.definitions === null || state.index === null || !Object.isFrozen(owner))
        throw new TypeError("game flow route catalog is closed or foreign");
    return state;
}
function routeText(value: unknown, maximum: number, label: string): string {
    if (typeof value !== "string" || Array.from(value).length < 1
        || Array.from(value).length > maximum || CONTROL.test(value))
        throw new RangeError(`${label} is invalid`);
    return value;
}
function routeFlags(values: unknown): readonly Readonly<GameFlowFlagDelta>[] {
    if (!Array.isArray(values) || !Object.isFrozen(values) || values.length > 1024)
        throw new TypeError("game flow route flags are invalid");
    const seen = new Set<string>(), owned: GameFlowFlagDelta[] = [];
    for (const value of values) {
        if (typeof value !== "object" || value === null || !Object.isFrozen(value))
            throw new TypeError("game flow route flag must be frozen");
        const flag = value as Partial<GameFlowFlagDelta>;
        if (typeof flag.id !== "string" || !FLAG.test(flag.id) || typeof flag.value !== "boolean"
            || seen.has(flag.id))
            throw new RangeError("game flow route flag is invalid or duplicate");
        seen.add(flag.id);
        owned.push(Object.freeze({ id: flag.id, value: flag.value }));
    }
    owned.sort((left, right) => left.id < right.id ? -1 : left.id > right.id ? 1 : 0);
    return Object.freeze(owned);
}
function ownRoute(value: unknown): GameFlowRouteDefinition {
    if (typeof value !== "object" || value === null || !Object.isFrozen(value))
        throw new TypeError("game flow route must be frozen");
    const route = value as Partial<GameFlowRouteDefinition>;
    if (typeof route.intentId !== "string" || !DURABLE.test(route.intentId) || (route.kind !== "scene" && route.kind !== "ending")
        || typeof route.allowDismiss !== "boolean")
        throw new RangeError("game flow route identity is invalid");
    if (route.kind === "scene" && (route.allowDismiss || typeof route.targetSceneId !== "string"))
        throw new RangeError("scene route policy is invalid");
    if (route.targetSceneId !== null && (typeof route.targetSceneId !== "string" || !UUID_V7.test(route.targetSceneId)))
        throw new RangeError("game flow route target is invalid");
    return Object.freeze({ intentId: route.intentId, kind: route.kind,
        title: routeText(route.title, 128, "game flow route title"), message: routeText(route.message, 1024, "game flow route message"),
        targetSceneId: route.targetSceneId, flags: routeFlags(route.flags), allowDismiss: route.allowDismiss });
}
function routeBytes(route: GameFlowRouteDefinition): number {
    return (route.intentId.length + route.title.length + route.message.length
        + (route.targetSceneId?.length ?? 0) + route.flags.reduce((sum, flag) => sum + flag.id.length, 0)) * 2 + route.flags.length + 17;
}
function copyRoute(route: GameFlowRouteDefinition): Readonly<GameFlowRouteDefinition> {
    return Object.freeze({ ...route,
        flags: Object.freeze(route.flags.map(flag => Object.freeze({ ...flag }))) });
}
/** AX-FLW-014 */
export function createGameFlowRouteCatalog(definitions: readonly Readonly<GameFlowRouteDefinition>[]): GameFlowRouteCatalog {
    if (!Array.isArray(definitions) || !Object.isFrozen(definitions) || definitions.length < 1 || definitions.length > 4096)
        throw new RangeError("game flow route definitions are invalid");
    const owned = definitions.map(ownRoute);
    owned.sort((left, right) => left.intentId < right.intentId ? -1 : left.intentId > right.intentId ? 1 : 0);
    for (let index = 1; index < owned.length; index += 1)
        if (owned[index - 1]!.intentId === owned[index]!.intentId)
            throw new RangeError("game flow route intent is duplicate");
    const index = new Map<string, number>();
    owned.forEach((route, rank) => index.set(route.intentId, rank));
    const state: State = { definitions: owned, index,
        byteLength: owned.reduce((sum, route) => sum + routeBytes(route), 0), closed: false }, owner = Object.freeze(Object.defineProperties({
        }, { count: { enumerable: true, value: owned.length }, byteLength: { enumerable: true, get: () => state.closed ? 0 : state.byteLength },
        closed: { enumerable: true, get: () => state.closed } })) as GameFlowRouteCatalog;
    states.set(owner, state);
    return owner;
}
/** AX-FLW-015 */
export function resolveGameFlowRoute(owner: GameFlowRouteCatalog, intent: Readonly<GameFlowIntent>): Readonly<GameFlowRouteDefinition> | null {
    const state = requireRouteCatalog(owner);
    if (typeof intent !== "object" || intent === null || typeof intent.id !== "string" || !DURABLE.test(intent.id)
        || (intent.kind !== "event" && intent.kind !== "scene" && intent.kind !== "ending"))
        throw new RangeError("game flow route intent is invalid");
    const rank = state.index!.get(intent.id);
    if (rank === undefined)
        return null;
    const route = state.definitions![rank]!;
    if (intent.kind !== route.kind)
        throw new RangeError("game flow route kind does not match intent");
    return copyRoute(route);
}
/** AX-FLW-016 */
export function readGameFlowRouteCatalogSnapshot(owner: GameFlowRouteCatalog): GameFlowRouteCatalogSnapshot {
    const state = requireRouteCatalog(owner);
    return Object.freeze({ count: state.definitions!.length, generation: 0, byteLength: state.byteLength,
        definitions: Object.freeze(state.definitions!.map(copyRoute)) });
}
/** AX-FLW-019 */
export function assessGameFlowRouteCompleteness(owner: GameFlowRouteCatalog, intents: readonly Readonly<GameFlowIntent>[],
sceneIds: readonly string[], requireEnding: boolean, requireSceneTransition: boolean): GameFlowRouteCompletenessReport {
    const state = requireRouteCatalog(owner);
    if (!Array.isArray(intents) || !Object.isFrozen(intents) || intents.length > 65536 || !Array.isArray(sceneIds)
        || !Object.isFrozen(sceneIds) || sceneIds.length > 4096 || typeof requireEnding !== "boolean" || typeof requireSceneTransition !== "boolean")
        throw new TypeError("game flow completeness input is invalid");
    const scenes = new Set<string>();
    let previous = "";
    for (const scene of sceneIds) {
        if (!UUID_V7.test(scene) || scene <= previous)
            throw new TypeError("game flow scene IDs are not canonical");
        scenes.add(scene);
        previous = scene;
    }
    const missingIntentIds: string[] = [];
    for (const intent of intents) {
        if (!Object.isFrozen(intent) || !DURABLE.test(intent.id)
            || intent.kind !== "event" && intent.kind !== "scene" && intent.kind !== "ending")
            throw new TypeError("game flow intent is invalid");
        if (intent.kind !== "event" && !state.index!.has(intent.id))
            missingIntentIds.push(intent.id);
    }
    const missingSceneIds = state.definitions!.filter(route => route.targetSceneId !== null && !scenes.has(route.targetSceneId))
        .map(route => route.targetSceneId!).sort(), hasEnding
        = state.definitions!.some(route => route.kind === "ending"), hasSceneTransition = state.definitions!.some(route => route.kind === "scene");
    missingIntentIds.sort();
    const complete = missingIntentIds.length === 0 && missingSceneIds.length === 0
        && (!requireEnding || hasEnding) && (!requireSceneTransition || hasSceneTransition);
    return Object.freeze({ complete, missingIntentIds: Object.freeze(missingIntentIds), missingSceneIds: Object.freeze(missingSceneIds),
        hasEnding, hasSceneTransition });
}
/** AX-FLW-020 */
export function replaceGameFlowRouteCatalog(owner: GameFlowRouteCatalog, definitions: readonly Readonly<GameFlowRouteDefinition>[]): void {
    const state = requireRouteCatalog(owner), candidate = createGameFlowRouteCatalog(definitions), next = requireRouteCatalog(candidate);
    const oldIndex = state.index!;
    state.definitions = next.definitions;
    state.index = next.index;
    state.byteLength = next.byteLength;
    next.definitions = null;
    next.index = null;
    next.byteLength = 0;
    next.closed = true;
    oldIndex.clear();
}
/** AX-FLW-017 */
export function destroyGameFlowRouteCatalog(owner: GameFlowRouteCatalog): void {
    const state = states.get(owner);
    if (state === undefined || !Object.isFrozen(owner))
        throw new TypeError("game flow route catalog is foreign");
    if (state.closed)
        return;
    state.index!.clear();
    state.definitions = null;
    state.index = null;
    state.byteLength = 0;
    state.closed = true;
}
