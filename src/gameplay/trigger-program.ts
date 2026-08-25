export interface TriggerDependencyDefinition {
    readonly triggerId: string;
    readonly delayed: boolean;
}
export interface TriggerDefinition {
    readonly id: string;
    readonly readKeys: readonly number[];
    readonly instantDependencies: readonly TriggerDependencyDefinition[];
}
export interface TriggerProgram {
    readonly triggerCount: number;
    readonly keyCount: number;
    readonly readEdgeCount: number;
    readonly byteLength: number;
    readonly generation: number;
    readonly closed: boolean;
}
export interface TriggerProgramSnapshot {
    readonly definitions: readonly TriggerDefinition[];
    readonly instantOrder: readonly number[];
    readonly triggerCount: number;
    readonly readEdgeCount: number;
    readonly byteLength: number;
}
interface State {
    definitions: readonly TriggerDefinition[] | null;
    offsets: Uint32Array | null;
    readers: Uint32Array | null;
    order: Uint32Array | null;
    marks: Uint32Array | null;
    keyCount: number;
    generation: number;
    byteLength: number;
    closed: boolean;
}
const states = new WeakMap<TriggerProgram, State>(), durableId = /^[0-9a-f]{32}$/u;
function exactFrozenArray(value: unknown, maximum: number): value is readonly unknown[] {
    if (!Array.isArray(value) || !Object.isFrozen(value) || value.length > maximum)
        return false;
    for (let index = 0; index < value.length; index += 1)
        if (!Object.prototype.hasOwnProperty.call(value, index))
            return false;
    return Reflect.ownKeys(value).length === value.length + 1;
}
function exactFrozenRecord(value: unknown, keys: readonly string[]): value is Record<string, unknown> {
    if (typeof value !== "object" || value === null || Array.isArray(value) || !Object.isFrozen(value))
        return false;
    const own = Reflect.ownKeys(value);
    if (own.length !== keys.length || own.some(key => typeof key !== "string") || own.some(key => !keys.includes(key as string)))
        return false;
    for (const key of keys) {
        const descriptor = Object.getOwnPropertyDescriptor(value, key);
        if (descriptor === undefined || !("value" in descriptor) || !descriptor.enumerable)
            return false;
    }
    return true;
}
function requireProgram(program: TriggerProgram): State {
    const state = states.get(program);
    if (state === undefined || state.closed || state.definitions === null || state.offsets === null || state.readers === null
        || state.order === null || state.marks === null || !Object.isFrozen(program))
        throw new TypeError("trigger program is closed or foreign");
    return state;
}
function insertReady(ready: number[], value: number): void {
    let low = 0, high = ready.length;
    while (low < high) {
        const middle = (low + high) >>> 1;
        if (ready[middle]! < value)
            low = middle + 1;
        else
            high = middle;
    }
    ready.splice(low, 0, value);
}
function siftCandidateHeap(output: Uint32Array, initialRoot: number, size: number): void {
    let root = initialRoot;
    for (;;) {
        const left = root * 2 + 1;
        if (left >= size)
            return;
        const right = left + 1, child = right < size && output[right]! > output[left]! ? right : left;
        if (output[root]! >= output[child]!)
            return;
        const swap = output[root]!;
        output[root] = output[child]!;
        output[child] = swap;
        root = child;
    }
}
function sortCandidatePrefix(output: Uint32Array, count: number): void {
    for (let root = (count >>> 1) - 1; root >= 0; root -= 1)
        siftCandidateHeap(output, root, count);
    for (let size = count - 1; size > 0; size -= 1) {
        const swap = output[0]!;
        output[0] = output[size]!;
        output[size] = swap;
        siftCandidateHeap(output, 0, size);
    }
}
function cyclePath(outgoing: readonly number[][], definitions: readonly TriggerDefinition[]): never {
    const color = new Uint8Array(definitions.length), position = new Int32Array(definitions.length);
    position.fill(-1);
    for (let start = 0; start < definitions.length; start += 1) {
        if (color[start] !== 0)
            continue;
        const stack = [start], cursors = [0];
        color[start] = 1;
        position[start] = 0;
        while (stack.length > 0) {
            const top = stack.length - 1, node = stack[top]!, targets = outgoing[node]!, cursor = cursors[top]!;
            if (cursor >= targets.length) {
                color[node] = 2;
                position[node] = -1;
                stack.pop();
                cursors.pop();
                continue;
            }
            cursors[top] = cursor + 1;
            const target = targets[cursor]!;
            if (color[target] === 1) {
                const path = [...stack.slice(position[target]!), target].map(rank => definitions[rank]!.id).join(">");
                throw new Error(`instant trigger cycle:${path}`);
            }
            if (color[target] === 0) {
                color[target] = 1;
                position[target] = stack.length;
                stack.push(target);
                cursors.push(0);
            }
        }
    }
    throw new Error("instant trigger cycle:unknown");
}
/** AX-TRG-001 */
export function createTriggerProgram(source: readonly TriggerDefinition[], keyCount: number): TriggerProgram {
    if (!exactFrozenArray(source, 1000000) || source.length < 1 || !Number.isSafeInteger(keyCount) || keyCount < 1 || keyCount > 65535)
        throw new RangeError("trigger program limits are invalid");
    const definitions: TriggerDefinition[] = [], ids = new Map<string, number>();
    for (const raw of source) {
        if (!exactFrozenRecord(raw, ["id", "instantDependencies", "readKeys"]) || typeof raw.id !== "string"
            || !durableId.test(raw.id) || !exactFrozenArray(raw.readKeys, 32) || !exactFrozenArray(raw.instantDependencies, 1000000))
            throw new TypeError("trigger definition is invalid");
        let prior = -1;
        const reads = raw.readKeys.map(value => {
            if (!Number.isSafeInteger(value) || value < 0 || value >= keyCount || value <= prior)
                throw new RangeError("trigger read key is invalid");
            prior = value;
            return value;
        });
        const dependencies = raw.instantDependencies.map(value => {
            if (!exactFrozenRecord(value, ["delayed", "triggerId"]) || typeof value.triggerId !== "string"
                || !durableId.test(value.triggerId) || typeof value.delayed !== "boolean")
                throw new TypeError("trigger dependency is invalid");
            return Object.freeze({ triggerId: value.triggerId, delayed: value.delayed });
        });
        definitions.push(Object.freeze({ id: raw.id, readKeys: Object.freeze(reads), instantDependencies: Object.freeze(dependencies) }));
    }
    definitions.sort((left, right) => left.id < right.id ? -1 : left.id > right.id ? 1 : 0);
    for (let rank = 0; rank < definitions.length; rank += 1) {
        if (rank > 0 && definitions[rank - 1]!.id === definitions[rank]!.id)
            throw new Error("duplicate trigger identity");
        ids.set(definitions[rank]!.id, rank);
    }
    let edgeCount = 0;
    const counts = new Uint32Array(keyCount),
    outgoing: number[][] = Array.from({ length: definitions.length }, () => []), indegree = new Uint32Array(definitions.length);
    for (let rank = 0; rank < definitions.length; rank += 1) {
        const definition = definitions[rank]!;
        edgeCount += definition.readKeys.length;
        if (edgeCount > 16000000)
            throw new RangeError("trigger read-edge limit exceeded");
        for (const key of definition.readKeys)
            counts[key] = counts[key]! + 1;
        const seen = new Set<string>();
        for (const dependency of definition.instantDependencies) {
            if (seen.has(dependency.triggerId))
                throw new Error("duplicate trigger dependency");
            seen.add(dependency.triggerId);
            const dependencyRank = ids.get(dependency.triggerId);
            if (dependencyRank === undefined)
                throw new Error("unknown trigger dependency");
            if (!dependency.delayed) {
                if (dependencyRank === rank)
                    throw new Error("instant trigger self dependency");
                outgoing[dependencyRank]!.push(rank);
                indegree[rank] = indegree[rank]! + 1;
            }
        }
    }
    for (const targets of outgoing)
        targets.sort((left, right) => left - right);
    const ready: number[] = [];
    for (let rank = 0; rank < definitions.length; rank += 1)
        if (indegree[rank] === 0)
            ready.push(rank);
    const order = new Uint32Array(definitions.length);
    let written = 0;
    while (ready.length > 0) {
        const rank = ready.shift()!;
        order[written++] = rank;
        for (const target of outgoing[rank]!) {
            indegree[target] = indegree[target]! - 1;
            if (indegree[target] === 0)
                insertReady(ready, target);
        }
    }
    if (written !== definitions.length)
        cyclePath(outgoing, definitions);
    const offsets = new Uint32Array(keyCount + 1);
    for (let key = 0; key < keyCount; key += 1)
        offsets[key + 1] = offsets[key]! + counts[key]!;
    const cursor = offsets.slice(0, keyCount), readers = new Uint32Array(edgeCount);
    for (let rank = 0; rank < definitions.length; rank += 1)
        for (const key of definitions[rank]!.readKeys) {
            readers[cursor[key]!] = rank;
            cursor[key] = cursor[key]! + 1;
        }
    const marks = new Uint32Array(definitions.length), strings = definitions.reduce((total, definition) => total + definition.id.length * 2
        + definition.instantDependencies.reduce((sum, dependency) => sum + dependency.triggerId
            .length * 2 + 1, 0), 0), byteLength = offsets.byteLength + readers.byteLength + order.byteLength + marks.byteLength + strings + edgeCount * 4;
    const state: State = { definitions: Object.freeze(definitions), offsets, readers, order, marks, keyCount,
        generation: 0, byteLength, closed: false };
    const facade = Object.freeze(Object.defineProperties({}, {
        triggerCount: { enumerable: true, value: definitions.length }, readEdgeCount: { enumerable: true, value: edgeCount },
        keyCount: { enumerable: true, value: keyCount },
        byteLength: { enumerable: true, get: () => state.byteLength }, generation: { enumerable: true, get: () => state.generation },
        closed: { enumerable: true, get: () => state.closed },
    })) as TriggerProgram;
    states.set(facade, state);
    return facade;
}
/** AX-TRG-002 */
export function collectTriggerCandidates(program: TriggerProgram, changedKeys: readonly number[] | "resync", output: Uint32Array): number {
    const state = requireProgram(program), count = state.definitions!.length;
    if (!(output instanceof Uint32Array) || output.length < count)
        throw new RangeError("trigger candidate output is invalid");
    if (changedKeys === "resync") {
        for (let rank = 0; rank < count; rank += 1)
            output[rank] = rank;
        return count;
    }
    if (!exactFrozenArray(changedKeys, state.keyCount))
        throw new TypeError("changed trigger keys are invalid");
    for (const key of changedKeys)
        if (!Number.isSafeInteger(key) || key < 0 || key >= state.keyCount)
            throw new RangeError("changed trigger key is invalid");
    state.generation = state.generation === 0xffffffff ? 1 : state.generation + 1;
    if (state.generation === 1)
        state.marks!.fill(0);
    let written = 0;
    for (const key of changedKeys)
        for (let at = state.offsets![key]!; at < state.offsets![key + 1]!; at += 1) {
            const rank = state.readers![at]!;
            if (state.marks![rank] !== state.generation) {
                state.marks![rank] = state.generation;
                output[written++] = rank;
            }
        }
    sortCandidatePrefix(output, written);
    return written;
}
/** AX-TRG-015 */
export function collectTriggerCandidatesByKeyBuffer(program: TriggerProgram, changedKeys: Uint16Array, changedCount: number, output: Uint32Array): number {
    const state = requireProgram(program), count = state.definitions!.length;
    if (!(changedKeys instanceof Uint16Array) || !Number.isSafeInteger(changedCount) || changedCount < 0
        || changedCount > changedKeys.length || !(output instanceof Uint32Array) || output.length < count)
        throw new RangeError("trigger candidate buffer input is invalid");
    for (let index = 0; index < changedCount; index += 1)
        if (changedKeys[index]! >= state.keyCount)
            throw new RangeError("changed trigger key is invalid");
    state.generation = state.generation === 0xffffffff ? 1 : state.generation + 1;
    if (state.generation === 1)
        state.marks!.fill(0);
    let written = 0;
    for (let index = 0; index < changedCount; index += 1) {
        const key = changedKeys[index]!;
        for (let at = state.offsets![key]!; at < state.offsets![key + 1]!; at += 1) {
            const rank = state.readers![at]!;
            if (state.marks![rank] !== state.generation) {
                state.marks![rank] = state.generation;
                output[written++] = rank;
            }
        }
    }
    sortCandidatePrefix(output, written);
    return written;
}
/** AX-TRG-003 */
export function readTriggerProgramSnapshot(program: TriggerProgram): TriggerProgramSnapshot {
    const state = requireProgram(program), definitions = state.definitions!.map(definition => Object.freeze({ id: definition.id,
        readKeys: Object.freeze([...definition.readKeys]), instantDependencies: Object.freeze(definition.instantDependencies
            .map(dependency => Object.freeze({ ...dependency }))) }));
    return Object.freeze({ definitions: Object.freeze(definitions), instantOrder: Object.freeze(Array.from(state.order!)),
        triggerCount: definitions.length, readEdgeCount: state.readers!.length, byteLength: state.byteLength });
}
/** AX-TRG-004 */
export function destroyTriggerProgram(program: TriggerProgram): void {
    const state = states.get(program);
    if (state === undefined || !Object.isFrozen(program))
        throw new TypeError("trigger program is foreign");
    if (!state.closed) {
        state.definitions = null;
        state.offsets = null;
        state.readers = null;
        state.order = null;
        state.marks = null;
        state.byteLength = 0;
        state.closed = true;
    }
}
