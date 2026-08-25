import type { ProjectSha256Adapter } from "./project-digest.ts";
import type { NormalizedProjectDocument } from "./project-dual-read.ts";
import { deriveProjectRuntimeInputTrace, type ProjectRuntimeInputTrace } from "./project-runtime-input-trace.ts";
export interface NormalizedProjectPlayFork {
    readonly projectId: string;
    readonly projectRevision: number;
    readonly entryGameKey: string;
    readonly startSceneKey: string;
    readonly closed: boolean;
}
export interface NormalizedProjectPlayReceipt {
    readonly format: "AXPROJECTPLAY1";
    readonly projectId: string;
    readonly projectRevision: number;
    readonly runtimeInputHash: string;
    readonly entryGameKey: string;
    readonly startSceneKey: string;
    readonly serviceIndex: 0;
    readonly authoredMutationCount: 0;
    readonly discardRequired: true;
}
interface State {
    readonly trace: ProjectRuntimeInputTrace;
    serviced: boolean;
    closed: boolean;
}
const states = new WeakMap<NormalizedProjectPlayFork, State>();
/** AX-PRJ-155 */
export async function createNormalizedProjectPlayFork(project:
NormalizedProjectDocument, entryGameId: string, adapter: ProjectSha256Adapter): Promise<NormalizedProjectPlayFork> {
    const trace = await deriveProjectRuntimeInputTrace(project, entryGameId, adapter);
    if (!trace.launchable || trace.entryGameKey === null || trace.startSceneKey === null)
        throw new Error("normalized project is not Play-launchable");
    const state: State = { trace, serviced: false, closed: false }, facade = Object.freeze(Object.defineProperties({}, {
        projectId: { enumerable: true, value: trace.projectId }, projectRevision: { enumerable: true, value: trace.projectRevision },
        entryGameKey: { enumerable: true, value: trace.entryGameKey }, startSceneKey: { enumerable: true, value: trace.startSceneKey },
        closed: { enumerable: true, get: () => state.closed }
    })) as NormalizedProjectPlayFork;
    states.set(facade, state);
    return facade;
}
function requireFork(value: NormalizedProjectPlayFork): State {
    const state = states.get(value);
    if (state === undefined || state.closed || !Object.isFrozen(value))
        throw new TypeError("normalized Play fork is closed or foreign");
    return state;
}
/** AX-PRJ-156 */
export function serviceNormalizedProjectPlayEntry(fork: NormalizedProjectPlayFork): NormalizedProjectPlayReceipt {
    const state = requireFork(fork);
    if (state.serviced)
        throw new Error("normalized Play entry was already serviced");
    state.serviced = true;
    return Object.freeze({ format: "AXPROJECTPLAY1", projectId: state.trace.projectId,
        projectRevision: state.trace.projectRevision, runtimeInputHash: state.trace.digest,
        entryGameKey: state.trace.entryGameKey!, startSceneKey: state.trace.startSceneKey!, serviceIndex: 0,
        authoredMutationCount: 0, discardRequired: true });
}
/** AX-PRJ-157 */
export function destroyNormalizedProjectPlayFork(fork: NormalizedProjectPlayFork): void {
    const state = states.get(fork);
    if (state === undefined || !Object.isFrozen(fork))
        throw new TypeError("normalized Play fork is foreign");
    state.closed = true;
    state.serviced = true;
}
