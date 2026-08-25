const durable = /^[0-9a-f]{32}$/u;
export interface AiStateDefinition {
    readonly id: string;
    readonly parent: number;
    readonly initialChild: number;
}
export interface AiTransitionDefinition {
    readonly id: string;
    readonly source: number;
    readonly target: number;
    readonly eventKind: number;
    readonly priority: number;
}
export interface AiStateProgram {
    readonly stateCount: number;
    readonly transitionCount: number;
    readonly eventKindCount: number;
    readonly byteLength: number;
    readonly closed: boolean;
}
export interface AiScheduler {
    readonly capacity: number;
    readonly agentCount: number;
    readonly pendingEventCount: number;
    readonly generation: number;
    readonly byteLength: number;
    readonly closed: boolean;
}
export interface AiServiceReceipt {
    readonly tick: number;
    readonly eventsConsumed: number;
    readonly agentsServiced: number;
    readonly transitions: number;
    readonly deferredEvents: number;
    readonly generation: number;
}
export interface AiSchedulerSnapshot {
    readonly agents: readonly Readonly<{
        readonly id: string;
        readonly handle: number;
        readonly stateId: string;
    }>[];
    readonly pendingEvents: readonly Readonly<{
        readonly agentId: string;
        readonly eventKind: number;
        readonly tick: number;
    }>[];
    readonly generation: number;
    readonly byteLength: number;
}
interface ProgramState {
    ids: readonly string[] | null;
    parents: Int32Array | null;
    initialLeaves: Uint32Array | null;
    depths: Uint16Array | null;
    transitionIds: readonly string[] | null;
    sources: Uint32Array | null;
    targets: Uint32Array | null;
    kinds: Uint16Array | null;
    priorities: Int16Array | null;
    eventOffsets: Uint32Array | null;
    eventTransitions: Uint32Array | null;
    eventKindCount: number;
    byteLength: number;
    closed: boolean;
}
interface SchedulerState {
    program: AiStateProgram | null;
    programState: ProgramState | null;
    ids: (string | null)[] | null;
    states: Uint32Array | null;
    idWords: Uint32Array | null;
    slotGenerations: Uint32Array | null;
    occupied: Uint8Array | null;
    eventSlots: Uint32Array | null;
    eventKinds: Uint16Array | null;
    eventTicks: Float64Array | null;
    order: Uint32Array | null;
    orderScratch: Uint32Array | null;
    radixCounts: Uint32Array | null;
    consumedMarks: Uint8Array | null;
    servicedMarks: Uint8Array | null;
    transitionCounts: Uint16Array | null;
    hashSlots: Uint32Array | null;
    hashKinds: Uint16Array | null;
    hashTicks: Float64Array | null;
    hashMarks: Uint32Array | null;
    hashGeneration: number;
    hashMask: number;
    capacity: number;
    eventCapacity: number;
    maximumTransitions: number;
    agentCount: number;
    eventCount: number;
    generation: number;
    lastTick: number;
    byteLength: number;
    closed: boolean;
    eventOrderCanonical: boolean;
}
const programs = new WeakMap<AiStateProgram, ProgramState>(), schedulers = new WeakMap<AiScheduler, SchedulerState>();
function exactFrozenArray(value: unknown, maximum: number): value is readonly unknown[] {
    return Array.isArray(value) && Object.isFrozen(value) && value.length <= maximum
        && Reflect.ownKeys(value).length === value.length + 1;
}
function exactRecord(value: unknown, keys: readonly string[]): value is Readonly<Record<string, unknown>> {
    if (typeof value !== "object" || value === null || Array.isArray(value) || !Object.isFrozen(value))
        return false;
    const actual = Object.keys(value).sort(), expected = [...keys].sort();
    return actual.length === expected.length && actual.every((key, index) => key === expected[index]);
}
function requireProgram(owner: AiStateProgram): ProgramState {
    const state = programs.get(owner);
    if (state === undefined || state.closed || state.ids === null || !Object.isFrozen(owner))
        throw new TypeError("AI state program is closed or foreign");
    return state;
}
function requireScheduler(owner: AiScheduler): SchedulerState {
    const state = schedulers.get(owner);
    if (state === undefined || state.closed || state.programState === null || state.ids === null || !Object.isFrozen(owner))
        throw new TypeError("AI scheduler is closed or foreign");
    return state;
}
function initialLeaf(index: number, children: Int32Array, stateCount: number): number {
    let current = index;
    for (let steps = 0; steps <= stateCount; steps += 1) {
        const child = children[current]!;
        if (child < 0)
            return current;
        current = child;
    }
    throw new Error("AI initial-state cycle");
}
/** AX-AI-001 */
export function createAiStateProgram(states:
readonly AiStateDefinition[], transitions: readonly AiTransitionDefinition[], eventKindCount: number): AiStateProgram {
    if (!exactFrozenArray(states, 65535) || states.length < 1 || !exactFrozenArray(transitions, 1048576)
        || !Number.isSafeInteger(eventKindCount) || eventKindCount < 1 || eventKindCount > 256)
        throw new TypeError("AI program input is invalid");
    const stateOrder = states
        .map((_, index) => index).sort((left, right) => states[left]!.id.localeCompare(states[right]!.id)), oldToNew = new Uint32Array(states.length),
        ids: string[] = [], parents = new Int32Array(states.length), children = new Int32Array(states.length), depths = new Uint16Array(states.length);
    children.fill(-1);
    for (let rank = 0; rank < stateOrder.length; rank += 1)
        oldToNew[stateOrder[rank]!] = rank;
    for (let rank = 0; rank < stateOrder.length; rank += 1) {
        const original = stateOrder[rank]!, value = states[original];
        if (!exactRecord(value, ["id", "parent", "initialChild"]) || typeof value.id !== "string" || !durable.test(value.id)
            || (rank > 0 && value.id === ids[rank - 1]) || !Number.isInteger(value.parent) || !Number.isInteger(value.initialChild)
            || value.parent < -1 || value.parent >= states.length || value.initialChild < -1 || value.initialChild >= states.length)
            throw new TypeError("AI state definition is invalid");
        ids.push(value.id);
        parents[rank] = value.parent < 0 ? -1 : oldToNew[value.parent]!;
        children[rank] = value.initialChild < 0 ? -1 : oldToNew[value.initialChild]!;
    }
    for (let index = 0; index < states.length; index += 1) {
        if (children[index]! >= 0 && parents[children[index]!] !== index)
            throw new Error("AI initial child is not a direct child");
        let current = index, depth = 0;
        for (; current >= 0 && depth <= states.length; depth += 1)
            current = parents[current]!;
        if (depth > states.length)
            throw new Error("AI state parent cycle");
        depths[index] = depth - 1;
    }
    const roots = parents.reduce((count, parent) => count + (parent < 0 ? 1 : 0), 0);
    if (roots !== 1)
        throw new Error("AI program requires one root");
    const initialLeaves = new Uint32Array(states.length);
    for (let index = 0; index < states.length; index += 1)
        initialLeaves[index] = initialLeaf(index, children, states.length);
    const transitionOrder = transitions.map((_, index) => index).sort((left, right) => {
        const a = transitions[left]!, b = transitions[right]!;
        return a.eventKind - b.eventKind || a.id.localeCompare(b.id);
    }), transitionIds: string[]
    = [], sources = new Uint32Array(transitions.length), targets = new Uint32Array(transitions.length), kinds = new Uint16Array(transitions.length),
    priorities = new Int16Array(transitions.length), eventOffsets = new Uint32Array(eventKindCount + 1), transitionIdentitySet = new Set<string>();
    for (let rank = 0; rank < transitionOrder.length; rank += 1) {
        const value = transitions[transitionOrder[rank]!]!;
        if (!exactRecord(value, ["id", "source", "target", "eventKind", "priority"]) || typeof value.id !== "string" || !durable.test(value.id)
            || transitionIdentitySet.has(value.id) || !Number.isInteger(value.source) || value.source < 0 || value.source >= states.length
            || !Number.isInteger(value.target) || value.target < 0 || value.target >= states.length || !Number.isInteger(value.eventKind)
            || value.eventKind < 0 || value.eventKind >= eventKindCount || !Number.isInteger(value.priority)
            || value.priority < -32768 || value.priority > 32767)
            throw new TypeError("AI transition definition is invalid");
        transitionIdentitySet.add(value.id);
        transitionIds.push(value.id);
        sources[rank] = oldToNew[value.source]!;
        targets[rank] = oldToNew[value.target]!;
        kinds[rank] = value.eventKind;
        priorities[rank] = value.priority;
        eventOffsets[value.eventKind + 1]! += 1;
    }
    for (let kind = 1; kind < eventOffsets.length; kind += 1)
        eventOffsets[kind]! += eventOffsets[kind - 1]!;
    const eventTransitions = Uint32Array.from({ length: transitions.length },
    (_, index) => index), byteLength = parents.byteLength + children.byteLength + depths.byteLength + initialLeaves.byteLength + sources.byteLength
        + targets.byteLength + kinds.byteLength + priorities.byteLength + eventOffsets.byteLength + eventTransitions.byteLength
        + ids.reduce((sum, value) => sum + value.length * 2, 0) + transitionIds.reduce((sum, value) => sum + value.length * 2, 0);
    const state: ProgramState = { ids: Object.freeze(ids), parents, initialLeaves, depths, transitionIds: Object.freeze(transitionIds),
        sources, targets, kinds, priorities, eventOffsets, eventTransitions, eventKindCount, byteLength, closed: false };
    const facade = Object.freeze(Object.defineProperties({}, { stateCount: { enumerable: true, get: () => state.ids?.length ?? 0 },
        transitionCount: { enumerable: true, get: () => state.transitionIds?.length ?? 0 },
        eventKindCount: { enumerable: true, get: () => state.eventKindCount },
        byteLength: { enumerable: true, get: () => state.byteLength }, closed: { enumerable: true, get: () => state.closed } })) as AiStateProgram;
    programs.set(facade, state);
    return facade;
}
/** AX-AI-002 */
export function createAiScheduler(program: AiStateProgram, capacity: number, eventCapacity: number, maximumTransitions: number): AiScheduler {
    const programState = requireProgram(program);
    if (!Number.isSafeInteger(capacity) || capacity < 1 || capacity > 100000 || !Number.isSafeInteger(eventCapacity) || eventCapacity < 1
        || eventCapacity > 1048576 || !Number.isSafeInteger(maximumTransitions) || maximumTransitions < 1 || maximumTransitions > 256)
        throw new RangeError("AI scheduler capacity is invalid");
    const states = new Uint32Array(capacity),
    idWords = new Uint32Array(capacity * 4), slotGenerations = new Uint32Array(capacity), occupied = new Uint8Array(capacity),
    eventSlots = new Uint32Array(eventCapacity), eventKinds = new Uint16Array(eventCapacity), eventTicks = new Float64Array(eventCapacity),
    order = new Uint32Array(eventCapacity), orderScratch = new Uint32Array(eventCapacity), radixCounts = new Uint32Array(256),
    consumedMarks = new Uint8Array(eventCapacity), servicedMarks = new Uint8Array(capacity), transitionCounts = new Uint16Array(capacity);
    let hashCapacity = 1;
    while (hashCapacity < eventCapacity * 2)
        hashCapacity *= 2;
    const hashSlots = new Uint32Array(hashCapacity), hashKinds = new Uint16Array(hashCapacity),
    hashTicks = new Float64Array(hashCapacity), hashMarks = new Uint32Array(hashCapacity), ids = Array<string | null>(capacity).fill(null);
    slotGenerations.fill(1);
    const byteLength = states.byteLength + idWords.byteLength + slotGenerations.byteLength + occupied.byteLength + eventSlots.byteLength
        + eventKinds.byteLength + eventTicks.byteLength + order.byteLength + orderScratch.byteLength + radixCounts.byteLength
        + consumedMarks.byteLength + servicedMarks.byteLength + transitionCounts.byteLength + hashSlots.byteLength
        + hashKinds.byteLength
        + hashTicks.byteLength + hashMarks.byteLength, state: SchedulerState = { program, programState, ids, states, idWords, slotGenerations, occupied,
        eventSlots, eventKinds, eventTicks, order, orderScratch, radixCounts, consumedMarks, servicedMarks, transitionCounts, capacity, eventCapacity,
        hashSlots, hashKinds, hashTicks, hashMarks, hashGeneration: 1, hashMask: hashCapacity - 1,
        maximumTransitions, agentCount: 0, eventCount: 0,
        generation: 0, lastTick: -1, byteLength, closed: false, eventOrderCanonical: true };
    const facade = Object.freeze(Object.defineProperties({}, { capacity: { enumerable: true, value: capacity },
        agentCount: { enumerable: true, get: () => state.agentCount }, pendingEventCount: { enumerable: true, get: () => state.eventCount },
        generation: { enumerable: true, get: () => state.generation }, byteLength: { enumerable: true, get: () => state.byteLength },
        closed: { enumerable: true, get: () => state.closed } })) as AiScheduler;
    schedulers.set(facade, state);
    return facade;
}
function decodeHandle(state: SchedulerState, handle: number): number {
    if (!Number.isSafeInteger(handle) || handle < 1)
        throw new TypeError("AI agent handle is invalid");
    const slot = (handle - 1) % state.capacity, generation = Math.floor((handle - 1) / state.capacity);
    if (state.occupied![slot] === 0 || state.slotGenerations![slot] !== generation)
        throw new TypeError("AI agent handle is stale");
    return slot;
}
/** AX-AI-003 */
export function allocateAiAgent(scheduler: AiScheduler, agentId: string): number {
    const state = requireScheduler(scheduler);
    if (typeof agentId !== "string" || !durable.test(agentId) || state.ids!.includes(agentId))
        throw new TypeError("AI agent identity is invalid");
    const slot = state.occupied!.indexOf(0);
    if (slot < 0)
        throw new RangeError("AI agent capacity is exhausted");
    const generation = state.slotGenerations![slot]!;
    if (generation * state.capacity + slot + 1 > Number.MAX_SAFE_INTEGER)
        throw new RangeError("AI handle is exhausted");
    state.ids![slot] = agentId;
    state.states![slot] = state.programState!.initialLeaves![state.programState!.parents!.indexOf(-1)]!;
    for (let word = 0; word < 4; word += 1)
        state.idWords![slot * 4 + word] = Number.parseInt(agentId.slice(word * 8, word * 8 + 8), 16);
    state.occupied![slot] = 1;
    state.agentCount += 1;
    state.byteLength += agentId.length * 2;
    state.generation += 1;
    return generation * state.capacity + slot + 1;
}
/** AX-AI-004 */
export function releaseAiAgent(scheduler: AiScheduler, handle: number): void {
    const state = requireScheduler(scheduler), slot = decodeHandle(state, handle);
    let write = 0;
    for (let read = 0; read < state.eventCount; read += 1)
        if (state.eventSlots![read] !== slot) {
            state.eventSlots![write] = state.eventSlots![read]!;
            state.eventKinds![write] = state.eventKinds![read]!;
            state.eventTicks![write] = state.eventTicks![read]!;
            write += 1;
        }
    state.eventCount = write;
    rebuildEventHash(state);
    state.byteLength -= state.ids![slot]!.length * 2;
    state.ids![slot] = null;
    state.agentCount -= 1;
    const nextGeneration = state.slotGenerations![slot]! + 1;
    if (nextGeneration <= 0xffffffff) {
        state.slotGenerations![slot] = nextGeneration;
        state.occupied![slot] = 0;
    }
    else
        state.occupied![slot] = 2;
    state.generation += 1;
}
function eventHash(slot: number, kind: number, tick: number, mask: number): number {
    const low = tick >>> 0, high = Math.floor(tick / 4294967296);
    return (Math.imul(slot + 1, 0x9e3779b1) ^ Math.imul(kind + 1, 0x85ebca6b)
        ^ Math.imul(low, 0xc2b2ae35) ^ Math.imul(high, 0x27d4eb2f)) >>> 0 & mask;
}
function findEventHashSlot(state: SchedulerState, slot: number, kind: number, tick: number): number {
    let index = eventHash(slot, kind, tick, state.hashMask);
    while (state.hashMarks![index] === state.hashGeneration) {
        if (state.hashSlots![index] === slot && state.hashKinds![index] === kind && state.hashTicks![index] === tick)
            return ~index;
        index = index + 1 & state.hashMask;
    }
    return index;
}
function rebuildEventHash(state: SchedulerState): void {
    state.hashGeneration += 1;
    if (state.hashGeneration > 0xffffffff) {
        state.hashMarks!.fill(0);
        state.hashGeneration = 1;
    }
    for (let event = 0; event < state.eventCount; event += 1) {
        const slot = state
            .eventSlots![event]!, kind = state.eventKinds![event]!, tick = state.eventTicks![event]!, index = findEventHashSlot(state, slot, kind, tick);
        if (index < 0)
            throw new Error("AI event hash contains duplicate authority");
        state.hashMarks![index] = state.hashGeneration;
        state.hashSlots![index] = slot;
        state.hashKinds![index] = kind;
        state.hashTicks![index] = tick;
    }
}
function eventOrderCompare(state: SchedulerState, left: number, rightSlot: number, rightKind: number, rightTick: number): number {
    const tickOrder = state.eventTicks![left]! - rightTick;
    if (tickOrder !== 0)
        return tickOrder;
    const leftId = state.ids![state.eventSlots![left]!]!, rightId = state.ids![rightSlot]!;
    return leftId < rightId ? -1 : leftId > rightId ? 1 : state.eventKinds![left]! - rightKind;
}
/** AX-AI-005 */
export function publishAiEvent(scheduler: AiScheduler, handle: number, eventKind: number, tick: number): void {
    const state = requireScheduler(scheduler), slot = decodeHandle(state, handle);
    if (!Number.isSafeInteger(eventKind) || eventKind < 0 || eventKind >= state.programState!.eventKindCount
        || !Number.isSafeInteger(tick) || tick < 0 || tick > Number.MAX_SAFE_INTEGER || tick < state.lastTick)
        throw new RangeError("AI event is invalid");
    const hashIndex = findEventHashSlot(state, slot, eventKind, tick);
    if (hashIndex < 0)
        return;
    if (state.eventCount >= state.eventCapacity)
        throw new RangeError("AI event capacity is exhausted");
    if (state.eventCount > 0 && eventOrderCompare(state, state.eventCount - 1, slot, eventKind, tick) > 0)
        state.eventOrderCanonical = false;
    state.eventSlots![state.eventCount] = slot;
    state.eventKinds![state.eventCount] = eventKind;
    state.eventTicks![state.eventCount] = tick;
    state.hashMarks![hashIndex] = state.hashGeneration;
    state.hashSlots![hashIndex] = slot;
    state.hashKinds![hashIndex] = eventKind;
    state.hashTicks![hashIndex] = tick;
    state.eventCount += 1;
    state.generation += 1;
}
function transitionFor(state: SchedulerState, slot: number, kind: number): number {
    const program = state.programState!, start = program.eventOffsets![kind]!, end = program.eventOffsets![kind + 1]!;
    let best = -1, active = state.states![slot]!;
    for (let rank = start; rank < end; rank += 1) {
        const source = program.sources![rank]!;
        let ancestor = active;
        while (ancestor !== source && ancestor !== 0xffffffff)
            ancestor = program.parents![ancestor]! >>> 0;
        if (ancestor !== source)
            continue;
        if (best < 0 || program.depths![source]! > program.depths![program.sources![best]!]!
            || (program.depths![source] === program.depths![program.sources![best]!]
                && (program.priorities![rank]! > program.priorities![best]!
                    || (program.priorities![rank] === program.priorities![best]
                        && program.transitionIds![rank]! < program.transitionIds![best]!))))
            best = rank;
    }
    return best;
}
function eventRadixDigit(state: SchedulerState, eventIndex: number, pass: number): number {
    if (pass === 0)
        return state.eventKinds![eventIndex]!;
    if (pass <= 16) {
        const byte = pass - 1, word = 3 - Math.floor(byte / 4), shift = byte % 4 * 8;
        return state.idWords![state.eventSlots![eventIndex]! * 4 + word]! >>> shift & 255;
    }
    const tickByte = pass - 17;
    return Math.floor(state.eventTicks![eventIndex]! / 2 ** (tickByte * 8)) % 256;
}
function sortEventOrder(state: SchedulerState): void {
    for (let index = 0; index < state.eventCount; index += 1)
        state.order![index] = index;
    let source = state.order!, target = state.orderScratch!;
    for (let pass = 0; pass < 24; pass += 1) {
        state.radixCounts!.fill(0);
        for (let index = 0; index < state.eventCount; index += 1)
            state.radixCounts![eventRadixDigit(state, source[index]!, pass)]! += 1;
        let offset = 0;
        for (let digit = 0; digit < 256; digit += 1) {
            const count = state.radixCounts![digit]!;
            state.radixCounts![digit] = offset;
            offset += count;
        }
        for (let index = 0; index < state.eventCount; index += 1) {
            const eventIndex = source[index]!, digit = eventRadixDigit(state, eventIndex, pass);
            target[state.radixCounts![digit]!] = eventIndex;
            state.radixCounts![digit]! += 1;
        }
        const swap = source;
        source = target;
        target = swap;
    }
    if (source !== state.order)
        state.order!.set(source.subarray(0, state.eventCount), 0);
}
/** AX-AI-006 */
export function serviceAiScheduler(scheduler: AiScheduler, tick: number, workUnitLimit: number): AiServiceReceipt {
    const state = requireScheduler(scheduler);
    if (!Number.isSafeInteger(tick) || tick < 0 || tick > Number.MAX_SAFE_INTEGER || tick < state.lastTick
        || !Number.isSafeInteger(workUnitLimit) || workUnitLimit < 1 || workUnitLimit > 1000000)
        throw new RangeError("AI service input is invalid");
    state.consumedMarks!.fill(0, 0, state.eventCount);
    state.servicedMarks!.fill(0);
    state.transitionCounts!.fill(0);
    if (state.eventOrderCanonical)
        for (let index = 0; index < state.eventCount; index += 1)
            state.order![index] = index;
    else
        sortEventOrder(state);
    let consumed = 0, transitions = 0, serviced = 0;
    for (let orderIndex = 0; orderIndex < state.eventCount; orderIndex += 1) {
        const eventIndex = state.order![orderIndex]!;
        if (state.eventTicks![eventIndex]! > tick)
            continue;
        const slot = state.eventSlots![eventIndex]!, transition = transitionFor(state, slot, state.eventKinds![eventIndex]!);
        if (transition >= 0 && (transitions >= workUnitLimit || state.transitionCounts![slot]! >= state.maximumTransitions))
            continue;
        state.consumedMarks![eventIndex] = 1;
        consumed += 1;
        if (state.servicedMarks![slot] === 0) {
            state.servicedMarks![slot] = 1;
            serviced += 1;
        }
        if (transition >= 0) {
            state.states![slot] = state.programState!.initialLeaves![state.programState!.targets![transition]!]!;
            state.transitionCounts![slot]! += 1;
            transitions += 1;
        }
    }
    let write = 0;
    for (let read = 0; read < state.eventCount; read += 1)
        if (state.consumedMarks![read] === 0) {
            state.eventSlots![write] = state.eventSlots![read]!;
            state.eventKinds![write] = state.eventKinds![read]!;
            state.eventTicks![write] = state.eventTicks![read]!;
            write += 1;
        }
    state.eventCount = write;
    state.lastTick = tick;
    state.generation += 1;
    rebuildEventHash(state);
    state.eventOrderCanonical = true;
    for (let index = 1; index < write; index += 1)
        if (eventOrderCompare(state, index - 1, state.eventSlots![index]!, state.eventKinds![index]!, state.eventTicks![index]!) > 0) {
            state.eventOrderCanonical = false;
            break;
        }
    return Object.freeze({ tick, eventsConsumed: consumed, agentsServiced: serviced, transitions,
        deferredEvents: write, generation: state.generation });
}
/** AX-AI-007 */
export function readAiSchedulerSnapshot(scheduler: AiScheduler): AiSchedulerSnapshot {
    const state = requireScheduler(scheduler), agents = [] as {
        id: string;
        handle: number;
        stateId: string;
    }[];
    for (let slot = 0; slot < state.capacity; slot += 1)
        if (state.occupied![slot] !== 0)
            agents.push(Object.freeze({ id: state.ids![slot]!,
                handle: state.slotGenerations![slot]! * state.capacity + slot + 1, stateId: state.programState!.ids![state.states![slot]!]! }));
    agents.sort((a, b) => a.id.localeCompare(b.id));
    const pendingEvents = Array.from({ length: state.eventCount }, (_, index) => Object.freeze({ agentId: state.ids![state.eventSlots![index]!]!,
        eventKind: state.eventKinds![index]!, tick: state.eventTicks![index]! }))
        .sort((a, b) => a.tick - b.tick || a.agentId.localeCompare(b.agentId) || a.eventKind - b.eventKind);
    return Object.freeze({ agents: Object.freeze(agents), pendingEvents: Object.freeze(pendingEvents),
        generation: state.generation, byteLength: state.byteLength });
}
/** AX-AI-008 */
export function destroyAiScheduler(scheduler: AiScheduler): void {
    const state = schedulers.get(scheduler);
    if (state === undefined || !Object.isFrozen(scheduler))
        throw new TypeError("AI scheduler is foreign");
    if (!state.closed) {
        state.program = null;
        state.programState = null;
        state.ids = null;
        state.states = null;
        state.slotGenerations = null;
        state.occupied = null;
        state.idWords = null;
        state.eventSlots = null;
        state.eventKinds = null;
        state.eventTicks = null;
        state.order = null;
        state.orderScratch = null;
        state.radixCounts = null;
        state.consumedMarks = null;
        state.servicedMarks = null;
        state.transitionCounts = null;
        state.hashSlots = null;
        state.hashKinds = null;
        state.hashTicks = null;
        state.hashMarks = null;
        state.agentCount = 0;
        state.eventCount = 0;
        state.byteLength = 0;
        state.closed = true;
    }
}
/** AX-AI-009 */
export function destroyAiStateProgram(program: AiStateProgram): void {
    const state = programs.get(program);
    if (state === undefined || !Object.isFrozen(program))
        throw new TypeError("AI state program is foreign");
    if (!state.closed) {
        state.ids = null;
        state.parents = null;
        state.initialLeaves = null;
        state.depths = null;
        state.transitionIds = null;
        state.sources = null;
        state.targets = null;
        state.kinds = null;
        state.priorities = null;
        state.eventOffsets = null;
        state.eventTransitions = null;
        state.byteLength = 0;
        state.closed = true;
    }
}
