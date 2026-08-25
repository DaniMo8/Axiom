import { abortGameDataTransaction, beginGameDataTransaction, canonicalizeGameDataValueByKey,
commitGameDataTransaction, readGameDataNumericByKey, setGameDataBaseValueByKey, type TypedStoreCandidate } from "../game-data/game-data-store.ts";
import { appendCausalTraceTree, type CausalTrace, type CausalTraceRecord } from "./causal-trace.ts";
import { collectTriggerCandidates, collectTriggerCandidatesByKeyBuffer,
createTriggerProgram, destroyTriggerProgram, readTriggerProgramSnapshot, type TriggerProgram } from "./trigger-program.ts";
export type ObjectiveState = "hidden" | "active" | "succeeded" | "failed";
export type TriggerConditionNode = Readonly<Record<string, unknown>>;
export type TriggerEffect = Readonly<Record<string, unknown>>;
export interface TriggerRuntimeRule {
    readonly id: string;
    readonly conditions: readonly TriggerConditionNode[];
    readonly root: number;
    readonly effects: readonly TriggerEffect[];
    readonly rearm: "always" | "once" | "cooldown";
    readonly cooldownTicks: number;
}
export interface TriggerObjectiveDefinition {
    readonly id: string;
    readonly initialState: ObjectiveState;
}
export interface TriggerIntent {
    readonly kind: "event" | "scene" | "ending";
    readonly id: string;
    readonly value: number;
}
export interface TriggerRuntime {
    readonly triggerCount: number;
    readonly objectiveCount: number;
    readonly pendingIntentCount: number;
    readonly generation: number;
    readonly byteLength: number;
    readonly closed: boolean;
}
export interface TriggerCascadeReceipt {
    readonly tick: number;
    readonly waves: number;
    readonly evaluations: number;
    readonly effects: number;
    readonly storeGeneration: number;
    readonly objectiveGeneration: number;
    readonly intentCount: number;
}
export interface TriggerRuntimeSnapshot {
    readonly objectives: readonly Readonly<{
        readonly id: string;
        readonly state: ObjectiveState;
    }>[];
    readonly priorOutcomes: readonly boolean[];
    readonly firedEver: readonly boolean[];
    readonly pendingIntents: readonly TriggerIntent[];
    readonly generation: number;
    readonly traceFailures: number;
    readonly byteLength: number;
}
export interface TriggerRuntimeRestoreReport {
    readonly objectives: number;
    readonly triggers: number;
    readonly intents: number;
    readonly lastTick: number;
    readonly generation: number;
}
interface State {
    rules: readonly TriggerRuntimeRule[] | null;
    objectiveIds: readonly string[] | null;
    objectiveStates: Uint8Array | null;
    initialObjectiveStates: Uint8Array | null;
    workObjectives: Uint8Array | null;
    priorOutcomes: Uint8Array | null;
    currentOutcomes: Uint8Array | null;
    firedEver: Uint8Array | null;
    workFiredEver: Uint8Array | null;
    lastFiredTicks: Float64Array | null;
    workLastFiredTicks: Float64Array | null;
    conditionScratch: Uint8Array | null;
    overlayValues: Float64Array | null;
    overlayPresent: Uint8Array | null;
    overlayChanged: Uint8Array | null;
    waveChanged: Uint8Array | null;
    changedKeys: Uint16Array | null;
    candidates: Uint32Array | null;
    nextCandidates: Uint32Array | null;
    firedRanks: Uint32Array | null;
    candidateMarks: Uint32Array | null;
    dependencyOffsets: Uint32Array | null;
    dependencyReaders: Uint32Array | null;
    dependencyDelayed: Uint8Array | null;
    pendingDelayed: Uint8Array | null;
    workPendingDelayed: Uint8Array | null;
    intentKinds: Uint8Array | null;
    intentIds: (string | null)[] | null;
    intentValues: Float64Array | null;
    program: TriggerProgram | null;
    trace: CausalTrace | null;
    triggerRanks: Map<string, number> | null;
    pendingIntentCount: number;
    maximumWaves: number;
    maximumEvaluations: number;
    maximumEffects: number;
    lastTick: number;
    generation: number;
    markGeneration: number;
    traceFailures: number;
    byteLength: number;
    executing: boolean;
    closed: boolean;
}
const states = new WeakMap<TriggerRuntime,
State>(), durable = /^[0-9a-f]{32}$/u, objectiveNames: readonly ObjectiveState[] = Object.freeze(["hidden", "active", "succeeded", "failed"]);
function exactArray(value: unknown, maximum: number): value is readonly unknown[] {
    if (!Array.isArray(value) || !Object.isFrozen(value) || value.length > maximum || Reflect.ownKeys(value).length !== value.length + 1)
        return false;
    for (let index = 0; index < value.length; index += 1)
        if (!Object.prototype.hasOwnProperty.call(value, index))
            return false;
    return true;
}
function exactRecord(value: unknown, keys: readonly string[]): value is Record<string, unknown> {
    if (typeof value !== "object" || value === null || Array.isArray(value) || !Object.isFrozen(value))
        return false;
    const own = Reflect.ownKeys(value);
    if (own.length !== keys.length || own.some(key => typeof key !== "string" || !keys.includes(key)))
        return false;
    return keys.every(key => {
        const descriptor = Object.getOwnPropertyDescriptor(value, key);
        return descriptor !== undefined && "value" in descriptor && descriptor.enumerable;
    });
}
function requireRuntime(runtime: TriggerRuntime): State {
    const state = states.get(runtime);
    if (state === undefined || state.closed || state.program === null || state.rules === null || state.objectiveIds === null
        || state.objectiveStates === null || state.initialObjectiveStates === null || state.workObjectives === null
        || state.priorOutcomes === null || state.currentOutcomes === null
        || state.firedEver === null || state.workFiredEver === null || state.lastFiredTicks === null || state.workLastFiredTicks === null
        || state.conditionScratch === null || state.overlayValues === null || state.overlayPresent === null
        || state.overlayChanged === null || state.waveChanged === null || state.changedKeys === null || state.candidates === null
        || state.nextCandidates === null || state.firedRanks === null || state.candidateMarks === null
        || state.dependencyOffsets === null || state.dependencyReaders === null || state.dependencyDelayed === null
        || state.pendingDelayed === null || state.workPendingDelayed === null || state.intentKinds === null || state.intentIds === null
        || state.intentValues === null || state.triggerRanks === null || !Object.isFrozen(runtime))
        throw new TypeError("trigger runtime is closed or foreign");
    return state;
}
function stateCode(value: unknown): number {
    const index = objectiveNames.indexOf(value as ObjectiveState);
    if (index < 0)
        throw new TypeError("objective state is invalid");
    return index;
}
function compareNumber(left: number, operation: unknown, right: number): boolean {
    if (operation === "eq")
        return Object.is(left, right);
    if (operation === "ne")
        return !Object.is(left, right);
    if (operation === "lt")
        return left < right;
    if (operation === "le")
        return left <= right;
    if (operation === "gt")
        return left > right;
    if (operation === "ge")
        return left >= right;
    throw new TypeError("numeric comparison is invalid");
}
function sift(output: Uint32Array, initialRoot: number, size: number): void {
    let root = initialRoot;
    for (;;) {
        const left = root * 2 + 1;
        if (left >= size)
            return;
        const right = left + 1, child = right < size && output[right]! > output[left]! ? right : left;
        if (output[root]! >= output[child]!)
            return;
        const value = output[root]!;
        output[root] = output[child]!;
        output[child] = value;
        root = child;
    }
}
function sortPrefix(output: Uint32Array, count: number): void {
    for (let root = (count >>> 1) - 1; root >= 0; root -= 1)
        sift(output, root, count);
    for (let size = count - 1; size > 0; size -= 1) {
        const value = output[0]!;
        output[0] = output[size]!;
        output[size] = value;
        sift(output, 0, size);
    }
}
/** AX-TRG-009 */
export function createTriggerRuntime(program:
TriggerProgram, rulesSource: readonly TriggerRuntimeRule[], objectivesSource: readonly TriggerObjectiveDefinition[],
maximumWaves: number, maximumEvaluations: number, maximumEffects: number, intentCapacity: number, trace: CausalTrace | null): TriggerRuntime {
    const programSnapshot = readTriggerProgramSnapshot(program), count = programSnapshot.triggerCount;
    if (!exactArray(rulesSource, 1000000) || rulesSource.length !== count || !exactArray(objectivesSource, 65535)
        || !Number.isSafeInteger(maximumWaves) || maximumWaves < 1 || maximumWaves > 256
        || !Number.isSafeInteger(maximumEvaluations) || maximumEvaluations < 1 || maximumEvaluations > 1000000
        || !Number.isSafeInteger(maximumEffects) || maximumEffects < 1 || maximumEffects > 10000000
        || !Number.isSafeInteger(intentCapacity) || intentCapacity < 0 || intentCapacity > 65535)
        throw new RangeError("trigger runtime limits are invalid");
    if (trace !== null && (typeof trace !== "object" || trace.closed))
        throw new TypeError("trigger runtime trace is invalid");
    const objectiveIds: string[] = [], objectiveStates = new Uint8Array(objectivesSource.length), objectiveMap = new Map<string, number>();
    for (let index = 0; index < objectivesSource.length; index += 1) {
        const raw = objectivesSource[index]!;
        if (!exactRecord(raw, ["id", "initialState"]) || typeof raw.id !== "string" || !durable.test(raw.id) || objectiveMap.has(raw.id))
            throw new TypeError("objective definition is invalid");
        objectiveMap.set(raw.id, index);
        objectiveIds.push(raw.id);
        objectiveStates[index] = stateCode(raw.initialState);
    }
    const byId = new Map<string, TriggerRuntimeRule>();
    for (const raw of rulesSource) {
        if (!exactRecord(raw, ["conditions", "cooldownTicks", "effects", "id", "rearm", "root"]) || typeof raw.id !== "string"
            || !durable.test(raw.id) || byId.has(raw.id) || !exactArray(raw.conditions, 65535) || !exactArray(raw.effects, 65535)
            || !Number.isSafeInteger(raw.root) || raw.root < 0 || raw.root >= raw.conditions.length
            || (raw.rearm !== "always" && raw.rearm !== "once" && raw.rearm !== "cooldown")
            || !Number.isSafeInteger(raw.cooldownTicks) || raw.cooldownTicks < 0 || raw.cooldownTicks > Number.MAX_SAFE_INTEGER)
            throw new TypeError("trigger runtime rule is invalid");
        byId.set(raw.id, raw as unknown as TriggerRuntimeRule);
    }
    const rules: TriggerRuntimeRule[] = [], triggerMap = new Map(programSnapshot.definitions.map((value, rank) => [value.id, rank] as const));
    let maximumNodes = 1, dependencyCount = 0;
    const dependencyCounts = new Uint32Array(count);
    for (let rank = 0; rank < count; rank += 1) {
        const definition = programSnapshot.definitions[rank]!, raw = byId.get(definition.id);
        if (raw === undefined)
            throw new Error("trigger runtime rule identity mismatch");
        const numericReads = new Set<number>(), dependencyReads = new Map<string, boolean>();
        maximumNodes = Math.max(maximumNodes, raw.conditions.length);
        for (let nodeIndex = 0; nodeIndex < raw.conditions.length; nodeIndex += 1) {
            const node = raw.conditions[nodeIndex]!, kind = node["kind"];
            if (kind === "numeric") {
                if (!exactRecord(node, ["comparison", "key", "kind", "value"]) || !Number.isSafeInteger(node["key"])
                    || (node["key"] as number) < 0 || (node["key"] as number) >= program.keyCount || !Number.isFinite(node["value"]))
                    throw new TypeError("numeric trigger condition is invalid");
                compareNumber(0, node["comparison"], node["value"] as number);
                numericReads.add(node["key"] as number);
            }
            else if (kind === "objective") {
                if (!exactRecord(node, ["kind", "objective", "state"]) || !Number.isSafeInteger(node["objective"])
                    || (node["objective"] as number) < 0 || (node["objective"] as number) >= objectiveIds.length)
                    throw new TypeError("objective condition is invalid");
                stateCode(node["state"]);
            }
            else if (kind === "trigger") {
                if (!exactRecord(node, ["delayed", "fired", "kind", "triggerId"]) || typeof node["triggerId"] !== "string"
                    || !triggerMap.has(node["triggerId"] as string) || typeof node["delayed"] !== "boolean" || typeof node["fired"] !== "boolean")
                    throw new TypeError("trigger outcome condition is invalid");
                dependencyReads.set(node["triggerId"] as string, node["delayed"] as boolean);
            }
            else if (kind === "all" || kind === "any") {
                if (!exactRecord(node, ["inputs", "kind"]) || !exactArray(node["inputs"], 65535)
                    || (node["inputs"] as readonly unknown[]).length < 1 || (node["inputs"] as readonly unknown[])
                    .some(input => !Number.isSafeInteger(input) || (input as number) < 0 || (input as number) >= nodeIndex))
                    throw new TypeError("composite trigger condition is invalid");
            }
            else if (kind === "not") {
                if (!exactRecord(node, ["input", "kind"]) || !Number.isSafeInteger(node["input"])
                    || (node["input"] as number) < 0 || (node["input"] as number) >= nodeIndex)
                    throw new TypeError("not condition is invalid");
            }
            else
                throw new TypeError("trigger condition kind is invalid");
        }
        const declaredReads = [...definition.readKeys];
        if (JSON.stringify([...numericReads].sort((a, b) => a - b)) !== JSON.stringify(declaredReads))
            throw new Error("trigger numeric read set mismatch");
        const declaredDependencies = new Map(definition.instantDependencies.map(value => [value.triggerId, value.delayed]));
        if (dependencyReads.size !== declaredDependencies.size || [...dependencyReads].some(([id, delayed]) => declaredDependencies.get(id) !== delayed))
            throw new Error("trigger dependency read set mismatch");
        for (const dependency of definition.instantDependencies) {
            const source = triggerMap.get(dependency.triggerId)!;
            dependencyCounts[source] = dependencyCounts[source]! + 1;
            dependencyCount += 1;
        }
        for (const effect of raw.effects) {
            const kind = effect["kind"];
            if (kind === "numeric") {
                if (!exactRecord(effect, ["key", "kind", "operation", "value"]) || !Number.isSafeInteger(effect["key"])
                    || (effect["key"] as number) < 0 || (effect["key"] as number) >= program.keyCount
                    || (effect["operation"] !== "set" && effect["operation"] !== "add") || !Number.isFinite(effect["value"]))
                    throw new TypeError("numeric trigger effect is invalid");
            }
            else if (kind === "objective") {
                if (!exactRecord(effect, ["kind", "objective", "state"]) || !Number.isSafeInteger(effect["objective"])
                    || (effect["objective"] as number) < 0 || (effect["objective"] as number) >= objectiveIds.length)
                    throw new TypeError("objective effect is invalid");
                stateCode(effect["state"]);
            }
            else if (kind === "event" || kind === "scene" || kind === "ending") {
                if (!exactRecord(effect, ["id", "kind", "value"]) || typeof effect["id"] !== "string" || !durable.test(effect["id"])
                    || !Number.isFinite(effect["value"]))
                    throw new TypeError("trigger intent effect is invalid");
            }
            else
                throw new TypeError("trigger effect kind is invalid");
        }
        rules.push(Object.freeze({ ...raw, conditions: Object.freeze([...raw.conditions]),
            effects: Object.freeze([...raw.effects]) }));
    }
    const dependencyOffsets = new Uint32Array(count + 1);
    for (let rank = 0; rank < count; rank += 1)
        dependencyOffsets[rank + 1] = dependencyOffsets[rank]! + dependencyCounts[rank]!;
    const cursor = dependencyOffsets.slice(0, count), dependencyReaders = new Uint32Array(dependencyCount), dependencyDelayed = new Uint8Array(dependencyCount);
    for (let dependent = 0; dependent < count; dependent += 1)
        for (const dependency of programSnapshot.definitions[dependent]!.instantDependencies) {
            const source = triggerMap.get(dependency.triggerId)!, at = cursor[source]!;
            dependencyReaders[at] = dependent;
            dependencyDelayed[at] = dependency.delayed ? 1 : 0;
            cursor[source] = at + 1;
        }
    const typed = [objectiveStates, objectiveStates.slice(), new Uint8Array(objectiveStates.length),
        new Uint8Array(count), new Uint8Array(count), new Uint8Array(count),
        new Uint8Array(count), new Float64Array(count), new Float64Array(count), new Uint8Array(maximumNodes), new Float64Array(program.keyCount),
        new Uint8Array(program.keyCount), new Uint8Array(program.keyCount), new Uint8Array(program.keyCount), new Uint16Array(program.keyCount),
        new Uint32Array(count), new Uint32Array(count), new Uint32Array(count), new Uint32Array(count), dependencyOffsets, dependencyReaders,
        dependencyDelayed, new Uint8Array(count), new Uint8Array(count), new Uint8Array(intentCapacity), new Float64Array(intentCapacity)] as const;
    typed[7].fill(-1);
    typed[8].fill(-1);
    const runtimeProgram = createTriggerProgram(programSnapshot.definitions, program.keyCount), byteLength = typed
        .reduce((total, value) => total + value.byteLength, 0) + runtimeProgram.byteLength, intentIds = Array<string | null>(intentCapacity).fill(null);
    const state: State = { rules: Object.freeze(rules), objectiveIds: Object.freeze(objectiveIds), objectiveStates: typed[0], initialObjectiveStates: typed[1],
        workObjectives: typed[2], priorOutcomes: typed[3], currentOutcomes: typed[4], firedEver: typed[5], workFiredEver: typed[6],
        lastFiredTicks: typed[7], workLastFiredTicks: typed[8], conditionScratch: typed[9], overlayValues: typed[10], overlayPresent: typed[11],
        overlayChanged: typed[12], waveChanged: typed[13], changedKeys: typed[14], candidates: typed[15], nextCandidates: typed[16],
        firedRanks: typed[17], candidateMarks: typed[18], dependencyOffsets: typed[19], dependencyReaders: typed[20], dependencyDelayed: typed[21],
        pendingDelayed: typed[22], workPendingDelayed: typed[23], intentKinds: typed[24], intentIds, intentValues: typed[25],
        program: runtimeProgram, trace, triggerRanks: triggerMap, pendingIntentCount: 0,
        maximumWaves, maximumEvaluations, maximumEffects, lastTick: -1, generation: 0, markGeneration: 0, traceFailures: 0,
        byteLength, executing: false, closed: false };
    const facade = Object.freeze(Object.defineProperties({}, {
        triggerCount: { enumerable: true, value: count }, objectiveCount: { enumerable: true, value: objectiveIds.length },
        pendingIntentCount: { enumerable: true, get: () => state.pendingIntentCount }, generation: { enumerable: true, get: () => state.generation },
        byteLength: { enumerable: true, get: () => state.byteLength }, closed: { enumerable: true, get: () => state.closed },
    })) as TriggerRuntime;
    states.set(facade, state);
    return facade;
}
function readOverlayNumber(state: State, store: TypedStoreCandidate, owner: number, key: number): number {
    if (state.overlayPresent![key] === 0) {
        state.overlayValues![key] = readGameDataNumericByKey(store, owner, key);
        state.overlayPresent![key] = 1;
    }
    return state.overlayValues![key]!;
}
function evaluateRule(state: State, rank: number, store: TypedStoreCandidate, owner: number): boolean {
    const rule = state.rules![rank]!, scratch = state.conditionScratch!;
    for (let index = 0; index < rule.conditions.length; index += 1) {
        const node = rule.conditions[index]!, kind = node["kind"];
        let result = false;
        if (kind === "numeric")
            result = compareNumber(readOverlayNumber(state, store, owner, node["key"] as number), node["comparison"], node["value"] as number);
        else if (kind === "objective")
            result = state.workObjectives![node["objective"] as number] === stateCode(node["state"]);
        else if (kind === "trigger") {
            const triggerRank = state.triggerRanks!.get(node["triggerId"] as string)!;
            result = (node["delayed"] ? state.priorOutcomes![triggerRank] : state.currentOutcomes![triggerRank]) === (node["fired"] ? 1 : 0);
        }
        else if (kind === "not")
            result = scratch[node["input"] as number] === 0;
        else {
            result = kind === "all";
            for (const input of node["inputs"] as readonly number[]) {
                if (kind === "all" && scratch[input] === 0) {
                    result = false;
                    break;
                }
                if (kind === "any" && scratch[input] !== 0) {
                    result = true;
                    break;
                }
            }
        }
        scratch[index] = result ? 1 : 0;
    }
    return scratch[rule.root] !== 0;
}
function addNextCandidate(state: State, rank: number, count: number): number {
    if (state.candidateMarks![rank] === state.markGeneration)
        return count;
    state.candidateMarks![rank] = state.markGeneration;
    state.nextCandidates![count] = rank;
    return count + 1;
}
function appendTrace(state: State, tick: number): void {
    if (state.trace === null)
        return;
    const records: CausalTraceRecord[] = [];
    const base = state.generation * state.rules!.length;
    if (base > 0x7fffffff - state.rules!.length) {
        state.traceFailures += 1;
        return;
    }
    let rootSequence = -1;
    for (let rank = 0; rank < state.rules!.length; rank += 1)
        if (state.currentOutcomes![rank] !== 0) {
            const sequence = base + rank;
            records.push(Object.freeze({ sequence, parentSequence: rootSequence, triggerRank: rank, flags: 0, payload: `tick ${tick}` }));
            if (rootSequence < 0)
                rootSequence = sequence;
        }
    if (records.length === 0)
        return;
    try {
        appendCausalTraceTree(state.trace, Object.freeze(records));
    }
    catch (_failure) {
        state.traceFailures += 1;
    }
}
/** AX-TRG-010 */
export function executeTriggerCascade(runtime:
TriggerRuntime, store: TypedStoreCandidate, owner: number, changedKeys: readonly number[] | "resync", tick: number): TriggerCascadeReceipt {
    const state = requireRuntime(runtime);
    if (state.executing || !Number.isSafeInteger(tick) || tick < 0 || tick > Number.MAX_SAFE_INTEGER || tick <= state.lastTick)
        throw new RangeError("trigger cascade input is invalid");
    state.executing = true;
    try {
        state.workObjectives!.set(state.objectiveStates!);
        state.workFiredEver!.set(state.firedEver!);
        state.workLastFiredTicks!.set(state.lastFiredTicks!);
        state.currentOutcomes!.fill(0);
        state.overlayPresent!.fill(0);
        state.overlayChanged!.fill(0);
        let candidateCount = collectTriggerCandidates(state
            .program!, changedKeys, state.candidates!), waves = 0, evaluations = 0, effects = 0, stagedIntentCount = state.pendingIntentCount;
        state.markGeneration = state.markGeneration === 0xffffffff ? 1 : state.markGeneration + 1;
        if (state.markGeneration === 1)
            state.candidateMarks!.fill(0);
        for (let index = 0; index < candidateCount; index += 1)
            state.candidateMarks![state.candidates![index]!] = state.markGeneration;
        for (let rank = 0; rank < state.pendingDelayed!.length; rank += 1)
            if (state.pendingDelayed![rank] !== 0
                && state.candidateMarks![rank] !== state.markGeneration) {
                state.candidateMarks![rank] = state.markGeneration;
                state.candidates![candidateCount++] = rank;
            }
        sortPrefix(state.candidates!, candidateCount);
        while (candidateCount > 0) {
            waves += 1;
            if (waves > state.maximumWaves)
                throw new RangeError("trigger wave ceiling exceeded");
            let changedCount = 0, firedCount = 0;
            for (let at = 0; at < candidateCount; at += 1) {
                const rank = state.candidates![at]!, rule = state.rules![rank]!;
                evaluations += 1;
                if (evaluations > state.maximumEvaluations)
                    throw new RangeError("trigger evaluation ceiling exceeded");
                if (rule.rearm === "once" && state.workFiredEver![rank] !== 0
                    || rule.rearm === "cooldown" && state.workLastFiredTicks![rank]! >= 0
                        && tick - state.workLastFiredTicks![rank]! < rule.cooldownTicks)
                    continue;
                if (!evaluateRule(state, rank, store, owner))
                    continue;
                state.currentOutcomes![rank] = 1;
                state.workFiredEver![rank] = 1;
                state.workLastFiredTicks![rank] = tick;
                state.firedRanks![firedCount++] = rank;
                for (const effect of rule.effects) {
                    effects += 1;
                    if (effects > state.maximumEffects)
                        throw new RangeError("trigger effect ceiling exceeded");
                    const kind = effect["kind"];
                    if (kind === "numeric") {
                        const key = effect["key"] as number, prior = readOverlayNumber(state,
                        store, owner, key), rawNext = effect["operation"] === "set" ? effect["value"] as number : prior + (effect["value"] as number);
                        if (!Number.isFinite(rawNext))
                            throw new RangeError("trigger numeric effect overflow");
                        const next = canonicalizeGameDataValueByKey(store, key, rawNext);
                        if (!Object.is(next, prior)) {
                            state.overlayValues![key] = next;
                            state.overlayChanged![key] = 1;
                            if (state.waveChanged![key] === 0) {
                                state.waveChanged![key] = 1;
                                state.changedKeys![changedCount++] = key;
                            }
                        }
                    }
                    else if (kind === "objective") {
                        const index = effect["objective"] as number, next = stateCode(effect["state"]), prior = state.workObjectives![index]!;
                        if ((prior === 2 || prior === 3) && next !== prior)
                            throw new Error("terminal objective transition is invalid");
                        state.workObjectives![index] = next;
                    }
                    else {
                        if (stagedIntentCount >= state.intentKinds!.length)
                            throw new RangeError("trigger intent capacity exceeded");
                        state.intentKinds![stagedIntentCount] = kind === "event" ? 1 : kind === "scene" ? 2 : 3;
                        state.intentIds![stagedIntentCount] = effect["id"] as string;
                        state.intentValues![stagedIntentCount] = effect["value"] as number;
                        stagedIntentCount += 1;
                    }
                }
            }
            state.markGeneration = state.markGeneration === 0xffffffff ? 1 : state.markGeneration + 1;
            if (state.markGeneration === 1)
                state.candidateMarks!.fill(0);
            let nextCount = collectTriggerCandidatesByKeyBuffer(state.program!, state.changedKeys!, changedCount, state.nextCandidates!);
            for (let index = 0; index < changedCount; index += 1)
                state.waveChanged![state.changedKeys![index]!] = 0;
            for (let index = 0; index < nextCount; index += 1)
                state.candidateMarks![state.nextCandidates![index]!] = state.markGeneration;
            for (let fired = 0; fired < firedCount; fired += 1) {
                const rank = state.firedRanks![fired]!;
                for (let at = state.dependencyOffsets![rank]!; at < state.dependencyOffsets![rank + 1]!; at += 1)
                    if (state.dependencyDelayed![at] === 0)
                        nextCount = addNextCandidate(state, state.dependencyReaders![at]!, nextCount);
            }
            sortPrefix(state.nextCandidates!, nextCount);
            const swap = state.candidates;
            state.candidates = state.nextCandidates;
            state.nextCandidates = swap;
            candidateCount = nextCount;
        }
        let storeGeneration = store.generation;
        state.workPendingDelayed!.fill(0);
        for (let source = 0; source < state.currentOutcomes!.length; source += 1)
            if (state.currentOutcomes![source] !== state.priorOutcomes![source])
                for (let at = state.dependencyOffsets![source]!; at < state.dependencyOffsets![source + 1]!; at += 1)
                    if (state.dependencyDelayed![at] !== 0)
                        state.workPendingDelayed![state.dependencyReaders![at]!] = 1;
        const transaction = beginGameDataTransaction(store, tick);
        try {
            for (let key = 0; key < state.overlayChanged!.length; key += 1)
                if (state.overlayChanged![key] !== 0)
                    setGameDataBaseValueByKey(transaction, owner, key, state.overlayValues![key]!);
            storeGeneration = commitGameDataTransaction(transaction).generation;
        }
        catch (error) {
            if (!transaction.closed)
                abortGameDataTransaction(transaction);
            throw error;
        }
        state.objectiveStates!.set(state.workObjectives!);
        state.firedEver!.set(state.workFiredEver!);
        state.lastFiredTicks!.set(state.workLastFiredTicks!);
        state.priorOutcomes!.set(state.currentOutcomes!);
        state.pendingDelayed!.set(state.workPendingDelayed!);
        state.pendingIntentCount = stagedIntentCount;
        state.lastTick = tick;
        state.generation += 1;
        appendTrace(state, tick);
        return Object.freeze({ tick, waves, evaluations, effects, storeGeneration, objectiveGeneration: state.generation,
            intentCount: stagedIntentCount });
    }
    finally {
        state.executing = false;
    }
}
function copyIntents(state: State): readonly TriggerIntent[] {
    const intents: TriggerIntent[] = [];
    for (let index = 0; index < state.pendingIntentCount; index += 1)
        intents.push(Object.freeze({
            kind: state.intentKinds![index] === 1 ? "event" : state.intentKinds![index] === 2 ? "scene" : "ending",
            id: state.intentIds![index]!, value: state.intentValues![index]!,
        }));
    return Object.freeze(intents);
}
/** AX-TRG-011 */
export function readTriggerRuntimeSnapshot(runtime: TriggerRuntime): TriggerRuntimeSnapshot {
    const state = requireRuntime(runtime), objectives = state.objectiveIds!.map((id, index) => Object.freeze({ id,
        state: objectiveNames[state.objectiveStates![index]!]! }));
    return Object.freeze({ objectives: Object.freeze(objectives), priorOutcomes: Object.freeze(Array.from(state.priorOutcomes!, value => value !== 0)),
        firedEver: Object.freeze(Array.from(state.firedEver!, value => value !== 0)), pendingIntents: copyIntents(state),
        generation: state.generation, traceFailures: state.traceFailures, byteLength: state.byteLength });
}
/** AX-TRG-019 */
export function readTriggerObjectiveState(runtime: TriggerRuntime, objectiveId: string): ObjectiveState {
    const state = requireRuntime(runtime), index = state.objectiveIds!.indexOf(objectiveId);
    if (index < 0)
        throw new RangeError("Trigger objective is unavailable");
    return objectiveNames[state.objectiveStates![index]!]!;
}
/** AX-TRG-020 */
export function setTriggerObjectiveState(runtime: TriggerRuntime, objectiveId: string, value: ObjectiveState): void {
    const state = requireRuntime(runtime), index = state.objectiveIds!.indexOf(objectiveId), code = objectiveNames.indexOf(value);
    if (state.executing || index < 0 || code < 0)
        throw new RangeError("Trigger objective mutation is invalid");
    state.objectiveStates![index] = code;
    state.workObjectives![index] = code;
    state.generation += 1;
}
/** AX-TRG-012 */
export function drainTriggerIntents(runtime: TriggerRuntime): Readonly<{
    readonly generation: number;
    readonly intents: readonly TriggerIntent[];
}> {
    const state = requireRuntime(runtime);
    if (state.executing)
        throw new Error("trigger runtime is executing");
    const intents = copyIntents(state), generation = state.generation;
    for (let index = 0; index < state.pendingIntentCount; index += 1)
        state.intentIds![index] = null;
    state.pendingIntentCount = 0;
    state.generation += 1;
    return Object.freeze({ generation, intents });
}
/** AX-TRG-013 */
export function resetTriggerRuntime(runtime: TriggerRuntime, target: "objectives" | "triggers" | "all"): void {
    const state = requireRuntime(runtime);
    if (state.executing || (target !== "objectives" && target !== "triggers" && target !== "all"))
        throw new TypeError("trigger reset is invalid");
    if (target !== "triggers")
        state.objectiveStates!.set(state.initialObjectiveStates!);
    if (target !== "objectives") {
        state.priorOutcomes!.fill(0);
        state.currentOutcomes!.fill(0);
        state.firedEver!.fill(0);
        state.lastFiredTicks!.fill(-1);
        state.pendingDelayed!.fill(0);
        state.workPendingDelayed!.fill(0);
    }
    for (let index = 0; index < state.pendingIntentCount; index += 1)
        state.intentIds![index] = null;
    state.pendingIntentCount = 0;
    state.lastTick = -1;
    state.generation += 1;
}
/** AX-TRG-016 */
export function forkTriggerRuntime(runtime: TriggerRuntime): TriggerRuntime {
    const state = requireRuntime(runtime);
    if (state.executing)
        throw new Error("trigger runtime is executing");
    const objectives = Object.freeze(state.objectiveIds!.map((id, index) => Object.freeze({ id,
        initialState:
        objectiveNames[state.initialObjectiveStates![index]!]! }))), candidate = createTriggerRuntime(state.program!, state.rules!, objectives,
        state.maximumWaves, state.maximumEvaluations, state.maximumEffects, state.intentKinds!.length, null), target = requireRuntime(candidate);
    target.objectiveStates!.set(state.objectiveStates!);
    target.workObjectives!.set(state.objectiveStates!);
    target.priorOutcomes!.set(state.priorOutcomes!);
    target.currentOutcomes!.set(state.currentOutcomes!);
    target.firedEver!.set(state.firedEver!);
    target.workFiredEver!.set(state.firedEver!);
    target.lastFiredTicks!.set(state.lastFiredTicks!);
    target.workLastFiredTicks!.set(state.lastFiredTicks!);
    target.pendingDelayed!.set(state.pendingDelayed!);
    target.workPendingDelayed!.set(state.pendingDelayed!);
    target.pendingIntentCount = state.pendingIntentCount;
    for (let index = 0; index < state.pendingIntentCount; index += 1) {
        target.intentKinds![index] = state.intentKinds![index]!;
        target.intentIds![index] = state.intentIds![index] ?? null;
        target.intentValues![index] = state.intentValues![index]!;
    }
    target.lastTick = state.lastTick;
    target.generation = state.generation;
    target.traceFailures = state.traceFailures;
    return candidate;
}
/** AX-TRG-017 */
export function encodeTriggerRuntimeState(runtime: TriggerRuntime): Uint8Array {
    const state = requireRuntime(runtime);
    if (state.executing)
        throw new Error("trigger runtime is executing");
    const objectives = state.objectiveIds!.map((id, index) => [id, objectiveNames[state
            .objectiveStates![index]!]!]), triggers = state.rules!.map((rule, rank) => [rule.id, state.firedEver![rank] !== 0, state.lastFiredTicks![rank]!,
        state.priorOutcomes![rank] !== 0, state.pendingDelayed![rank]
            !== 0]), intents = copyIntents(state).map(intent => [intent.kind, intent.id, intent.value]), bytes = new TextEncoder().encode(JSON.stringify({
        format: "AXTRG1", generation: state.generation, intents, lastTick: state.lastTick, objectives, triggers,
    }));
    if (bytes.length > 4194304)
        throw new RangeError("trigger runtime state exceeds 4 MiB");
    return bytes;
}
/** AX-TRG-018 */
export function restoreTriggerRuntimeState(runtime: TriggerRuntime, bytes: Uint8Array): TriggerRuntimeRestoreReport {
    const state = requireRuntime(runtime);
    if (state.executing || !(bytes instanceof Uint8Array) || bytes.length < 1 || bytes.length > 4194304 || state.generation !== 0
        || state.lastTick !== -1 || state.pendingIntentCount !== 0 || state.firedEver!.some(value => value !== 0)
        || state.priorOutcomes!.some(value => value !== 0) || state.pendingDelayed!.some(value => value !== 0))
        throw new TypeError("trigger runtime restore requires pristine authority");
    const text = new TextDecoder("utf-8", { fatal: true }).decode(bytes), parsed: unknown = JSON.parse(text);
    if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed) || JSON.stringify(parsed) !== text
        || JSON.stringify(Object.keys(parsed).sort()) !== '["format","generation","intents","lastTick","objectives","triggers"]')
        throw new TypeError("trigger runtime state is noncanonical");
    const document = parsed as Record<string, unknown>;
    if (document["format"] !== "AXTRG1" || !Number.isSafeInteger(document["generation"]) || (document["generation"] as number) < 0
        || (document["generation"] as number) >= Number.MAX_SAFE_INTEGER
        || !Number.isSafeInteger(document["lastTick"]) || (document["lastTick"] as number) < -1
        || !Array.isArray(document["objectives"]) || !Array.isArray(document["triggers"]) || !Array.isArray(document["intents"]))
        throw new TypeError("trigger runtime state fields are invalid");
    const objectives = document["objectives"] as unknown[], triggers = document["triggers"] as unknown[], intents = document["intents"] as unknown[];
    if (objectives.length !== state.objectiveIds!.length || triggers.length !== state.rules!.length || intents.length > state.intentKinds!.length)
        throw new RangeError("trigger runtime state shape is incompatible");
    const objectiveCandidate = new Uint8Array(objectives.length), firedCandidate = new Uint8Array(triggers.length), lastCandidate
    = new Float64Array(triggers.length), priorCandidate = new Uint8Array(triggers.length), delayedCandidate = new Uint8Array(triggers.length),
    intentKindCandidate = new Uint8Array(intents.length), intentIdCandidate: string[] = [], intentValueCandidate = new Float64Array(intents.length);
    for (let index = 0; index < objectives.length; index += 1) {
        const row = objectives[index];
        if (!Array.isArray(row) || row.length !== 2 || row[0] !== state.objectiveIds![index])
            throw new TypeError("objective restore identity is invalid");
        objectiveCandidate[index] = stateCode(row[1]);
    }
    for (let rank = 0; rank < triggers.length; rank += 1) {
        const row = triggers[rank];
        if (!Array.isArray(row) || row.length !== 5 || row[0] !== state.rules![rank]!.id || typeof row[1] !== "boolean"
            || !Number.isSafeInteger(row[2]) || (row[2] as number) < -1 || typeof row[3] !== "boolean" || typeof row[4] !== "boolean")
            throw new TypeError("trigger restore record is invalid");
        const fired = row[1] as boolean, lastFiredTick = row[2] as number, lastTick = document["lastTick"] as number;
        if (fired !== (lastFiredTick >= 0) || (lastTick < 0 ? lastFiredTick !== -1 : lastFiredTick > lastTick))
            throw new RangeError("trigger restore history is inconsistent");
        firedCandidate[rank] = fired ? 1 : 0;
        lastCandidate[rank] = lastFiredTick;
        priorCandidate[rank] = row[3] ? 1 : 0;
        delayedCandidate[rank] = row[4] ? 1 : 0;
    }
    for (let index = 0; index < intents.length; index += 1) {
        const row = intents[index];
        if (!Array.isArray(row) || row.length !== 3 || (row[0] !== "event" && row[0] !== "scene" && row[0] !== "ending")
            || typeof row[1] !== "string" || !durable.test(row[1]) || !Number.isFinite(row[2]))
            throw new TypeError("intent restore record is invalid");
        intentKindCandidate[index] = row[0] === "event" ? 1 : row[0] === "scene" ? 2 : 3;
        intentIdCandidate.push(row[1]);
        intentValueCandidate[index] = row[2] as number;
    }
    state.objectiveStates!.set(objectiveCandidate);
    state.workObjectives!.set(objectiveCandidate);
    state.firedEver!.set(firedCandidate);
    state.workFiredEver!.set(firedCandidate);
    state.lastFiredTicks!.set(lastCandidate);
    state.workLastFiredTicks!.set(lastCandidate);
    state.priorOutcomes!.set(priorCandidate);
    state.pendingDelayed!.set(delayedCandidate);
    state.workPendingDelayed!.set(delayedCandidate);
    state.pendingIntentCount = intents.length;
    for (let index = 0; index < intents.length; index += 1) {
        state.intentKinds![index] = intentKindCandidate[index]!;
        state.intentIds![index] = intentIdCandidate[index]!;
        state.intentValues![index] = intentValueCandidate[index]!;
    }
    state.lastTick = document["lastTick"] as number;
    state.generation = document["generation"] as number;
    return Object.freeze({ objectives: objectives.length, triggers: triggers.length, intents: intents.length,
        lastTick: state.lastTick, generation: state.generation });
}
/** AX-TRG-014 */
export function destroyTriggerRuntime(runtime: TriggerRuntime): void {
    const state = states.get(runtime);
    if (state === undefined || !Object.isFrozen(runtime))
        throw new TypeError("trigger runtime is foreign");
    if (!state.closed) {
        state.rules = null;
        state.objectiveIds = null;
        state.objectiveStates = null;
        state.initialObjectiveStates = null;
        state.workObjectives = null;
        state.priorOutcomes = null;
        state.currentOutcomes = null;
        state.firedEver = null;
        state.workFiredEver = null;
        state.lastFiredTicks = null;
        state.workLastFiredTicks = null;
        state.conditionScratch = null;
        state.overlayValues = null;
        state.overlayPresent = null;
        state.overlayChanged = null;
        state.waveChanged = null;
        state.changedKeys = null;
        state.candidates = null;
        state.nextCandidates = null;
        state.firedRanks = null;
        state.candidateMarks = null;
        state.dependencyOffsets = null;
        state.dependencyReaders = null;
        state.dependencyDelayed = null;
        state.pendingDelayed = null;
        state.workPendingDelayed = null;
        state.intentKinds = null;
        state.intentIds = null;
        state.intentValues = null;
        destroyTriggerProgram(state.program!);
        state.program = null;
        state.trace = null;
        state.triggerRanks = null;
        state.pendingIntentCount = 0;
        state.byteLength = 0;
        state.closed = true;
    }
}
