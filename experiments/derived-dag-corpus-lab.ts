export interface DerivedEdge {
    readonly from: number;
    readonly to: number;
}
export interface DerivedDagCorpusResult {
    readonly randomizedNodes: number;
    readonly randomizedEdges: number;
    readonly randomizedExact: boolean;
    readonly deepChainExact: boolean;
    readonly diamondExact: boolean;
    readonly fanOutExact: boolean;
    readonly reorderExact: boolean;
    readonly exactCyclePath: string;
}
function validateNode(node: number, nodeCount: number): void {
    if (!Number.isSafeInteger(node) || node < 0 || node >= nodeCount)
        throw new RangeError("edge node");
}
export function compileDerivedOrder(nodeCount: number, edges: readonly DerivedEdge[]): Int32Array {
    if (!Number.isSafeInteger(nodeCount) || nodeCount < 1 || nodeCount > 100000)
        throw new RangeError("nodeCount");
    if (edges.length > 1000000)
        throw new RangeError("edgeCount");
    const outgoing: number[][] = Array.from({ length: nodeCount }, () => []);
    const indegree = new Int32Array(nodeCount);
    const seen = new Set<string>();
    for (const edge of edges) {
        validateNode(edge.from, nodeCount);
        validateNode(edge.to, nodeCount);
        const key = `${edge.from}:${edge.to}`;
        if (seen.has(key))
            throw new Error("duplicate edge");
        seen.add(key);
        outgoing[edge.from]!.push(edge.to);
        indegree[edge.to] += 1;
    }
    for (const targets of outgoing)
        targets.sort((left, right) => left - right);
    const ready: number[] = [];
    for (let node = 0; node < nodeCount; node += 1)
        if (indegree[node] === 0)
            ready.push(node);
    const order = new Int32Array(nodeCount);
    let written = 0;
    while (ready.length > 0) {
        const node = ready.shift()!;
        order[written++] = node;
        for (const target of outgoing[node]!) {
            indegree[target] -= 1;
            if (indegree[target] === 0) {
                let index = 0;
                while (index < ready.length && ready[index]! < target)
                    index += 1;
                ready.splice(index, 0, target);
            }
        }
    }
    if (written === nodeCount)
        return order;
    const color = new Uint8Array(nodeCount);
    const position = new Int32Array(nodeCount);
    position.fill(-1);
    for (let start = 0; start < nodeCount; start += 1) {
        if (color[start] !== 0)
            continue;
        const stack: number[] = [start];
        const nextEdge: number[] = [0];
        color[start] = 1;
        position[start] = 0;
        while (stack.length > 0) {
            const top = stack.length - 1;
            const node = stack[top]!;
            const targets = outgoing[node]!;
            const edgeIndex = nextEdge[top]!;
            if (edgeIndex >= targets.length) {
                color[node] = 2;
                position[node] = -1;
                stack.pop();
                nextEdge.pop();
                continue;
            }
            nextEdge[top] = edgeIndex + 1;
            const target = targets[edgeIndex]!;
            if (color[target] === 1) {
                throw new Error(`cycle:${[...stack.slice(position[target]!), target].join(">")}`);
            }
            if (color[target] === 0) {
                color[target] = 1;
                position[target] = stack.length;
                stack.push(target);
                nextEdge.push(0);
            }
        }
    }
    throw new Error("cycle:unknown");
}
function evaluate(nodeCount: number, edges: readonly DerivedEdge[]): Float64Array {
    const order = compileDerivedOrder(nodeCount, edges);
    const incoming: number[][] = Array.from({ length: nodeCount }, () => []);
    for (const edge of edges)
        incoming[edge.to]!.push(edge.from);
    const values = new Float64Array(nodeCount);
    for (const node of order) {
        let value = node % 11;
        for (const source of incoming[node]!)
            value += values[source]! * 0.125;
        values[node] = value;
    }
    return values;
}
function exactFor(nodeCount: number, edges: readonly DerivedEdge[]): boolean {
    const forward = evaluate(nodeCount, edges);
    const reordered = evaluate(nodeCount, [...edges].reverse());
    return forward.every((value, index) => Object.is(value, reordered[index]));
}
export function measureDerivedDagCorpus(randomizedNodes = 2048): DerivedDagCorpusResult {
    if (!Number.isSafeInteger(randomizedNodes) || randomizedNodes < 16 || randomizedNodes > 10000) {
        throw new RangeError("randomizedNodes");
    }
    const randomEdges: DerivedEdge[] = [];
    for (let node = 1; node < randomizedNodes; node += 1) {
        randomEdges.push({ from: (Math.imul(node, 1103515245) >>> 0) % node, to: node });
        if (node > 3 && node % 3 === 0)
            randomEdges.push({ from: node >>> 2, to: node });
    }
    const chain = Array.from({ length: 1023 }, (_, from) => ({ from, to: from + 1 }));
    const diamond = [{ from: 0, to: 1 }, { from: 0, to: 2 }, { from: 1, to: 3 }, { from: 2, to: 3 }];
    const fanOut = Array.from({ length: 4095 }, (_, index) => ({ from: 0, to: index + 1 }));
    let exactCyclePath = "";
    try {
        compileDerivedOrder(4, [{ from: 0, to: 1 }, { from: 1, to: 2 }, { from: 2, to: 1 }]);
    }
    catch (error) {
        exactCyclePath = error instanceof Error ? error.message : String(error);
    }
    return Object.freeze({
        randomizedNodes,
        randomizedEdges: randomEdges.length,
        randomizedExact: exactFor(randomizedNodes, randomEdges),
        deepChainExact: exactFor(1024, chain),
        diamondExact: exactFor(4, diamond),
        fanOutExact: exactFor(4096, fanOut),
        reorderExact: exactFor(randomizedNodes, randomEdges),
        exactCyclePath
    });
}
