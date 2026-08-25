// Unregistered recovery-safe experiment. This module is not an approved capability.

export type FlowSeverity = "error" | "warning";
export type FlowLoadingPolicy = "blocking" | "stream";
export type FlowRollbackPolicy = "return-to-source" | "stay-on-loading-screen";

export interface FlowCondition {
    readonly dataId: string;
    readonly operator: "equals" | "not-equals";
    readonly value: boolean | number | string;
}

export interface FlowNodeInput {
    readonly sceneId: string;
    readonly name: string;
    readonly start: boolean;
}

export interface FlowRouteInput {
    readonly routeId: string;
    readonly sourceSceneId: string;
    readonly targetSceneId: string;
    readonly label: string;
    readonly conditions: readonly FlowCondition[];
    readonly loading: FlowLoadingPolicy;
    readonly rollback: FlowRollbackPolicy;
}

export interface FlowProblem {
    readonly severity: FlowSeverity;
    readonly resourceId: string;
    readonly message: string;
}

export interface FlowNodeProjection extends FlowNodeInput {
    readonly accessibleName: string;
}

export interface FlowRouteProjection extends FlowRouteInput {
    readonly conditionSummary: string;
    readonly accessibleName: string;
}

export interface GameFlowProjection {
    readonly nodes: readonly FlowNodeProjection[];
    readonly routes: readonly FlowRouteProjection[];
    readonly graphNodeIds: readonly string[];
    readonly listNodeIds: readonly string[];
    readonly problems: readonly FlowProblem[];
}

export interface FlowSimulationStep {
    readonly sceneId: string;
    readonly viaRouteId: string | null;
    readonly outcome: "start" | "transition" | "blocked" | "rollback";
    readonly explanation: string;
}

const ID = /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/u;
const CONTROL = /[\u0000-\u001f\u007f]/u;

function text(value: unknown, maximum: number, label: string): string {
    if (typeof value !== "string" || value.length < 1 || value.length > maximum || CONTROL.test(value))
        throw new RangeError(`${label} is invalid`);
    return value;
}

function stableId(value: unknown, label: string): string {
    if (typeof value !== "string" || !ID.test(value))
        throw new RangeError(`${label} is invalid`);
    return value;
}

function conditionSummary(conditions: readonly FlowCondition[]): string {
    if (!Array.isArray(conditions) || conditions.length > 64)
        throw new RangeError("flow route conditions are invalid");
    if (conditions.length === 0)
        return "Always";
    return conditions.map((condition) => {
        stableId(condition.dataId, "condition Data ID");
        if (condition.operator !== "equals" && condition.operator !== "not-equals")
            throw new RangeError("condition operator is invalid");
        if (!["boolean", "number", "string"].includes(typeof condition.value))
            throw new TypeError("condition value is invalid");
        return `${condition.dataId} ${condition.operator === "equals" ? "is" : "is not"} ${String(condition.value)}`;
    }).join(" and ");
}

/** Pure graph/list projection candidate. It has no authoring or runtime mutation authority. */
export function projectGameFlowWorkspace(nodes: readonly FlowNodeInput[], routes: readonly FlowRouteInput[]): GameFlowProjection {
    if (!Array.isArray(nodes) || nodes.length < 1 || nodes.length > 4096 || !Array.isArray(routes) || routes.length > 4096)
        throw new RangeError("game flow workspace bounds are invalid");
    const checkedNodes = nodes as readonly FlowNodeInput[], checkedRoutes = routes as readonly FlowRouteInput[];
    const nodeIds = new Set<string>(), routeIds = new Set<string>(), problems: FlowProblem[] = [];
    const projectedNodes = checkedNodes.map((node) => {
        const sceneId = stableId(node.sceneId, "Scene ID");
        if (nodeIds.has(sceneId)) throw new RangeError("Scene ID is duplicate");
        nodeIds.add(sceneId);
        const name = text(node.name, 128, "scene name");
        return Object.freeze({ sceneId, name, start: node.start,
            accessibleName: `${name}, Scene ID ${sceneId}${node.start ? ", start scene" : ""}` });
    }).sort((a, b) => a.sceneId < b.sceneId ? -1 : a.sceneId > b.sceneId ? 1 : 0);
    if (projectedNodes.filter((node) => node.start).length !== 1)
        problems.push(Object.freeze({ severity: "error", resourceId: "game-flow", message: "Choose exactly one start scene." }));
    const projectedRoutes = checkedRoutes.map((route) => {
        const routeId = stableId(route.routeId, "Route ID"), sourceSceneId = stableId(route.sourceSceneId, "source Scene ID"),
            targetSceneId = stableId(route.targetSceneId, "target Scene ID");
        if (routeIds.has(routeId)) throw new RangeError("Route ID is duplicate");
        routeIds.add(routeId);
        const label = text(route.label, 128, "route label"), summary = conditionSummary(route.conditions);
        if (route.loading !== "blocking" && route.loading !== "stream") throw new RangeError("loading policy is invalid");
        if (route.rollback !== "return-to-source" && route.rollback !== "stay-on-loading-screen") throw new RangeError("rollback policy is invalid");
        if (!nodeIds.has(sourceSceneId))
            problems.push(Object.freeze({ severity: "error", resourceId: routeId,
                message: `Source Scene ID ${sourceSceneId} does not exist.` }));
        if (!nodeIds.has(targetSceneId))
            problems.push(Object.freeze({ severity: "error", resourceId: routeId,
                message: `Target Scene ID ${targetSceneId} does not exist.` }));
        const conditions = Object.freeze(route.conditions.map((condition: FlowCondition) => Object.freeze({ ...condition })));
        return Object.freeze({ routeId, sourceSceneId, targetSceneId, label, conditions,
            loading: route.loading, rollback: route.rollback, conditionSummary: summary,
            accessibleName: `${label}, Route ID ${routeId}, from ${sourceSceneId} to ${targetSceneId}, `
                + `when ${summary}, ${route.loading} loading, rollback ${route.rollback}` });
    }).sort((a, b) => a.routeId < b.routeId ? -1 : a.routeId > b.routeId ? 1 : 0);
    const listNodeIds = Object.freeze(projectedNodes.map((node) => node.sceneId));
    return Object.freeze({ nodes: Object.freeze(projectedNodes), routes: Object.freeze(projectedRoutes),
        graphNodeIds: listNodeIds, listNodeIds, problems: Object.freeze(problems.sort((a, b) =>
            a.resourceId < b.resourceId ? -1 : a.resourceId > b.resourceId ? 1 : 0)) });
}

function matches(condition: FlowCondition, values: Readonly<Record<string, boolean | number | string>>): boolean {
    const equal = values[condition.dataId] === condition.value;
    return condition.operator === "equals" ? equal : !equal;
}

/** Read-only preview: returns an owned trace and never invokes loading, scene, event, or effect hooks. */
export function simulateGameFlowWithoutEffects(projection: GameFlowProjection,
startSceneId: string, values: Readonly<Record<string, boolean | number | string>>, maximumSteps = 256): readonly FlowSimulationStep[] {
    stableId(startSceneId, "simulation start Scene ID");
    if (!projection.nodes.some((node) => node.sceneId === startSceneId) || !Number.isInteger(maximumSteps) || maximumSteps < 1 || maximumSteps > 4096)
        throw new RangeError("simulation input is invalid");
    const trace: FlowSimulationStep[] = [Object.freeze({ sceneId: startSceneId, viaRouteId: null,
        outcome: "start", explanation: "Preview started without effects." })];
    let current = startSceneId;
    for (let step = 0; step < maximumSteps; step += 1) {
        const candidates = projection.routes.filter((route) => route.sourceSceneId === current),
            route = candidates.find((candidate) => candidate.conditions.every((condition) => matches(condition, values)));
        if (route === undefined) {
            trace.push(Object.freeze({ sceneId: current, viaRouteId: null, outcome: "blocked", explanation: "No route condition matched; no effects ran." }));
            break;
        }
        if (!projection.nodes.some((node) => node.sceneId === route.targetSceneId)) {
            trace.push(Object.freeze({ sceneId: current, viaRouteId: route.routeId, outcome: "rollback",
                explanation: `Target unavailable; preview applies ${route.rollback} policy without loading or effects.` }));
            break;
        }
        current = route.targetSceneId;
        trace.push(Object.freeze({ sceneId: current, viaRouteId: route.routeId, outcome: "transition",
            explanation: `Would use ${route.loading} loading; no effects ran.` }));
    }
    return Object.freeze(trace);
}
