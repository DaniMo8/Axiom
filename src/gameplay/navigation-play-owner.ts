import { createNavigationMesh, createNavigationQuery,
destroyNavigationMesh, destroyNavigationQuery, findNavigationPath, type NavigationMesh, type NavigationQuery } from "../ai/navigation-mesh.ts";
import type { SceneComponentRecord } from "../world/component-schema-registry.ts";
export interface NavigationPlayOwner {
    readonly capabilities: readonly string[];
    readonly closed: boolean;
}
interface State {
    mesh: NavigationMesh | null;
    query: NavigationQuery | null;
    capabilities: readonly string[];
    closed: boolean;
}
const states = new WeakMap<NavigationPlayOwner, State>();
/** AX-PLY-007 */
export function createNavigationPlayOwner(components: readonly SceneComponentRecord[]): NavigationPlayOwner {
    if (!Object.isFrozen(components) || components.some(component => !Object.isFrozen(component)))
        throw new TypeError("Navigation Play source is invalid");
    const surface = components
        .find(component => component.kind === "navigation.surface"), agent = components.find(component => component.kind === "ai.navigation-agent");
    if (surface === undefined || agent === undefined)
        throw new RangeError("Navigation Play dependencies are missing");
    const payload = surface.payload as Record<string, unknown>;
    if (typeof payload["nodes"] !== "string" || typeof payload["edges"] !== "string")
        throw new TypeError("Navigation topology is missing");
    const rawNodes: unknown = JSON.parse(payload["nodes"]), rawEdges: unknown = JSON.parse(payload["edges"]);
    if (!Array.isArray(rawNodes) || rawNodes.length < 2 || rawNodes.length > 4096 || !Array.isArray(rawEdges)
        || rawEdges.length < 1 || rawEdges.length > 16384)
        throw new RangeError("Navigation topology bounds are invalid");
    const nodes = Object.freeze(rawNodes.map(value => {
        if (!Array.isArray(value) || value.length !== 4)
            throw new TypeError("Navigation node is invalid");
        return Object.freeze({ id: value[0], x: value[1], y: value[2], z: value[3], tile: 0, tileGeneration: 1 });
    }));
    const edges = Object.freeze(rawEdges.map(value => {
        if (!Array.isArray(value) || value.length !== 2)
            throw new TypeError("Navigation edge is invalid");
        const source = Number(value[0]), target = Number(value[1]), left = nodes[source], right = nodes[target];
        if (left === undefined || right === undefined)
            throw new RangeError("Navigation edge endpoint is invalid");
        return Object.freeze({ source, target,
            cost: Math.hypot(Number(left.x) - Number(right.x), Number(left.y) - Number(right.y), Number(left.z) - Number(right.z)), offMesh: false });
    }));
    let mesh: NavigationMesh | null = null, query: NavigationQuery | null = null;
    try {
        mesh = createNavigationMesh(nodes, edges, 1);
        query = createNavigationQuery(mesh, nodes.length);
        const output = new Uint32Array(nodes.length), receipt = findNavigationPath(query, String(nodes[0]!.id), String(nodes.at(-1)!.id), nodes.length, output);
        if (receipt.status !== "complete")
            throw new Error("Navigation patrol topology is unreachable");
    }
    catch (error) {
        if (query !== null)
            destroyNavigationQuery(query);
        if (mesh !== null)
            destroyNavigationMesh(mesh);
        throw error;
    }
    const capabilities = Object.freeze(["navigation.patrol",
        "navigation.terrain"]), state: State = { mesh, query, capabilities, closed: false }, owner = Object.freeze(Object.defineProperties({}, {
        capabilities: { enumerable: true, get: () => state.closed ? Object.freeze([]) : state.capabilities },
        closed: { enumerable: true, get: () => state.closed }
    })) as NavigationPlayOwner;
    states.set(owner, state);
    return owner;
}
/** AX-PLY-008 */
export function destroyNavigationPlayOwner(owner: NavigationPlayOwner): void {
    const state = states.get(owner);
    if (state === undefined || !Object.isFrozen(owner))
        throw new TypeError("Navigation Play owner is foreign");
    if (state.closed)
        return;
    destroyNavigationQuery(state.query!);
    destroyNavigationMesh(state.mesh!);
    state.query = null;
    state.mesh = null;
    state.closed = true;
}
