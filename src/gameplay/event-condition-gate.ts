export type EventConditionDefinition = Readonly<{
    readonly kind: "data";
    readonly key: string;
    readonly operator: "eq" | "gte" | "lte";
    readonly value: boolean | number | string;
} | {
    readonly kind: "input" | "contact";
    readonly key: string;
    readonly operator: "active";
    readonly value: true;
}>;
export interface EventConditionReceipt {
    readonly passed: boolean;
    readonly failedIndex: number;
}
const key = /^[a-z][a-z0-9]*(?:\.[a-z][a-z0-9]*)*$/u;
/** AX-EVT-014 */
export function compileEventConditions(source: readonly EventConditionDefinition[]): readonly EventConditionDefinition[] {
    if (!Array.isArray(source) || !Object.isFrozen(source) || source.length > 256)
        throw new RangeError("event conditions are invalid");
    return Object.freeze(source.map(condition => {
        if (!Object.isFrozen(condition) || !key.test(condition.key) || condition.kind === "data"
            && (!['eq', 'gte', 'lte'].includes(condition.operator) || typeof condition.value === "number" && !Number.isFinite(condition.value)
                || condition.operator !== "eq" && typeof condition.value !== "number")
            || condition.kind !== "data" && (condition.kind !== "input" && condition.kind !== "contact"
                || condition.operator !== "active" || condition.value !== true))
            throw new RangeError("event condition is invalid");
        return Object.freeze({ ...condition }) as EventConditionDefinition;
    }));
}
/** AX-EVT-015 */
export function evaluateEventConditions(conditions: readonly EventConditionDefinition[], data:
Readonly<Record<string, boolean | number | string>>, activeInputs: ReadonlySet<string>, activeContacts: ReadonlySet<string>): EventConditionReceipt {
    if (!Array.isArray(conditions) || !Object.isFrozen(conditions) || !Object.isFrozen(data)
        || !(activeInputs instanceof Set) || !(activeContacts instanceof Set))
        throw new TypeError("event condition context is invalid");
    for (let index = 0; index < conditions.length; index += 1) {
        const condition = conditions[index]!;
        let passed: boolean;
        if (condition.kind === "input")
            passed = activeInputs.has(condition.key);
        else if (condition.kind === "contact")
            passed = activeContacts.has(condition.key);
        else {
            const current = data[condition.key];
            passed = condition.operator === "eq" ? current === condition.value
                : typeof current === "number" && (condition.operator === "gte" ? current >= condition.value : current <= condition.value);
        }
        if (!passed)
            return Object.freeze({ passed: false, failedIndex: index });
    }
    return Object.freeze({ passed: true, failedIndex: -1 });
}
