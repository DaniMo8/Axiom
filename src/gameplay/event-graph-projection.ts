import { compileAuthoredEventProgram, destroyAuthoredEventProgram, type AuthoredEventNode } from "./authored-event-program.ts";
export interface EventGraphProjectionRow {
    readonly id: string;
    readonly typeId: string;
    readonly depth: number;
    readonly nextIds: readonly string[];
    readonly summary: string;
}
/** AX-EVT-046 */
export function projectAuthoredEventGraph(nodes: readonly AuthoredEventNode[]): readonly EventGraphProjectionRow[] {
    const program = compileAuthoredEventProgram(nodes);
    try {
        const depths = new Map<string, number>(), indegrees = new Map(nodes.map(node => [node.id, 0]));
        for (const node of nodes)
            for (const nextId of node.nextIds)
                indegrees.set(nextId, indegrees.get(nextId)! + 1);
        const queue = nodes.filter(node => indegrees.get(node.id) === 0), byId = new Map(nodes.map(node => [node.id, node]));
        for (let cursor = 0; cursor < queue.length; cursor += 1) {
            const node = queue[cursor]!, depth = depths.get(node.id) ?? 0;
            for (const nextId of node.nextIds) {
                depths.set(nextId, Math.max(depths.get(nextId) ?? 0, depth + 1));
                const remaining = indegrees.get(nextId)! - 1;
                indegrees.set(nextId, remaining);
                if (remaining === 0)
                    queue.push(byId.get(nextId)!);
            }
        }
        const rows: EventGraphProjectionRow[] = [];
        for (const node of nodes) {
            const depth = depths.get(node.id) ?? 0;
            const target = node.targetEntityId === null ? "no entity target" : `entity ${node.targetEntityId.slice(0, 8)}`;
            rows.push(Object.freeze({ id: node.id, typeId: node.typeId, depth, nextIds: Object.freeze([...node.nextIds]),
                summary: `${node.typeId} · ${target} · ${node.nextIds.length} next` }));
        }
        return Object.freeze(rows);
    }
    finally {
        destroyAuthoredEventProgram(program);
    }
}
