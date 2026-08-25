export interface DynamicTreeControlResult {
    readonly count: number;
    readonly identical: boolean;
    readonly rotations: boolean;
    readonly height: number;
    readonly nodeVisits: number;
    readonly leafVisits: number;
    readonly matches: boolean;
    readonly buildMilliseconds: number;
    readonly queryMilliseconds: number;
}
interface Node {
    minX: number;
    minY: number;
    minZ: number;
    maxX: number;
    maxY: number;
    maxZ: number;
    parent: number;
    left: number;
    right: number;
    height: number;
    entity: number;
}
function area(node: Node): number {
    const x = node.maxX - node.minX, y = node.maxY - node.minY, z = node.maxZ - node.minZ;
    return 2 * (x * y + y * z + z * x);
}
function combinedArea(left: Node, right: Node): number {
    const x = Math.max(left.maxX, right.maxX) - Math.min(left.minX, right.minX);
    const y = Math.max(left.maxY, right.maxY) - Math.min(left.minY, right.minY);
    const z = Math.max(left.maxZ, right.maxZ) - Math.min(left.minZ, right.minZ);
    return 2 * (x * y + y * z + z * x);
}
function refit(nodes: Node[], index: number): void {
    const node = nodes[index]!, left = nodes[node.left]!, right = nodes[node.right]!;
    node.minX = Math.min(left.minX, right.minX);
    node.minY = Math.min(left.minY, right.minY);
    node.minZ = Math.min(left.minZ, right.minZ);
    node.maxX = Math.max(left.maxX, right.maxX);
    node.maxY = Math.max(left.maxY, right.maxY);
    node.maxZ = Math.max(left.maxZ, right.maxZ);
    node.height = 1 + Math.max(left.height, right.height);
}
function overlaps(node: Node, query: readonly number[]): boolean {
    return node.maxX >= query[0]! && node.minX <= query[3]! && node.maxY >= query[1]!
        && node.minY <= query[4]! && node.maxZ >= query[2]! && node.minZ <= query[5]!;
}
function balance(nodes: Node[], index: number, root: {
    value: number;
}): number {
    const a = nodes[index]!;
    if (a.left < 0 || a.height < 2)
        return index;
    const bIndex = a.left, cIndex = a.right, b = nodes[bIndex]!, c = nodes[cIndex]!, difference = c.height - b.height;
    if (difference > 1) {
        const fIndex = c.left, gIndex = c.right, f = nodes[fIndex]!, g = nodes[gIndex]!, formerParent = a.parent;
        c.left = index;
        c.parent = formerParent;
        a.parent = cIndex;
        if (formerParent < 0)
            root.value = cIndex;
        else if (nodes[formerParent]!.left === index)
            nodes[formerParent]!.left = cIndex;
        else
            nodes[formerParent]!.right = cIndex;
        if (f.height > g.height) {
            c.right = fIndex;
            a.right = gIndex;
            f.parent = cIndex;
            g.parent = index;
        }
        else {
            c.right = gIndex;
            a.right = fIndex;
            g.parent = cIndex;
            f.parent = index;
        }
        refit(nodes, index);
        refit(nodes, cIndex);
        return cIndex;
    }
    if (difference < -1) {
        const dIndex = b.left, eIndex = b.right, d = nodes[dIndex]!, e = nodes[eIndex]!, formerParent = a.parent;
        b.left = index;
        b.parent = formerParent;
        a.parent = bIndex;
        if (formerParent < 0)
            root.value = bIndex;
        else if (nodes[formerParent]!.left === index)
            nodes[formerParent]!.left = bIndex;
        else
            nodes[formerParent]!.right = bIndex;
        if (d.height > e.height) {
            b.right = dIndex;
            a.left = eIndex;
            d.parent = bIndex;
            e.parent = index;
        }
        else {
            b.right = eIndex;
            a.left = dIndex;
            e.parent = bIndex;
            d.parent = index;
        }
        refit(nodes, index);
        refit(nodes, bIndex);
        return bIndex;
    }
    return index;
}
/** Research-only unbalanced SAH control; never production-imported. */
export function runDynamicAabbTreeControl(count: number, identical: boolean, rotations = false): DynamicTreeControlResult {
    if (!Number.isInteger(count) || count < 1 || count > 100000 || typeof identical !== "boolean" || typeof rotations !== "boolean")
        throw new RangeError("dynamic tree control inputs are invalid");
    const nodes: Node[] = [];
    const rootOwner = { value: -1 };
    let started = performance.now();
    for (let entity = 0; entity < count; entity += 1) {
        const x = identical ? 0 : entity % 317, z = identical ? 0 : Math.floor(entity / 317);
        const leaf: Node = { minX: x, minY: 0, minZ: z, maxX: x + 1, maxY: 1, maxZ: z + 1,
            parent: -1, left: -1, right: -1, height: 0, entity };
        const leafIndex = nodes.push(leaf) - 1;
        if (rootOwner.value < 0) {
            rootOwner.value = leafIndex;
            continue;
        }
        let sibling = rootOwner.value;
        while (nodes[sibling]!.left >= 0) {
            const current = nodes[sibling]!, left = current.left, right = current.right;
            const leftCost = combinedArea(nodes[left]!, leaf) - area(nodes[left]!);
            const rightCost = combinedArea(nodes[right]!, leaf) - area(nodes[right]!);
            sibling = leftCost < rightCost || leftCost === rightCost && left < right ? left : right;
        }
        const oldParent = nodes[sibling]!.parent, parent: Node = { ...leaf, parent: oldParent, left: sibling,
            right: leafIndex, height: 1, entity: -1 };
        const parentIndex = nodes.push(parent) - 1;
        nodes[sibling]!.parent = parentIndex;
        leaf.parent = parentIndex;
        refit(nodes, parentIndex);
        if (oldParent < 0)
            rootOwner.value = parentIndex;
        else {
            const owner = nodes[oldParent]!;
            if (owner.left === sibling)
                owner.left = parentIndex;
            else
                owner.right = parentIndex;
        }
        for (let cursor = oldParent; cursor >= 0;) {
            const balanced = rotations ? balance(nodes, cursor, rootOwner) : cursor;
            refit(nodes, balanced);
            cursor = nodes[balanced]!.parent;
        }
    }
    const buildMilliseconds = performance.now() - started, query = [122.5, -.5, 72.5, 143.5, 1.5, 93.5];
    const brute: number[] = [];
    for (let entity = 0; entity < count; entity += 1) {
        const x = identical ? 0 : entity % 317, z = identical ? 0 : Math.floor(entity / 317);
        if (x + 1 >= query[0]! && x <= query[3]! && z + 1 >= query[2]! && z <= query[5]!)
            brute.push(entity);
    }
    const found: number[] = [], stack = [rootOwner.value];
    let nodeVisits = 0, leafVisits = 0;
    started = performance.now();
    while (stack.length > 0) {
        const index = stack.pop()!, node = nodes[index]!;
        nodeVisits += 1;
        if (!overlaps(node, query))
            continue;
        if (node.left < 0) {
            leafVisits += 1;
            found.push(node.entity);
        }
        else {
            stack.push(node.right, node.left);
        }
    }
    found.sort((left, right) => left - right);
    const queryMilliseconds = performance.now() - started;
    return Object.freeze({ count, identical, rotations, height: nodes[rootOwner.value]!.height, nodeVisits, leafVisits,
        matches: brute.length === found.length && brute.every((value, index) => value === found[index]),
        buildMilliseconds, queryMilliseconds });
}
