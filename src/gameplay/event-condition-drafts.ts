import { compileEventConditions, type EventConditionDefinition } from "./event-condition-gate.ts";
export type EventConditionDraft = Readonly<{
    readonly kind: "data";
    readonly key: string;
    readonly operator: "eq" | "gte" | "lte";
    readonly value: boolean | number | string;
} | {
    readonly kind: "input" | "contact";
    readonly key: string;
} | {
    readonly kind: "area" | "asset";
    readonly stableId: string;
} | {
    readonly kind: "time";
    readonly clock: "scene" | "game" | "real";
    readonly operator: "gte" | "lte";
    readonly seconds: number;
}>;
const stableId = /^[0-9a-f]{32}$/u;
/** AX-EVT-040 */
export function compileEventConditionDrafts(drafts: readonly EventConditionDraft[]): readonly EventConditionDefinition[] {
    if (!Object.isFrozen(drafts) || drafts.length > 256)
        throw new RangeError("Event condition drafts are invalid");
    const conditions = drafts.map(draft => {
        if (!Object.isFrozen(draft))
            throw new TypeError("Event condition draft is mutable");
        if (draft.kind === "data")
            return Object.freeze({ ...draft });
        if (draft.kind === "input" || draft.kind === "contact")
            return Object.freeze({
                kind: draft.kind,
                key: draft.key,
                operator: "active" as const,
                value: true as const
            });
        if (draft.kind === "area" || draft.kind === "asset") {
            if (!stableId.test(draft.stableId))
                throw new RangeError("Spatial condition identity is invalid");
            return Object.freeze({
                kind: "contact" as const,
                key: `${draft.kind}.${draft.stableId}`,
                operator: "active" as const,
                value: true as const
            });
        }
        if (draft.kind !== "time")
            throw new RangeError("Event condition kind is invalid");
        if (!Number.isFinite(draft.seconds) || draft.seconds < 0 || draft.seconds > 315576000)
            throw new RangeError("Time condition is invalid");
        return Object.freeze({
            kind: "data" as const,
            key: `time.${draft.clock}.seconds`,
            operator: draft.operator,
            value: draft.seconds
        });
    });
    return compileEventConditions(Object.freeze(conditions));
}
