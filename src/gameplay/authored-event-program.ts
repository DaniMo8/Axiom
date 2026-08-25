import { canonicalizeProjectValue, decodeCanonicalProjectValue } from "../project/project-canonical.ts";
export interface AuthoredEventNode {
    readonly id: string;
    readonly typeId: string;
    readonly targetEntityId: string | null;
    readonly nextIds: readonly string[];
}
export interface AuthoredEventProgram {
    readonly nodeCount: number;
    readonly byteLength: number;
    readonly closed: boolean;
}
export interface AuthoredEventEnvelope {
    readonly typeId: string;
    readonly sourceNodeId: string;
    readonly targetEntityId: string | null;
    readonly tick: number;
    readonly sequence: number;
    readonly payload: unknown;
}
interface State {
    nodes: AuthoredEventNode[];
    offsets: Uint32Array;
    successors: Uint32Array;
    byteLength: number;
    closed: boolean;
}
const states = new WeakMap<AuthoredEventProgram, State>(), idPattern = /^[0-9a-f]{32}$/u,
typePattern = /^[a-z][a-z0-9]*(?:[.-][a-z0-9]+)*$/u, entityPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/u;
const limits = { maximumDepth: 16, maximumNodes: 4096, maximumStringCodeUnits: 262144, maximumOutputBytes: 262144 } as const;
function requireProgram(program: AuthoredEventProgram): State {
    const state = states.get(program);
    if (state === undefined || state.closed || !Object.isFrozen(program))
        throw new TypeError("Authored event program is unavailable");
    return state;
}
/** AX-EVT-001 */
export function compileAuthoredEventProgram(source: readonly AuthoredEventNode[]): AuthoredEventProgram {
    if (!Array.isArray(source) || !Object.isFrozen(source) || source.length < 1 || source.length > 65536)
        throw new RangeError("Authored event program input is invalid");
    const nodes: AuthoredEventNode[] = [], index = new Map<string, number>();
    let prior = "", edgeCount = 0;
    for (const node of source) {
        if (!Object.isFrozen(node) || Object.keys(node).sort().join("\0") !== "id\0nextIds\0targetEntityId\0typeId"
            || !idPattern.test(node.id) || node.id <= prior || !typePattern.test(node.typeId)
            || node.targetEntityId !== null && !entityPattern.test(node.targetEntityId) || !Object.isFrozen(node.nextIds) || node.nextIds.length > 256)
            throw new RangeError("Authored event node is invalid");
        let priorNext = "";
        for (const next of node.nextIds) {
            if (!idPattern.test(next) || next <= priorNext)
                throw new RangeError("Authored event edges are noncanonical");
            priorNext = next;
        }
        prior = node.id;
        index.set(node.id, nodes.length);
        nodes.push(Object.freeze({ ...node, nextIds: Object.freeze([...node.nextIds]) }));
        edgeCount += node.nextIds.length;
    }
    const offsets = new Uint32Array(nodes.length + 1), successors = new Uint32Array(edgeCount), indegree = new Uint32Array(nodes.length);
    let edge = 0;
    nodes.forEach((node, nodeIndex) => {
        offsets[nodeIndex] = edge;
        for (const next of node.nextIds) {
            const target = index.get(next);
            if (target === undefined)
                throw new RangeError("Authored event edge is dangling");
            successors[edge++] = target;
            indegree[target] = indegree[target]! + 1;
        }
    });
    offsets[nodes.length] = edge;
    const queue: number[] = [];
    indegree.forEach((value, nodeIndex) => {
        if (value === 0)
            queue.push(nodeIndex);
    });
    if (queue.length !== 1 || queue[0] !== 0)
        throw new RangeError("Authored event program requires one entry");
    for (let cursor = 0; cursor < queue.length; cursor += 1)
        for (let offset = offsets[queue[cursor]!]!; offset < offsets[queue[cursor]! + 1]!; offset += 1) {
            const target = successors[offset]!;
            const nextIndegree = indegree[target]! - 1;
            indegree[target] = nextIndegree;
            if (nextIndegree === 0)
                queue.push(target);
        }
    if (queue.length !== nodes.length)
        throw new RangeError("Authored event program is cyclic or unreachable");
    const byteLength = offsets.byteLength + successors.byteLength, state: State = { nodes, offsets, successors, byteLength, closed: false };
    const facade = Object.freeze(Object.defineProperties({}, { nodeCount: { enumerable: true, get: () => state.closed ? 0 : state.nodes.length },
        byteLength: { enumerable: true, get: () => state.closed ? 0 : state.byteLength },
        closed: { enumerable: true, get: () => state.closed } })) as AuthoredEventProgram;
    states.set(facade, state);
    return facade;
}
/** AX-EVT-002 */
export function stageAuthoredEvent(program: AuthoredEventProgram, nodeId: string, tick: number, sequence: number, payload: unknown): AuthoredEventEnvelope {
    const node = requireProgram(program).nodes.find(value => value.id === nodeId);
    if (node === undefined || !Number.isSafeInteger(tick) || tick < 0 || !Number.isSafeInteger(sequence) || sequence < 0 || sequence > 0xffffffff)
        throw new RangeError("Authored event staging is invalid");
    const bytes = new TextEncoder().encode(canonicalizeProjectValue(payload, limits)), owned = decodeCanonicalProjectValue(bytes, limits);
    return Object.freeze({ typeId: node.typeId, sourceNodeId: node.id, targetEntityId: node.targetEntityId, tick, sequence, payload: owned });
}
/** AX-EVT-003 */
export function readAuthoredEventSuccessors(program: AuthoredEventProgram, nodeId: string): readonly string[] {
    const state = requireProgram(program), nodeIndex = state.nodes.findIndex(node => node.id === nodeId);
    if (nodeIndex < 0)
        throw new RangeError("Authored event node is missing");
    const output: string[] = [];
    for (let offset = state.offsets[nodeIndex]!; offset < state.offsets[nodeIndex + 1]!; offset += 1)
        output.push(state.nodes[state.successors[offset]!]!.id);
    return Object.freeze(output);
}
/** AX-EVT-004 */
export function destroyAuthoredEventProgram(program: AuthoredEventProgram): void {
    const state = states.get(program);
    if (state === undefined || !Object.isFrozen(program))
        throw new TypeError("Authored event program is foreign");
    if (!state.closed) {
        state.nodes = [];
        state.offsets = new Uint32Array(0);
        state.successors = new Uint32Array(0);
        state.byteLength = 0;
        state.closed = true;
    }
}
