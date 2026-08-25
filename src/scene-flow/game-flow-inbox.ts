const DURABLE = /^[0-9a-f]{32}$/u, UUID_V7 = /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/u, FLAG = /^[a-z][a-z0-9._-]{0,127}$/u;
export interface GameFlowIntent {
    readonly kind: "event" | "scene" | "ending";
    readonly id: string;
    readonly value: number;
}
export interface GameFlowFlagDelta {
    readonly id: string;
    readonly value: boolean;
}
export interface GameFlowDecision {
    readonly action: "dismiss" | "continue" | "scene";
    readonly expectedGeneration: number;
    readonly targetSceneId: string | null;
    readonly flags: readonly Readonly<GameFlowFlagDelta>[];
}
export interface GameFlowDecisionReceipt extends GameFlowDecision {
    readonly intent: Readonly<GameFlowIntent>;
}
export interface GameFlowInbox {
    readonly capacity: number;
    readonly count: number;
    readonly generation: number;
    readonly byteLength: number;
    readonly closed: boolean;
}
export interface GameFlowInboxSnapshot {
    readonly capacity: number;
    readonly count: number;
    readonly generation: number;
    readonly byteLength: number;
    readonly active: Readonly<GameFlowIntent> | null;
    readonly queued: readonly Readonly<GameFlowIntent>[];
}
interface State {
    queue: GameFlowIntent[] | null;
    active: GameFlowIntent | null;
    capacity: number;
    generation: number;
    byteLength: number;
    closed: boolean;
}
const states = new WeakMap<GameFlowInbox, State>();
function requireInbox(owner: GameFlowInbox): State {
    const state = states.get(owner);
    if (state === undefined || state.closed || state.queue === null
        || !Object.isFrozen(owner))
        throw new TypeError("game flow inbox is closed or foreign");
    return state;
}
function ownIntent(value: unknown): GameFlowIntent {
    if (typeof value !== "object" || value === null || !Object.isFrozen(value))
        throw new TypeError("game flow intent must be frozen");
    const source = value as Partial<GameFlowIntent>;
    if ((source.kind !== "event" && source.kind !== "scene" && source.kind !== "ending") || typeof source.id !== "string" || !DURABLE.test(source.id)
        || !Number.isSafeInteger(source.value))
        throw new RangeError("game flow intent is invalid");
    return Object.freeze({ kind: source.kind, id: source.id, value: source.value as number });
}
function intentBytes(value: GameFlowIntent): number { return value.id.length * 2 + 16; }
function ownFlags(values: unknown): readonly Readonly<GameFlowFlagDelta>[] {
    if (!Array.isArray(values) || !Object.isFrozen(values) || values.length > 1024)
        throw new TypeError("game flow flags must be a frozen bounded array");
    const seen = new Set<string>(), owned: GameFlowFlagDelta[] = [];
    for (const value of values) {
        if (typeof value !== "object" || value === null || !Object.isFrozen(value))
            throw new TypeError("game flow flag must be frozen");
        const source = value as Partial<GameFlowFlagDelta>;
        if (typeof source.id !== "string" || !FLAG.test(source.id) || typeof source.value !== "boolean")
            throw new RangeError("game flow flag is invalid");
        if (seen.has(source.id))
            throw new RangeError("game flow flag is duplicate");
        seen.add(source.id);
        owned.push(Object.freeze({ id: source.id, value: source.value }));
    }
    owned.sort((left, right) => left.id < right.id ? -1 : left.id > right.id ? 1 : 0);
    return Object.freeze(owned);
}
/** AX-FLW-007 */
export function createGameFlowInbox(capacity: number): GameFlowInbox {
    if (!Number.isInteger(capacity) || capacity < 1 || capacity > 4096)
        throw new RangeError("game flow inbox capacity is invalid");
    const state: State = { queue: [], active: null, capacity, generation: 0, byteLength:
    0, closed: false }, owner = Object.freeze(Object.defineProperties({}, { capacity: { enumerable: true, value: capacity }, count: { enumerable: true,
            get: () =>
            state.closed ? 0 : state.queue!.length + (state.active === null ? 0 : 1) }, generation: { enumerable: true, get: () => state.generation },
        byteLength: {
            enumerable: true, get: () => state.closed ? 0 : state.byteLength
        }, closed: { enumerable: true, get: () => state.closed } })) as GameFlowInbox;
    states.set(owner, state);
    return owner;
}
/** AX-FLW-008 */
export function stageGameFlowIntents(owner: GameFlowInbox, intents: readonly Readonly<GameFlowIntent>[]): number {
    const state = requireInbox(owner);
    if (!Array.isArray(intents) || !Object.isFrozen(intents) || state.queue!.length + (state.active === null ? 0 : 1) + intents.length > state.capacity)
        throw new RangeError("game flow intent batch is invalid");
    const owned: GameFlowIntent[] = [], seen = new Set<string>();
    if (state.active !== null)
        seen.add(state.active.id);
    for (const value of state.queue!)
        seen.add(value.id);
    for (const value of intents) {
        const intent = ownIntent(value);
        if (seen.has(intent.id))
            throw new RangeError("game flow intent is duplicate");
        seen.add(intent.id);
        owned.push(intent);
    }
    if (owned.length === 0)
        return state.queue!.length;
    state.queue!.push(...owned);
    for (const value of owned)
        state.byteLength += intentBytes(value);
    state.generation += 1;
    return state.queue!.length;
}
/** AX-FLW-009 */
export function activateNextGameFlowIntent(owner: GameFlowInbox): Readonly<GameFlowIntent> | null {
    const state = requireInbox(owner);
    if (state.active !== null)
        throw new Error("game flow intent is already active");
    const intent = state.queue!.shift() ?? null;
    if (intent === null)
        return null;
    if (intent.kind === "event")
        state.byteLength -= intentBytes(intent);
    else
        state.active = intent;
    state.generation += 1;
    return intent;
}
/** AX-FLW-010 */
export function decideGameFlowIntent(owner: GameFlowInbox, decision: GameFlowDecision): GameFlowDecisionReceipt {
    const state = requireInbox(owner), active = state.active;
    if (active === null)
        throw new Error("game flow has no active intent");
    if (typeof decision !== "object" || decision === null
        || !Object.isFrozen(decision) || !Number.isSafeInteger(decision.expectedGeneration) || decision.expectedGeneration !== state.generation)
        throw new Error("game flow decision is stale or invalid");
    if ((decision.action !== "dismiss" && decision.action !== "continue" && decision.action !== "scene")
        || (active.kind === "scene" && decision.action !== "scene") || (decision.action === "scene" ? (typeof decision.targetSceneId !== "string"
        || !UUID_V7.test(decision.targetSceneId)) : decision.targetSceneId !== null))
        throw new RangeError("game flow decision action is invalid");
    const flags = ownFlags(decision.flags), receipt = Object.freeze({ intent: Object.freeze({ ...active }), action: decision.action,
        expectedGeneration: decision.expectedGeneration, targetSceneId: decision.targetSceneId, flags });
    state.active = null;
    state.byteLength -= intentBytes(active);
    state.generation += 1;
    return receipt;
}
/** AX-FLW-011 */
export function readGameFlowInboxSnapshot(owner: GameFlowInbox): GameFlowInboxSnapshot {
    const state = requireInbox(owner), copy = (value: GameFlowIntent) => Object.freeze({ ...value });
    return Object.freeze({ capacity: state.capacity, count: state.queue!.length + (state.active === null ? 0 : 1),
        generation: state.generation, byteLength: state.byteLength, active: state.active === null ? null : copy(state.active),
        queued: Object.freeze(state.queue!.map(copy)) });
}
/** AX-FLW-012 */
export function resetGameFlowInbox(owner: GameFlowInbox): void {
    const state = requireInbox(owner);
    if (state.generation === Number.MAX_SAFE_INTEGER)
        throw new Error("game flow generation is exhausted");
    state.queue!.length = 0;
    state.active = null;
    state.byteLength = 0;
    state.generation += 1;
}
/** AX-FLW-013 */
export function destroyGameFlowInbox(owner: GameFlowInbox): void {
    const state = states.get(owner);
    if (state === undefined || !Object.isFrozen(owner))
        throw new TypeError("game flow inbox is foreign");
    if (state.closed)
        return;
    state.queue = null;
    state.active = null;
    state.byteLength = 0;
    state.closed = true;
}
