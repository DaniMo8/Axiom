import type { AuthoredEventNode } from "./authored-event-program.ts";
import type { AuthoredRuntimeEventDefinition } from "./authored-event-runtime.ts";
import { compileEventConditions, type EventConditionDefinition } from "./event-condition-gate.ts";
import type { EffectLaneCommand } from "./effect-transaction-coordinator.ts";
import { composeAuthoredRuntimeEvent } from "./event-runtime-definition.ts";
export interface EventNodeRuntimeRecord {
    readonly nodeId: string;
    readonly dueTick: number;
    readonly conditions: readonly EventConditionDefinition[];
    readonly effects: readonly EffectLaneCommand[];
}
const id = /^[0-9a-f]{32}$/u, typeId = /^[a-z][a-z0-9]*(?:\.[a-z0-9]+)*$/u;
/** AX-EVT-047 */
export function compileEventNodeRuntimeAuthority(source: readonly EventNodeRuntimeRecord[]): readonly EventNodeRuntimeRecord[] {
    if (!Array.isArray(source) || !Object.isFrozen(source) || source.length > 4096)
        throw new RangeError("Event runtime authority is invalid");
    let prior = "";
    return Object.freeze(source.map(record => {
        if (!Object.isFrozen(record) || !id.test(record.nodeId) || record.nodeId <= prior
            || !Number.isSafeInteger(record.dueTick) || record.dueTick < 0 || !Object.isFrozen(record.effects)
            || record.effects.length > 4096 || record.effects.some((effect: EffectLaneCommand) => !Object.isFrozen(effect)
            || !typeId.test(effect.typeId)))
            throw new RangeError("Event runtime record is invalid");
        prior = record.nodeId;
        return Object.freeze({ nodeId: record.nodeId, dueTick: record.dueTick,
            conditions: compileEventConditions(record.conditions), effects: Object.freeze([...record.effects]) });
    }));
}
/** AX-EVT-048 */
export function lowerEventNodeRuntimeAuthority(nodes:
readonly AuthoredEventNode[], records: readonly EventNodeRuntimeRecord[]): readonly AuthoredRuntimeEventDefinition[] {
    if (!Object.isFrozen(nodes) || !Object.isFrozen(records))
        throw new TypeError("Event runtime lowering input is invalid");
    const byId = new Map(records.map(record => [record.nodeId, record]));
    if (byId.size !== nodes.length || nodes.some(node => !byId.has(node.id)))
        throw new RangeError("Event runtime authority must exactly cover authored nodes");
    return Object.freeze(nodes.map(node => {
        const record = byId.get(node.id)!;
        return composeAuthoredRuntimeEvent(node.id, node.typeId, record.dueTick, record.conditions, record.effects);
    }));
}
