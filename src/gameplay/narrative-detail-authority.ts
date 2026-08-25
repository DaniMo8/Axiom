import { compileEventConditions, evaluateEventConditions, type EventConditionDefinition } from "./event-condition-gate.ts";
export interface NarrativeDetailRecord {
    readonly nodeId: string;
    readonly localizationKey: string | null;
    readonly choiceConditions: readonly EventConditionDefinition[];
    readonly techX: number;
    readonly techY: number;
    readonly prerequisiteIds: readonly string[];
}
const id = /^[0-9a-f]{32}$/u, key = /^[a-z][a-z0-9]*(?:\.[a-z][a-z0-9]*)*$/u;
/** AX-NAR-004 */
export function compileNarrativeDetails(source: readonly NarrativeDetailRecord[], nodeIds: readonly string[]): readonly NarrativeDetailRecord[] {
    if (!Object.isFrozen(source) || !Object.isFrozen(nodeIds) || source.length !== nodeIds.length || source.length > 16384)
        throw new RangeError("Narrative details are invalid");
    const available = new Set(nodeIds);
    if (available.size !== nodeIds.length || nodeIds.some(value => !id.test(value)))
        throw new RangeError("Narrative detail node identities are invalid");
    let prior = "";
    return Object.freeze(source.map(record => {
        if (!Object.isFrozen(record) || !available.has(record.nodeId)
            || record.nodeId <= prior || record.localizationKey !== null && !key.test(record.localizationKey)
            || !Number.isFinite(record.techX) || !Number.isFinite(record.techY) || Math.abs(record.techX) > 100000
            || Math.abs(record.techY) > 100000 || !Object.isFrozen(record.prerequisiteIds) || record.prerequisiteIds.length > 256)
            throw new RangeError("Narrative detail record is invalid");
        prior = record.nodeId;
        let prerequisitePrior = "";
        for (const prerequisite of record.prerequisiteIds) {
            if (!available.has(prerequisite) || prerequisite >= record.nodeId
                || prerequisite <= prerequisitePrior)
                throw new RangeError("Technology prerequisites are noncanonical");
            prerequisitePrior = prerequisite;
        }
        return Object.freeze({ ...record, choiceConditions: compileEventConditions(record.choiceConditions),
            prerequisiteIds: Object.freeze([...record.prerequisiteIds]) });
    }));
}
/** AX-NAR-005 */
export function projectNarrativeTechTree(records: readonly NarrativeDetailRecord[]): readonly Readonly<{
    nodeId: string;
    x: number;
    y: number;
    prerequisiteIds: readonly string[];
}>[] {
    if (!Object.isFrozen(records))
        throw new TypeError("Narrative detail projection is invalid");
    return Object.freeze(records.filter(record => record.prerequisiteIds.length > 0 || record.techX !== 0 || record.techY !== 0)
        .map(record => Object.freeze({ nodeId: record.nodeId, x: record.techX, y: record.techY,
        prerequisiteIds: Object.freeze([...record.prerequisiteIds]) })));
}
/** AX-NAR-006 */
export function evaluateNarrativeChoice(record: NarrativeDetailRecord,
data: Readonly<Record<string, boolean | number | string>>, inputs: ReadonlySet<string>, contacts: ReadonlySet<string>): Readonly<{
    available: boolean;
    failedCondition: number;
}> {
    if (!Object.isFrozen(record))
        throw new TypeError("Narrative choice record is invalid");
    const receipt = evaluateEventConditions(record.choiceConditions, data, inputs, contacts);
    return Object.freeze({ available: receipt.passed, failedCondition: receipt.failedIndex });
}
