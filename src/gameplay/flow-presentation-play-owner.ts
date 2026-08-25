import type { DemoFlowNodeRecord } from "./project-readiness.ts";
import type { SceneComponentRecord } from "../world/component-schema-registry.ts";
export interface FlowPresentationReceipt {
    readonly sequence: number;
    readonly triggerEntityId: string;
    readonly objectiveComplete: boolean;
    readonly outcome: "success" | "failure";
    readonly routeNodeId: string;
    readonly hudText: string;
    readonly doorPriorOpen: boolean;
}
export interface FlowPresentationPorts {
    readonly setDoorOpen: (entityId: string, open: boolean) => Readonly<{
        readonly priorOpen: boolean;
    }>;
}
export interface FlowPresentationPlayOwner {
    readonly capabilities: readonly string[];
    readonly closed: boolean;
    readonly activate: (triggerEntityId: string, success: boolean) => FlowPresentationReceipt;
}
interface State {
    triggers: Set<string>;
    successId: string;
    failureId: string;
    capabilities: readonly string[];
    sequence: number;
    closed: boolean;
}
const states = new WeakMap<FlowPresentationPlayOwner, State>(), id = /^[0-9a-f]{32}$/u;
/** AX-PLY-011 */
export function createFlowPresentationPlayOwner(entities: readonly Readonly<{
    readonly entityId: string;
    components: readonly SceneComponentRecord[];
}>[], flowNodes: readonly DemoFlowNodeRecord[], ports: FlowPresentationPorts): FlowPresentationPlayOwner {
    if (!Object.isFrozen(entities) || !Object.isFrozen(flowNodes) || !Object.isFrozen(ports) || typeof ports.setDoorOpen !== "function")
        throw new TypeError("Flow presentation source is invalid");
    const triggers = new Set<string>();
    let objective = false, hud = false;
    for (const entity of entities) {
        if (!Object.isFrozen(entity) || !id.test(entity.entityId) || !Object.isFrozen(entity.components))
            throw new TypeError("Flow presentation entity is invalid");
        const kinds = new Set(entity.components.map(component => component.kind));
        if (kinds.has("event.area-trigger"))
            triggers.add(entity.entityId);
        objective ||= kinds.has("event.objective-gate");
        hud ||= kinds.has("ui.hud") && kinds.has("ui.data-binding");
    }
    const success = flowNodes.find(node =>
    node.kind === "success"), failure = flowNodes.find(node => node.kind === "failure"), entry = flowNodes.find(node => node.kind === "entry");
    if (triggers.size === 0 || !objective || !hud || success === undefined || failure === undefined || entry === undefined)
        throw new RangeError("Flow presentation dependencies are missing");
    const capabilities = Object.freeze(["event.door", "event.objective",
        "flow.ending", "ui.hud"]), state: State = { triggers, successId: success.id, failureId: failure.id, capabilities, sequence: 0, closed: false };
    let facade: FlowPresentationPlayOwner;
    const activate = (triggerEntityId: string, succeeded: boolean): FlowPresentationReceipt => {
        const live = states.get(facade);
        if (live === undefined || live.closed)
            throw new TypeError("Flow presentation owner is closed");
        if (!live.triggers.has(triggerEntityId))
            throw new RangeError("Flow trigger is unknown");
        const outcome = succeeded ? "success" : "failure", routeNodeId = succeeded ? live.successId : live.failureId, sequence = ++live.sequence;
        const door = ports.setDoorOpen(triggerEntityId, true);
        try {
            return Object.freeze({ sequence, triggerEntityId, objectiveComplete: succeeded, outcome, routeNodeId,
                hudText: succeeded ? "Objective complete" : "Objective failed", doorPriorOpen: door.priorOpen });
        }
        catch (error) {
            ports.setDoorOpen(triggerEntityId, door.priorOpen);
            throw error;
        }
    };
    const raw = Object.freeze(Object.defineProperties({}, { capabilities: { enumerable: true, get: () => state.closed ? Object.freeze([])
                : state.capabilities }, closed: { enumerable: true, get: () => state.closed }, activate: { enumerable: true, value: activate } }));
    facade = raw as FlowPresentationPlayOwner;
    states.set(facade, state);
    return facade;
}
/** AX-PLY-012 */
export function destroyFlowPresentationPlayOwner(owner: FlowPresentationPlayOwner): void {
    const state = states.get(owner);
    if (state === undefined || !Object.isFrozen(owner))
        throw new TypeError("Flow presentation owner is foreign");
    if (state.closed)
        return;
    state.triggers.clear();
    state.closed = true;
}
