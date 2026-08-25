export type NarrativeNodeKind = "dialogue" | "choice" | "objective" | "outcome" | "quest" | "tech";
export interface NarrativeNode {
    readonly id: string;
    readonly kind: NarrativeNodeKind;
    readonly text: string;
    readonly nextIds: readonly string[];
    readonly eventNodeId: string | null;
    readonly dataDefinitionId: string | null;
    readonly dataOwnerId: string | null;
}
export interface NarrativeGraph {
    readonly nodeCount: number;
    readonly closed: boolean;
}
interface State {
    nodes: NarrativeNode[];
    closed: boolean;
}
const states = new WeakMap<NarrativeGraph, State>(), id = /^[0-9a-f]{32}$/u;
function requireGraph(graph: NarrativeGraph): State {
    const state = states.get(graph);
    if (state === undefined || !Object.isFrozen(graph) || state.closed)
        throw new TypeError("Narrative graph is unavailable");
    return state;
}
function idSet(value: readonly string[], maximum: number): Set<string> {
    if (!Array.isArray(value) || !Object.isFrozen(value) || value.length > maximum)
        throw new RangeError("Narrative reference set is invalid");
    const result = new Set<string>();
    let previous = "";
    for (const item of value) {
        if (!id.test(item) || item <= previous)
            throw new RangeError("Narrative references are noncanonical");
        result.add(item);
        previous = item;
    }
    return result;
}
/** AX-NAR-001 */
export function compileNarrativeGraph(source:
readonly NarrativeNode[], eventNodeIds: readonly string[], dataDefinitionIds: readonly string[], dataOwnerIds: readonly string[]): NarrativeGraph {
    if (!Array.isArray(source) || !Object.isFrozen(source) || source.length < 1 || source.length > 16384)
        throw new RangeError("Narrative graph input is invalid");
    const events = idSet(eventNodeIds, 65536), definitions = idSet(dataDefinitionIds, 65535), owners = idSet(dataOwnerIds, 100000);
    const nodes: NarrativeNode[] = [], indices = new Map<string, number>();
    let previous = "";
    for (const node of source) {
        if (!Object.isFrozen(node) || Object.keys(node).sort().join("\0")
            !== "dataDefinitionId\0dataOwnerId\0eventNodeId\0id\0kind\0nextIds\0text" || !id.test(node.id) || node.id <= previous
            || !["dialogue", "choice", "objective", "outcome", "quest", "tech"].includes(node.kind) || typeof node.text !== "string"
            || node.text !== node.text.normalize("NFC") || [...node.text].length > 4096 || !Object.isFrozen(node.nextIds)
            || node.nextIds.length > 256 || node.eventNodeId !== null && !events.has(node.eventNodeId)
            || (node.dataDefinitionId === null) !== (node.dataOwnerId === null)
            || node.dataDefinitionId !== null && !definitions.has(node.dataDefinitionId)
            || node.dataOwnerId !== null && !owners.has(node.dataOwnerId))
            throw new RangeError("Narrative node is invalid");
        let priorNext = "";
        for (const next of node.nextIds) {
            if (!id.test(next) || next <= priorNext)
                throw new RangeError("Narrative edges are noncanonical");
            priorNext = next;
        }
        indices.set(node.id, nodes.length);
        nodes.push(Object.freeze({ ...node, nextIds: Object.freeze([...node.nextIds]) }));
        previous = node.id;
    }
    const indegree = new Uint32Array(nodes.length);
    for (const node of nodes)
        for (const next of node.nextIds) {
            const index = indices.get(next);
            if (index === undefined)
                throw new RangeError("Narrative edge is dangling");
            indegree[index] = indegree[index]! + 1;
        }
    const roots = nodes.filter((_node, index) => indegree[index] === 0);
    if (roots.length !== 1)
        throw new RangeError("Narrative graph requires one root");
    const queue = [roots[0]!.id], reached = new Set(queue);
    for (let cursor = 0; cursor < queue.length; cursor += 1)
        for (const next of nodes[indices.get(queue[cursor]!)!]!.nextIds)
            if (!reached.has(next)) {
                reached.add(next);
                queue.push(next);
            }
    if (reached.size !== nodes.length)
        throw new RangeError("Narrative graph is cyclic or unreachable");
    const state: State = { nodes, closed: false }, facade = Object.freeze(Object.defineProperties({}, {
        nodeCount: { enumerable: true, get: () => state.closed ? 0 : state.nodes.length }, closed: { enumerable: true, get: () => state.closed }
    })) as NarrativeGraph;
    states.set(facade, state);
    return facade;
}
/** AX-NAR-002 */
export function readNarrativeNode(graph: NarrativeGraph, nodeId: string): NarrativeNode {
    const node = requireGraph(graph).nodes.find(value => value.id === nodeId);
    if (node === undefined)
        throw new RangeError("Narrative node is missing");
    return Object.freeze({ ...node, nextIds: Object.freeze([...node.nextIds]) });
}
/** AX-NAR-003 */
export function destroyNarrativeGraph(graph: NarrativeGraph): void {
    const state = states.get(graph);
    if (state === undefined || !Object.isFrozen(graph))
        throw new TypeError("Narrative graph is foreign");
    if (!state.closed) {
        state.nodes = [];
        state.closed = true;
    }
}
