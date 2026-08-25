import { stageEventEffect, type EventEffectCatalog, type EventEffectCommand } from "./event-effect-catalog.ts";
export type EventEffectValidationCode = "accepted" | "unknown-type" | "invalid-source" | "invalid-target" | "invalid-time" | "invalid-payload";
export interface EventEffectValidationReceipt {
    readonly accepted: boolean;
    readonly code: EventEffectValidationCode;
    readonly field: "typeId" | "sourceNodeId" | "targetEntityId" | "tick" | "sequence" | "payload" | null;
    readonly message: string;
    readonly command: EventEffectCommand | null;
}
export interface EventConditionCapability {
    readonly kind: "data" | "input" | "contact" | "area" | "asset" | "time";
    readonly keyRole: string;
    readonly operators: readonly string[];
    readonly valueRole: string | null;
}
const nodeId = /^[0-9a-f]{32}$/u;
const entityId = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/u;
function validation(code: EventEffectValidationCode,
field: EventEffectValidationReceipt["field"], message: string, command: EventEffectCommand | null = null): EventEffectValidationReceipt {
    return Object.freeze({ accepted: code === "accepted", code, field, message, command });
}
/** AX-EVT-043 */
export function validateAndStageEventEffect(catalog: EventEffectCatalog,
typeId: string, sourceNodeId: string, targetEntityId: string | null, tick: number, sequence: number, payload: unknown): EventEffectValidationReceipt {
    if (typeof typeId !== "string" || typeId.length < 1)
        return validation("unknown-type", "typeId", "Choose a supported effect type.");
    if (!nodeId.test(sourceNodeId))
        return validation("invalid-source", "sourceNodeId", "Source event ID must be 32 lowercase hex characters.");
    if (targetEntityId !== null && !entityId.test(targetEntityId))
        return validation("invalid-target", "targetEntityId", "Target must be an existing project entity UUID.");
    if (!Number.isSafeInteger(tick) || tick < 0 || !Number.isSafeInteger(sequence) || sequence < 0 || sequence > 0xffffffff)
        return validation("invalid-time", !Number.isSafeInteger(tick) || tick < 0 ? "tick" : "sequence", "Tick and sequence must be non-negative integers.");
    try {
        const command = stageEventEffect(catalog, typeId, sourceNodeId, targetEntityId, tick, sequence, payload);
        return validation("accepted", null, "Effect is valid and ready to stage.", command);
    }
    catch (error) {
        const message = error instanceof Error && error.message.includes("payload")
            ? "Payload does not match the selected effect type." : "Effect type is not available in this project.";
        return validation(message.startsWith("Payload") ? "invalid-payload" : "unknown-type", message.startsWith("Payload") ? "payload" : "typeId", message);
    }
}
/** AX-EVT-044 */
export function queryEventConditionCapabilities(): readonly EventConditionCapability[] {
    return Object.freeze([
        Object.freeze({ kind: "area" as const, keyRole: "trigger volume ID", operators: Object.freeze(["active"]), valueRole: null }),
        Object.freeze({ kind: "asset" as const, keyRole: "asset/entity ID", operators: Object.freeze(["active"]), valueRole: null }),
        Object.freeze({ kind: "contact" as const, keyRole: "contact channel", operators: Object.freeze(["active"]), valueRole: null }),
        Object.freeze({ kind: "data" as const, keyRole: "data key", operators: Object.freeze(["eq", "gte", "lte"]), valueRole: "typed value" }),
        Object.freeze({ kind: "input" as const, keyRole: "semantic action", operators: Object.freeze(["active"]), valueRole: null }),
        Object.freeze({ kind: "time" as const, keyRole: "scene/game/real clock", operators: Object.freeze(["gte", "lte"]), valueRole: "seconds" })
    ]);
}
