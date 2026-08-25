import type { DemoFlowNodeRecord } from "./project-readiness.ts";
export interface RpgFlowPlayOwner {
    readonly capabilities: readonly string[];
    readonly closed: boolean;
    readonly advance: () => Readonly<{
        readonly dialogue: string;
        readonly questActive: boolean;
        readonly encounterActive: boolean;
        readonly cinematic: string;
        readonly campaignFlag: string;
        readonly endingNodeId: string;
    }>;
}
interface State {
    ending: string;
    closed: boolean;
}
const states = new WeakMap<RpgFlowPlayOwner, State>();
/** AX-PLY-030 */
export function createRpgFlowPlayOwner(componentTypes: readonly string[], nodes: readonly DemoFlowNodeRecord[]): RpgFlowPlayOwner {
    if (!Object.isFrozen(componentTypes) || !["event.dialogue", "event.quest"].every(kind => componentTypes.includes(kind)))
        throw new RangeError("RPG flow dependencies are missing");
    const ending = nodes.find(node => node.kind === "success")?.id;
    if (ending === undefined)
        throw new RangeError("RPG ending route is missing");
    const state: State = { ending, closed: false };
    const advance = () => {
        if (state.closed)
            throw new TypeError("RPG flow owner is closed");
        return Object.freeze({ dialogue: "Quest accepted",
            questActive: true, encounterActive: true, cinematic: "encounter.intro", campaignFlag: "quest.primary.started", endingNodeId: state.ending });
    };
    const owner = Object.freeze(Object.defineProperties({}, { capabilities: { enumerable: true, value: Object.freeze(["data.campaign-flags",
                "event.cinematic", "event.dialogue", "event.encounter", "event.quest", "flow.ending"]) },
        closed: { enumerable: true, get: () => state.closed }, advance: { enumerable: true, value: advance } })) as RpgFlowPlayOwner;
    states.set(owner, state);
    return owner;
}
/** AX-PLY-031 */
export function destroyRpgFlowPlayOwner(owner: RpgFlowPlayOwner): void {
    const state = states.get(owner);
    if (state === undefined || !Object.isFrozen(owner))
        throw new TypeError("RPG flow owner is foreign");
    state.closed = true;
}
