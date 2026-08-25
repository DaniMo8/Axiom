export type PhysicsEventKind = "contact-began" | "contact-persisted" | "contact-ended" | "body-settled" | "body-woke";
export interface PhysicsContactObservation {
    readonly bodyA: string;
    readonly bodyB: string;
}
export interface PhysicsSleepObservation {
    readonly bodyId: string;
    readonly sleeping: boolean;
}
export interface PhysicsEvent {
    readonly kind: PhysicsEventKind;
    readonly bodyA: string;
    readonly bodyB: string | null;
    readonly tick: number;
}
export interface PhysicsEventStream {
    readonly tick: number;
    readonly generation: number;
    readonly eventCount: number;
    readonly byteLength: number;
    readonly closed: boolean;
}
export interface PhysicsEventStreamSnapshot {
    readonly tick: number;
    readonly generation: number;
    readonly contactCount: number;
    readonly bodyCount: number;
    readonly eventCount: number;
    readonly byteLength: number;
}
interface State {
    contacts: Map<string, readonly [
        string,
        string
    ]>;
    sleep: Map<string, boolean>;
    events: PhysicsEvent[];
    pairCapacity: number;
    bodyCapacity: number;
    tick: number;
    generation: number;
    closed: boolean;
}
const states = new WeakMap<PhysicsEventStream, State>(), idPattern = /^[0-9a-f]{32}$/u;
function requireStream(owner: PhysicsEventStream): State {
    const state = states.get(owner);
    if (state === undefined || state.closed || !Object.isFrozen(owner))
        throw new TypeError("physics event stream is closed or foreign");
    return state;
}
function denseFrozen(value: unknown, maximum: number): value is readonly unknown[] {
    return Array.isArray(value) && Object.isFrozen(value) && value.length <= maximum && Reflect.ownKeys(value).length === value.length + 1;
}
function exact(value: unknown, keys: readonly string[]): value is Record<string, unknown> {
    if (typeof value !== "object" || value === null || Array.isArray(value) || !Object.isFrozen(value))
        return false;
    const actual = Object.keys(value).sort(), expected = [...keys].sort();
    return Reflect.ownKeys(value).length === keys.length && actual.every((key, index) => key === expected[index]);
}
function key(a: string, b: string): readonly [
    string,
    readonly [
        string,
        string
    ]
] {
    const pair = a < b ? [a, b] as const : [b, a] as const;
    return [`${pair[0]}${pair[1]}`, pair] as const;
}
/** AX-PHY-074 */
export function createPhysicsEventStream(pairCapacity: number, bodyCapacity: number): PhysicsEventStream {
    if (!Number.isSafeInteger(pairCapacity) || pairCapacity < 1 || pairCapacity > 16384 || !Number.isSafeInteger(bodyCapacity)
        || bodyCapacity < 1 || bodyCapacity > 4096)
        throw new RangeError("physics event stream capacity is invalid");
    const state: State = { contacts: new Map(), sleep: new Map(), events: [], pairCapacity, bodyCapacity, tick: 0, generation: 0, closed: false };
    const facade = Object.freeze(Object.defineProperties({}, {
        tick: { enumerable: true, get: () => state.tick }, generation: { enumerable: true, get: () => state.generation },
        eventCount: { enumerable: true, get: () => state.events.length }, byteLength: { enumerable: true,
            get: () => state.closed ? 0 : (state.pairCapacity * 2 + state.bodyCapacity) * 16 },
        closed: { enumerable: true, get: () => state.closed },
    })) as PhysicsEventStream;
    states.set(facade, state);
    return facade;
}
/** AX-PHY-075 */
export function updatePhysicsEventStream(owner:
PhysicsEventStream, tick: number, contacts: readonly PhysicsContactObservation[], sleep: readonly PhysicsSleepObservation[]): number {
    const state = requireStream(owner);
    if (!Number.isSafeInteger(tick) || tick !== state.tick + 1 || !denseFrozen(contacts, state.pairCapacity)
        || !denseFrozen(sleep, state.bodyCapacity))
        throw new RangeError("physics event update is invalid");
    const nextContacts = new Map<string, readonly [
        string,
        string
    ]>(), nextSleep = new Map<string, boolean>();
    for (const item of contacts) {
        if (!exact(item, ["bodyA", "bodyB"]) || !idPattern.test(item.bodyA) || !idPattern.test(item.bodyB) || item.bodyA === item.bodyB)
            throw new TypeError("physics contact observation is invalid");
        const [pairKey, pair] = key(item.bodyA, item.bodyB);
        if (nextContacts.has(pairKey))
            throw new Error("duplicate physics contact observation");
        nextContacts.set(pairKey, pair);
    }
    for (const item of sleep) {
        if (!exact(item, ["bodyId", "sleeping"]) || !idPattern.test(item.bodyId) || typeof item.sleeping !== "boolean")
            throw new TypeError("physics sleep observation is invalid");
        if (nextSleep.has(item.bodyId))
            throw new Error("duplicate physics sleep observation");
        nextSleep.set(item.bodyId, item.sleeping);
    }
    const events: PhysicsEvent[] = [];
    for (const [pairKey, pair] of nextContacts)
        events.push(Object.freeze({ kind: state.contacts.has(pairKey) ? "contact-persisted" : "contact-began",
            bodyA: pair[0], bodyB: pair[1], tick }));
    for (const [pairKey, pair] of state.contacts)
        if (!nextContacts.has(pairKey))
            events.push(Object.freeze({ kind: "contact-ended", bodyA: pair[0], bodyB: pair[1], tick }));
    for (const [bodyId, sleeping] of nextSleep) {
        const prior = state.sleep.get(bodyId) ?? false;
        if (sleeping !== prior)
            events.push(Object.freeze({ kind: sleeping ? "body-settled" : "body-woke", bodyA: bodyId, bodyB: null, tick }));
    }
    events.sort((left, right) => left.kind.localeCompare(right.kind) || left.bodyA.localeCompare(right.bodyA)
        || (left.bodyB ?? "").localeCompare(right.bodyB ?? ""));
    state.contacts = nextContacts;
    state.sleep = nextSleep;
    state.events = events;
    state.tick = tick;
    state.generation += 1;
    return events.length;
}
/** AX-PHY-076 */
export function readPhysicsEvents(owner: PhysicsEventStream): readonly PhysicsEvent[] {
    return Object.freeze(requireStream(owner).events.map(event => Object.freeze({ ...event })));
}
/** AX-PHY-077 */
export function readPhysicsEventStreamSnapshot(owner: PhysicsEventStream): PhysicsEventStreamSnapshot {
    const state = requireStream(owner);
    return Object.freeze({ tick: state.tick, generation: state.generation, contactCount: state.contacts.size, bodyCount: state.sleep.size,
        eventCount: state.events.length, byteLength: (state.pairCapacity * 2 + state.bodyCapacity) * 16 });
}
/** AX-PHY-078 */
export function destroyPhysicsEventStream(owner: PhysicsEventStream): void {
    const state = states.get(owner);
    if (state === undefined || !Object.isFrozen(owner))
        throw new TypeError("physics event stream is foreign");
    if (state.closed)
        return;
    state.contacts.clear();
    state.sleep.clear();
    state.events.length = 0;
    state.closed = true;
}
