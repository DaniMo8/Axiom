import { canonicalizeProjectValue, decodeCanonicalProjectValue } from "../project/project-canonical.ts";
export type EventEffectPayloadKind = "number"
| "string" | "boolean" | "entity-state" | "scene-route" | "event" | "vfx" | "ai-command" | "objective-state" | "checkpoint" | "cinematic" | "entity-id";
export interface EventEffectDefinition {
    readonly typeId: string;
    readonly payloadKind: EventEffectPayloadKind;
}
export interface EventEffectCatalog {
    readonly definitionCount: number;
    readonly byteLength: number;
    readonly closed: boolean;
}
export interface EventEffectCapability {
    readonly typeId: string;
    readonly payloadKind: EventEffectPayloadKind;
    readonly lane: "data" | "entity" | "scene" | "event";
    readonly requiresTarget: boolean;
}
export interface EventEffectCapabilityQuery {
    readonly prefix: string;
    readonly payloadKind: EventEffectPayloadKind | null;
    readonly maximum: number;
}
export interface EventEffectCommand {
    readonly typeId: string;
    readonly sourceNodeId: string;
    readonly targetEntityId: string | null;
    readonly tick: number;
    readonly sequence: number;
    readonly payload: unknown;
}
export interface EventEffectLanes {
    readonly data: readonly EventEffectCommand[];
    readonly entity: readonly EventEffectCommand[];
    readonly scene: readonly EventEffectCommand[];
    readonly event: readonly EventEffectCommand[];
}
interface State {
    definitions: EventEffectDefinition[];
    byteLength: number;
    closed: boolean;
}
const states = new WeakMap<EventEffectCatalog, State>(), typePattern = /^[a-z][a-z0-9]*(?:[.-][a-z0-9]+)*$/u,
nodePattern = /^[0-9a-f]{32}$/u, entityPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/u;
const limits = { maximumDepth: 8, maximumNodes: 64, maximumStringCodeUnits: 256, maximumOutputBytes: 4096 } as const;
function requireCatalog(catalog: EventEffectCatalog): State {
    const state = states.get(catalog);
    if (state === undefined || state.closed || !Object.isFrozen(catalog))
        throw new TypeError("Event effect catalog is unavailable");
    return state;
}
function exact(value: unknown, keys: readonly string[]): value is Record<string, unknown> {
    return typeof value === "object" && value !== null && !Array.isArray(value) && Object.isFrozen(value)
        && Object.keys(value).sort().join("\0") === [...keys].sort().join("\0");
}
function own(value: unknown): unknown {
    if (typeof value !== "object" || value === null)
        return typeof value === "number" && Object.is(value, -0) ? 0 : value;
    const bytes = new TextEncoder().encode(canonicalizeProjectValue(value, limits));
    return decodeCanonicalProjectValue(bytes, limits);
}
/** AX-EVT-005 */
export function compileEventEffectCatalog(source: readonly EventEffectDefinition[]): EventEffectCatalog {
    if (!Array.isArray(source) || !Object.isFrozen(source) || source.length < 1 || source.length > 4096)
        throw new RangeError("Event effect definitions are invalid");
    const definitions: EventEffectDefinition[] = [];
    let prior = "";
    for (const definition of source) {
        if (!exact(definition, ["typeId", "payloadKind"]) || typeof definition["typeId"] !== "string"
            || !typePattern.test(definition["typeId"]) || definition["typeId"] <= prior
            || !["number", "string", "boolean", "entity-state", "scene-route", "event", "vfx", "ai-command",
                "objective-state", "checkpoint", "cinematic", "entity-id"].includes(definition["payloadKind"] as string))
            throw new RangeError("Event effect definition is invalid or noncanonical");
        prior = definition["typeId"];
        definitions.push(Object.freeze({ typeId: definition["typeId"], payloadKind: definition["payloadKind"] as EventEffectPayloadKind }));
    }
    const byteLength = definitions
        .reduce((sum, value) => sum + (value.typeId.length + value.payloadKind.length) * 2, 0), state: State = { definitions, byteLength, closed: false };
    const facade = Object.freeze(Object.defineProperties({}, { definitionCount: { enumerable: true,
            get: () => state.closed ? 0 : state.definitions.length }, byteLength: { enumerable: true, get: () => state.closed ? 0 : state.byteLength },
        closed: { enumerable: true, get: () => state.closed } })) as EventEffectCatalog;
    states.set(facade, state);
    return facade;
}
function validatePayload(kind: EventEffectPayloadKind, payload: unknown): void {
    if (kind === "number" && (typeof payload !== "number" || !Number.isFinite(payload)) || kind === "boolean" && typeof payload !== "boolean"
        || kind === "string" && (typeof payload !== "string" || payload.length > 256))
        throw new RangeError("Event effect payload is invalid");
    if (kind === "entity-state" && (!exact(payload, ["enabled", "visible", "locked"])
        || typeof payload["enabled"] !== "boolean" || typeof payload["visible"] !== "boolean" || typeof payload["locked"] !== "boolean"))
        throw new RangeError("Event entity-state payload is invalid");
    if (kind === "entity-id" && (!exact(payload, ["entityId"]) || typeof payload["entityId"] !== "string"
        || !entityPattern.test(payload["entityId"])))
        throw new RangeError("Event entity identity payload is invalid");
    if (kind === "scene-route" && (!exact(payload, ["sceneId", "endingId"]) || typeof payload["sceneId"] !== "string"
        || !entityPattern.test(payload["sceneId"]) || typeof payload["endingId"] !== "string" || payload["endingId"].length > 256))
        throw new RangeError("Event scene-route payload is invalid");
    if (kind === "event" && (!exact(payload, ["nodeId"]) || typeof payload["nodeId"] !== "string" || !nodePattern.test(payload["nodeId"])))
        throw new RangeError("Event-chain payload is invalid");
    if (kind === "vfx" && (!exact(payload, ["cueId", "intensity"]) || typeof payload["cueId"] !== "string"
        || !nodePattern.test(payload["cueId"]) || typeof payload["intensity"] !== "number"
        || !Number.isFinite(payload["intensity"]) || payload["intensity"] < 0 || payload["intensity"] > 1))
        throw new RangeError("VFX payload is invalid");
    if (kind === "ai-command" && (!exact(payload, ["command", "argument"]) || typeof payload["command"] !== "string"
        || !typePattern.test(payload["command"]) || payload["argument"] !== null && (typeof payload["argument"] !== "string"
        || payload["argument"].length > 256)))
        throw new RangeError("AI command payload is invalid");
    if (kind === "objective-state" && (!exact(payload, ["objectiveId", "state"]) || typeof payload["objectiveId"] !== "string"
        || !nodePattern.test(payload["objectiveId"]) || !["hidden", "active", "succeeded", "failed"]
        .includes(payload["state"] as string)))
        throw new RangeError("Objective payload is invalid");
    if (kind === "checkpoint" && (!exact(payload, ["slot"]) || typeof payload["slot"] !== "string"
        || !typePattern.test(payload["slot"])))
        throw new RangeError("Checkpoint payload is invalid");
    if (kind === "cinematic" && (!exact(payload, ["sequenceId"]) || typeof payload["sequenceId"] !== "string"
        || !nodePattern.test(payload["sequenceId"])))
        throw new RangeError("Cinematic payload is invalid");
}
/** AX-EVT-006 */
export function stageEventEffect(catalog: EventEffectCatalog,
typeId: string, sourceNodeId: string, targetEntityId: string | null, tick: number, sequence: number, payload: unknown): EventEffectCommand {
    const definition = requireCatalog(catalog).definitions.find(value => value.typeId === typeId);
    if (definition === undefined || !nodePattern.test(sourceNodeId) || targetEntityId !== null && !entityPattern.test(targetEntityId)
        || !Number.isSafeInteger(tick) || tick < 0 || !Number.isSafeInteger(sequence) || sequence < 0 || sequence > 0xffffffff)
        throw new RangeError("Event effect staging is invalid");
    validatePayload(definition.payloadKind, payload);
    return Object.freeze({ typeId, sourceNodeId, targetEntityId, tick, sequence, payload: own(payload) });
}
/** AX-EVT-007 */
export function partitionEventEffects(catalog: EventEffectCatalog, commands: readonly EventEffectCommand[]): EventEffectLanes {
    const state = requireCatalog(catalog);
    if (!Array.isArray(commands) || !Object.isFrozen(commands) || commands.length > 65536)
        throw new RangeError("Event effect commands are invalid");
    const data: EventEffectCommand[] = [], entity: EventEffectCommand[] = [], scene: EventEffectCommand[] = [], event: EventEffectCommand[] = [];
    for (const command of commands) {
        if (!Object.isFrozen(command) || !state.definitions.some(value => value.typeId === command.typeId))
            throw new RangeError("Event effect command is foreign");
        const lane = command.typeId.startsWith("data.") ? data : command.typeId.startsWith("entity.") ? entity
            : command.typeId.startsWith("scene.") ? scene : event;
        lane.push(Object.freeze({ ...command, payload: own(command.payload) }));
    }
    return Object.freeze({ data: Object.freeze(data), entity: Object.freeze(entity), scene: Object.freeze(scene), event: Object.freeze(event) });
}
/** AX-EVT-042 */
export function queryEventEffectCapabilities(catalog: EventEffectCatalog, query: EventEffectCapabilityQuery): readonly EventEffectCapability[] {
    const state = requireCatalog(catalog);
    if (!exact(query, ["prefix", "payloadKind", "maximum"]) || typeof query.prefix !== "string"
        || query.prefix.length > 96 || query.prefix !== query.prefix.toLowerCase()
        || query.payloadKind !== null && !["number", "string", "boolean", "entity-state", "scene-route", "event", "vfx",
            "ai-command", "objective-state", "checkpoint", "cinematic", "entity-id"]
            .includes(query.payloadKind)
        || !Number.isInteger(query.maximum) || query.maximum < 1 || query.maximum > 256)
        throw new RangeError("Event effect capability query is invalid");
    const output: EventEffectCapability[] = [];
    for (const definition of state.definitions) {
        if (!definition.typeId.startsWith(query.prefix)
            || query.payloadKind !== null && definition.payloadKind !== query.payloadKind)
            continue;
        const lane = definition.typeId.startsWith("data.") ? "data" : definition.typeId.startsWith("entity.") ? "entity"
            : definition.typeId.startsWith("scene.") ? "scene" : "event";
        output.push(Object.freeze({ typeId: definition.typeId, payloadKind: definition.payloadKind, lane,
            requiresTarget: lane === "entity" }));
        if (output.length === query.maximum)
            break;
    }
    return Object.freeze(output);
}
/** AX-EVT-008 */
export function destroyEventEffectCatalog(catalog: EventEffectCatalog): void {
    const state = states.get(catalog);
    if (state === undefined || !Object.isFrozen(catalog))
        throw new TypeError("Event effect catalog is foreign");
    if (!state.closed) {
        state.definitions = [];
        state.byteLength = 0;
        state.closed = true;
    }
}
