import type { DataAuthoringSnapshot } from "../app/data-authoring-ui.ts";
import { compileAuthoredEventProgram, destroyAuthoredEventProgram, type AuthoredEventNode } from "../gameplay/authored-event-program.ts";
import { createGameDataSchema, destroyGameDataSchema } from "../game-data/game-data-schema.ts";
import { allocateGameDataOwner, beginGameDataTransaction, commitGameDataTransaction,
createGameDataStore, destroyGameDataStore, setGameDataBaseValue, writeGameDataBlackboard } from "../game-data/game-data-store.ts";
import { canonicalizeProjectValue, decodeCanonicalProjectValue } from "./project-canonical.ts";
import { compileNarrativeGraph, destroyNarrativeGraph, type NarrativeNode } from "../gameplay/narrative-graph.ts";
import { compileEventNodeRuntimeAuthority, type EventNodeRuntimeRecord } from "../gameplay/event-node-runtime-authority.ts";
const limits = { maximumDepth: 32, maximumNodes: 262144, maximumStringCodeUnits: 1048576, maximumOutputBytes: 8388608 } as const;
const durable = /^[0-9a-f]{32}$/u;
function encode(value: unknown): Uint8Array { return new TextEncoder().encode(canonicalizeProjectValue(value, limits)); }
function freezeDecoded(value: unknown): unknown {
    if (Array.isArray(value)) {
        for (let index = 0; index < value.length; index += 1)
            value[index] = freezeDecoded(value[index]);
        return Object.freeze(value);
    }
    if (typeof value === "object" && value !== null) {
        const record = value as Record<string, unknown>;
        for (const key of Object.keys(record))
            record[key] = freezeDecoded(record[key]);
        return Object.freeze(record);
    }
    return value;
}
function validateData(value: unknown): DataAuthoringSnapshot {
    if (typeof value !== "object" || value === null || Array.isArray(value) || !Object.isFrozen(value))
        throw new TypeError("Authored Data section is invalid");
    const record = value as Record<string, unknown>;
    if (JSON.stringify(Object.keys(record).sort()) !== '["definitions","owners","values"]'
        || !Array.isArray(record["definitions"]) || !Object.isFrozen(record["definitions"])
        || !Array.isArray(record["owners"]) || !Object.isFrozen(record["owners"])
        || record["definitions"].length < 1 || record["definitions"].length > 65535
        || record["owners"].length < 1 || record["owners"].length > 100000)
        throw new RangeError("Authored Data section capacity is invalid");
    const definitions = record["definitions"] as DataAuthoringSnapshot["definitions"], owners = record["owners"] as DataAuthoringSnapshot["owners"];
    const numeric = [], blackboard = [], ids = new Set<string>();
    for (const definition of definitions) {
        if (!Object.isFrozen(definition) || JSON.stringify(Object.keys(definition).sort())
            !== '["defaultValue","id","kind","label","maximum","minimum","scope"]' || !durable.test(definition.id)
            || ids.has(definition.id) || typeof definition.label !== "string" || definition.label.length < 1 || definition.label.length > 64
            || definition.label !== definition.label.normalize("NFC"))
            throw new TypeError("Authored Data definition is invalid");
        ids.add(definition.id);
        if (definition.kind === "number")
            numeric.push(Object.freeze({ id: definition.id, kind: "f64" as const, scope: definition.scope,
                minimum: definition.minimum, maximum: definition.maximum, defaultValue: definition.defaultValue as number,
                rounding: "truncate" as const }));
        else if (definition.kind === "boolean")
            blackboard.push(Object.freeze({ id: definition.id, kind: "boolean" as const,
                defaultValue: definition.defaultValue as boolean, scope: definition.scope }));
        else
            throw new TypeError("Authored Data kind is invalid");
    }
    const schema = createGameDataSchema(Object.freeze(numeric), Object.freeze([]), Object.freeze(blackboard));
    let store = null as ReturnType<typeof createGameDataStore> | null;
    try {
        store = createGameDataStore(schema, owners.length, 0, 0, Math.max(1, definitions.length), 0);
        const values = record["values"];
        if (typeof values !== "object" || values === null || Array.isArray(values) || !Object.isFrozen(values))
            throw new TypeError("Authored Data values are invalid");
        const valueRecord = values as Record<string, Readonly<Record<string, boolean | number>>>;
        for (const owner of owners) {
            if (!Object.isFrozen(owner) || JSON.stringify(Object.keys(owner).sort()) !== '["id","label"]' || !durable.test(owner.id)
                || typeof owner.label !== "string" || owner.label.length < 1 || owner.label.length > 64)
                throw new TypeError("Authored Data owner is invalid");
            const ownerValues = valueRecord[owner.id];
            if (ownerValues === undefined || !Object.isFrozen(ownerValues) || Object.keys(ownerValues).length !== definitions.length)
                throw new TypeError("Authored Data owner values are invalid");
            const handle = allocateGameDataOwner(store, owner.id), transaction = beginGameDataTransaction(store, store.generation);
            for (const definition of definitions) {
                const item = ownerValues[definition.id];
                if (item === undefined)
                    throw new TypeError("Authored Data value is missing");
                if (definition.kind === "number")
                    setGameDataBaseValue(transaction, handle, definition.id, item as number);
                else
                    writeGameDataBlackboard(transaction, handle, definition.id, item);
            }
            commitGameDataTransaction(transaction);
        }
        if (Object.keys(valueRecord).length !== owners.length)
            throw new TypeError("Authored Data values contain unknown owners");
        return value as DataAuthoringSnapshot;
    }
    finally {
        if (store !== null)
            destroyGameDataStore(store);
        destroyGameDataSchema(schema);
    }
}
function validateEvents(value: unknown): readonly AuthoredEventNode[] {
    if (!Array.isArray(value) || !Object.isFrozen(value))
        throw new TypeError("Authored Event section is invalid");
    const program = compileAuthoredEventProgram(value as readonly AuthoredEventNode[]);
    destroyAuthoredEventProgram(program);
    return value as readonly AuthoredEventNode[];
}
/** AX-PRJ-054 */
export function encodeAuthoredDataSection(snapshot: DataAuthoringSnapshot): Uint8Array {
    return encode(Object.freeze({ format: "AXAUTHDATA1", snapshot: validateData(snapshot) }));
}
/** AX-PRJ-055 */
export function decodeAuthoredDataSection(bytes: Uint8Array): DataAuthoringSnapshot {
    const value = freezeDecoded(decodeCanonicalProjectValue(bytes, limits)) as Record<string, unknown>;
    if (typeof value !== "object" || value === null || value["format"] !== "AXAUTHDATA1")
        throw new TypeError("Authored Data envelope is invalid");
    return validateData(value["snapshot"]);
}
/** AX-PRJ-056 */
export function encodeAuthoredEventSection(nodes: readonly AuthoredEventNode[]): Uint8Array {
    return encode(Object.freeze({ format: "AXAUTHEVENT1", nodes: validateEvents(nodes) }));
}
/** AX-PRJ-057 */
export function decodeAuthoredEventSection(bytes: Uint8Array): readonly AuthoredEventNode[] {
    const value = freezeDecoded(decodeCanonicalProjectValue(bytes, limits)) as Record<string, unknown>;
    if (typeof value !== "object" || value === null || value["format"] !== "AXAUTHEVENT1")
        throw new TypeError("Authored Event envelope is invalid");
    return validateEvents(value["nodes"]);
}
/** AX-PRJ-097 */
export function encodeEventNodeRuntimeSection(records: readonly EventNodeRuntimeRecord[]): Uint8Array {
    return encode(Object.freeze({ format: "AXEVENTRUNTIME1",
        records: compileEventNodeRuntimeAuthority(records) }));
}
/** AX-PRJ-098 */
export function decodeEventNodeRuntimeSection(bytes: Uint8Array): readonly EventNodeRuntimeRecord[] {
    const value = freezeDecoded(decodeCanonicalProjectValue(bytes, limits)) as Record<string, unknown>;
    if (typeof value !== "object" || value === null || value["format"] !== "AXEVENTRUNTIME1")
        throw new TypeError("Event runtime authority envelope is invalid");
    return compileEventNodeRuntimeAuthority(value["records"] as readonly EventNodeRuntimeRecord[]);
}
export interface AuthoredNarrativeSection {
    readonly nodes: readonly NarrativeNode[];
    readonly eventNodeIds: readonly string[];
    readonly dataDefinitionIds: readonly string[];
    readonly dataOwnerIds: readonly string[];
}
function validateNarrative(value: AuthoredNarrativeSection): AuthoredNarrativeSection {
    if (typeof value !== "object" || value === null || !Object.isFrozen(value) || !Array.isArray(value.nodes)
        || !Array.isArray(value.eventNodeIds) || !Array.isArray(value.dataDefinitionIds) || !Array.isArray(value.dataOwnerIds))
        throw new TypeError("Authored Narrative section is invalid");
    const graph = compileNarrativeGraph(value.nodes, value.eventNodeIds, value.dataDefinitionIds, value.dataOwnerIds);
    destroyNarrativeGraph(graph);
    return value;
}
/** AX-PRJ-060 */
export function encodeAuthoredNarrativeSection(value: AuthoredNarrativeSection): Uint8Array {
    return encode(Object.freeze({ format: "AXAUTHNARRATIVE1", value: validateNarrative(value) }));
}
/** AX-PRJ-061 */
export function decodeAuthoredNarrativeSection(bytes: Uint8Array): AuthoredNarrativeSection {
    const value = freezeDecoded(decodeCanonicalProjectValue(bytes, limits)) as Record<string, unknown>;
    if (typeof value !== "object" || value === null || value["format"] !== "AXAUTHNARRATIVE1")
        throw new TypeError("Authored Narrative envelope is invalid");
    return validateNarrative(value["value"] as AuthoredNarrativeSection);
}
