import type { AuthoredRuntimeEventDefinition } from "./authored-event-runtime.ts";
import { composeAuthoredRuntimeEvent } from "./event-runtime-definition.ts";
import type { EventConditionDefinition } from "./event-condition-gate.ts";
import type { EffectLaneCommand } from "./effect-transaction-coordinator.ts";
export type EventSubgraphScalar = boolean | number | string;
export type EventSubgraphRecord = Readonly<Record<string, EventSubgraphScalar>>;
export type EventSubgraphValue = EventSubgraphScalar | EventSubgraphRecord;
export type EventSubgraphParameter = string | Readonly<{
    readonly name: string;
    readonly type: "boolean" | "enum" | "number" | "record" | "string";
    readonly options?: readonly string[];
    readonly fields?: Readonly<Record<string, "boolean" | "number" | "string">>;
}>;
export interface EventSubgraphNode {
    readonly localId: string;
    readonly kind: string;
    readonly dueTickOffset: number;
    readonly conditions: readonly EventConditionDefinition[];
    readonly effects: readonly EffectLaneCommand[];
}
export interface EventSubgraphDefinition {
    readonly id: string;
    readonly parameters: readonly EventSubgraphParameter[];
    readonly nodes: readonly EventSubgraphNode[];
}
export interface EventSubgraphInstance {
    readonly namespaceId: string;
    readonly startTick: number;
    readonly parameters: Readonly<Record<string, EventSubgraphValue>>;
}
const stableId = /^[0-9a-f]{32}$/u;
const name = /^[a-z][a-z0-9]*(?:\.[a-z][a-z0-9]*)*$/u;
const parameter = /^\$([a-z][a-z0-9]*(?:\.[a-z][a-z0-9]*)*)$/u;
function derivedEventId(namespaceId: string, localId: string): string {
    const source = `${namespaceId}:${localId}`;
    return [2166136261, 2246822519, 3266489917, 668265263]
        .map(seed => {
        let hash = seed >>> 0;
        for (let index = 0; index < source.length; index += 1) {
            hash ^= source.charCodeAt(index);
            hash = Math.imul(hash, 16777619) >>> 0;
        }
        return hash.toString(16).padStart(8, "0");
    }).join("");
}
function parameterName(schema: EventSubgraphParameter): string {
    return typeof schema === "string" ? schema : schema.name;
}
function validParameter(schema: EventSubgraphParameter, value: EventSubgraphValue): boolean {
    if (typeof schema === "string")
        return typeof value !== "number" || Number.isFinite(value);
    if (!Object.isFrozen(schema) || !name.test(schema.name))
        return false;
    if (schema.type === "enum")
        return typeof value === "string" && Object.isFrozen(schema.options)
            && schema.options!.length > 0 && schema.options!.length <= 256
            && schema.options!.every((option, index) => name.test(option)
                && (index === 0 || schema.options![index - 1]! < option)) && schema.options!.includes(value);
    if (schema.type === "record") {
        if (typeof value !== "object" || value === null || !Object.isFrozen(value)
            || !Object.isFrozen(schema.fields))
            return false;
        const fields = Object.keys(schema.fields!).sort(), keys = Object.keys(value).sort();
        return fields.length <= 64 && fields.length === keys.length
            && fields.every((field, index) => name.test(field) && field === keys[index]
                && typeof Reflect.get(value, field) === schema.fields![field]
                && (schema.fields![field] !== "number" || Number.isFinite(Reflect.get(value, field))));
    }
    return typeof value === schema.type && (schema.type !== "number" || Number.isFinite(value));
}
function substitute(value: unknown, parameters: Readonly<Record<string, EventSubgraphValue>>): unknown {
    if (typeof value === "string") {
        const match = parameter.exec(value);
        return match === null ? value : parameters[match[1]!]!;
    }
    if (Array.isArray(value))
        return Object.freeze(value.map(item => substitute(item, parameters)));
    if (typeof value === "object" && value !== null) {
        const output: Record<string, unknown> = {};
        for (const key of Object.keys(value).sort())
            output[key] = substitute(Reflect.get(value, key), parameters);
        return Object.freeze(output);
    }
    return value;
}
/** AX-EVT-034 */
export function instantiateEventSubgraph(definition: EventSubgraphDefinition, instance: EventSubgraphInstance): readonly AuthoredRuntimeEventDefinition[] {
    if (!Object.isFrozen(definition) || !stableId.test(definition.id)
        || !Object.isFrozen(definition.parameters) || definition.parameters.length > 256
        || !Object.isFrozen(definition.nodes) || definition.nodes.length < 1 || definition.nodes.length > 4096
        || !Object.isFrozen(instance) || !stableId.test(instance.namespaceId)
        || !Number.isSafeInteger(instance.startTick) || instance.startTick < 0
        || !Object.isFrozen(instance.parameters))
        throw new RangeError("Event subgraph input is invalid");
    const definitions = definition.parameters.map(parameterName), keys = Object.keys(instance.parameters).sort();
    if (definitions.some((key, index) => !name.test(key) || index > 0 && definitions[index - 1]! >= key)
        || keys.length !== definitions.length || keys.some((key, index) => key !== definitions[index]))
        throw new RangeError("Event subgraph parameters are invalid");
    definition.parameters.forEach(schema => {
        if (!validParameter(schema, instance.parameters[parameterName(schema)]!))
            throw new RangeError("Event subgraph parameter is invalid");
    });
    const localIds = new Set<string>();
    const eventIds = new Set<string>();
    const events = definition.nodes.map(node => {
        if (!Object.isFrozen(node) || !name.test(node.localId) || localIds.has(node.localId)
            || !Number.isSafeInteger(node.dueTickOffset) || node.dueTickOffset < 0)
            throw new RangeError("Event subgraph node is invalid");
        localIds.add(node.localId);
        const eventId = derivedEventId(instance.namespaceId, node.localId);
        if (eventIds.has(eventId))
            throw new RangeError("Event subgraph identity collision");
        eventIds.add(eventId);
        const conditions = substitute(node.conditions, instance.parameters) as readonly EventConditionDefinition[];
        const effects = substitute(node.effects, instance.parameters) as readonly EffectLaneCommand[];
        return composeAuthoredRuntimeEvent(eventId, node.kind, instance.startTick + node.dueTickOffset, conditions, effects);
    });
    return Object.freeze(events);
}
