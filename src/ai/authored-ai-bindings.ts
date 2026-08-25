const durable = /^[0-9a-f]{32}$/u, key = /^[a-z][a-z0-9]*(?:\.[a-z][a-z0-9]*)*$/u;
export interface AuthoredAiBindingDefinition {
    readonly stateId: string;
    readonly blackboardKey: string;
    readonly perceptionChannel: string;
    readonly navigationTargetId: string | null;
    readonly patrolWaypointIds: readonly string[];
}
export interface AuthoredAiBindings {
    readonly bindingCount: number;
    readonly waypointCount: number;
    readonly closed: boolean;
}
export interface AiBindingDebugRow {
    readonly agentId: string;
    readonly stateId: string;
    readonly nextNavigationTargetId: string | null;
}
interface State {
    bindings: readonly AuthoredAiBindingDefinition[] | null;
    byState: Map<string, AuthoredAiBindingDefinition> | null;
    closed: boolean;
}
const states = new WeakMap<AuthoredAiBindings, State>();
function requireBindings(owner: AuthoredAiBindings): State {
    const state = states.get(owner);
    if (state === undefined || state.closed || state.bindings === null || state.byState === null || !Object.isFrozen(owner))
        throw new TypeError("authored AI bindings are closed or foreign");
    return state;
}
/** AX-AI-010 */
export function compileAuthoredAiBindings(source: readonly AuthoredAiBindingDefinition[]): AuthoredAiBindings {
    if (!Array.isArray(source) || !Object.isFrozen(source) || source.length < 1 || source.length > 65535)
        throw new RangeError("authored AI binding source is invalid");
    const bindings: AuthoredAiBindingDefinition[] = [], seen = new Set<string>();
    let waypointCount = 0;
    for (const value of source) {
        if (!Object.isFrozen(value) || !durable.test(value.stateId) || seen.has(value.stateId) || !key.test(value.blackboardKey)
            || !key.test(value.perceptionChannel) || value.navigationTargetId !== null && !durable.test(value.navigationTargetId)
            || !Array.isArray(value.patrolWaypointIds) || !Object.isFrozen(value.patrolWaypointIds) || value.patrolWaypointIds.length > 4096
            || value.patrolWaypointIds.some((waypointId: string) => !durable.test(waypointId))
            || new Set(value.patrolWaypointIds).size !== value.patrolWaypointIds.length)
            throw new RangeError("authored AI binding is invalid");
        seen.add(value.stateId);
        waypointCount += value.patrolWaypointIds.length;
        bindings.push(Object.freeze({ ...value, patrolWaypointIds: Object.freeze([...value.patrolWaypointIds]) }));
    }
    bindings.sort((a, b) => a.stateId.localeCompare(b.stateId));
    const state: State = { bindings: Object.freeze(bindings), byState: new Map(bindings.map(value => [value.stateId,
            value])), closed: false }, facade = Object.freeze(Object.defineProperties({}, { bindingCount: { enumerable: true, value: bindings.length },
        waypointCount: { enumerable: true, value: waypointCount }, closed: { enumerable: true, get: () => state.closed } })) as AuthoredAiBindings;
    states.set(facade, state);
    return facade;
}
/** AX-AI-011 */
export function readAuthoredAiPatrolWaypoint(bindings: AuthoredAiBindings, stateId: string, visit: number): string | null {
    const state = requireBindings(bindings), binding = state.byState!.get(stateId);
    if (binding === undefined || !Number.isSafeInteger(visit) || visit < 0)
        throw new RangeError("AI patrol query is invalid");
    return binding.patrolWaypointIds.length === 0 ? binding.navigationTargetId
        : binding.patrolWaypointIds[visit % binding.patrolWaypointIds.length]!;
}
/** AX-AI-012 */
export function destroyAuthoredAiBindings(bindings: AuthoredAiBindings): void {
    const state = states.get(bindings);
    if (state === undefined || !Object.isFrozen(bindings))
        throw new TypeError("authored AI bindings are foreign");
    if (!state.closed) {
        state.bindings = null;
        state.byState = null;
        state.closed = true;
    }
}
/** AX-AI-013 */
export function projectAuthoredAiDebug(bindings: AuthoredAiBindings, agents: readonly Readonly<{
    readonly id: string;
    readonly stateId: string;
}>[], visit: number): readonly AiBindingDebugRow[] {
    const state = requireBindings(bindings);
    if (!Array.isArray(agents) || !Object.isFrozen(agents) || agents.length > 65535 || !Number.isSafeInteger(visit) || visit < 0)
        throw new RangeError("AI debug projection is invalid");
    const rows = agents.map(agent => {
        if (!Object.isFrozen(agent) || !durable.test(agent.id) || !durable.test(agent.stateId))
            throw new RangeError("AI debug agent is invalid");
        const binding = state.byState!.get(agent.stateId), target = binding === undefined ? null : binding.patrolWaypointIds.length === 0
            ? binding.navigationTargetId : binding.patrolWaypointIds[visit % binding.patrolWaypointIds.length]!;
        return Object.freeze({ agentId: agent.id, stateId: agent.stateId, nextNavigationTargetId: target });
    });
    rows.sort((a, b) => a.agentId.localeCompare(b.agentId));
    return Object.freeze(rows);
}
