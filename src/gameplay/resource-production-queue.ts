export interface ResourceAmount {
    readonly resourceId: string;
    readonly amount: number;
}
export interface ProductionDefinition {
    readonly id: string;
    readonly outputAssetId: string;
    readonly durationTicks: number;
    readonly costs: readonly ResourceAmount[];
}
export interface ProductionJob {
    readonly id: string;
    readonly definitionId: string;
    readonly producerEntityId: string;
    readonly outputAssetId: string;
    readonly startTick: number;
    readonly completeTick: number;
}
export interface ProductionQueueState {
    readonly revision: number;
    readonly resources: readonly ResourceAmount[];
    readonly jobs: readonly ProductionJob[];
}
export type ProductionEnqueueDiagnostic = "duplicate-job" | "insufficient-resource" | "queue-capacity";
export interface ProductionEnqueueReceipt {
    readonly accepted: boolean;
    readonly diagnostic: ProductionEnqueueDiagnostic | null;
    readonly state: ProductionQueueState;
}
export interface ProductionCompletion {
    readonly jobId: string;
    readonly producerEntityId: string;
    readonly outputAssetId: string;
}
export interface ProductionAdvanceReceipt {
    readonly state: ProductionQueueState;
    readonly completions: readonly ProductionCompletion[];
    readonly deferredCount: number;
}
const ID = /^[0-9a-f]{32}$/u;
function exact(value: unknown, keys: readonly string[]): value is Record<string, unknown> {
    return typeof value === "object" && value !== null && !Array.isArray(value) && Object.isFrozen(value)
        && Reflect.ownKeys(value).length === keys.length && Reflect.ownKeys(value).every(key => typeof key === "string" && keys.includes(key));
}
function array(value: unknown, minimum: number, maximum: number): value is readonly unknown[] {
    return Array.isArray(value) && Object.isFrozen(value) && value.length >= minimum && value.length <= maximum
        && Reflect.ownKeys(value).length === value.length + 1;
}
function validateAmounts(values: readonly ResourceAmount[]): void {
    let prior = "";
    for (const unknownValue of values) {
        if (!exact(unknownValue, ["resourceId", "amount"]))
            throw new TypeError("resource amount is invalid");
        const value = unknownValue as unknown as ResourceAmount;
        if (!ID.test(value.resourceId) || value.resourceId <= prior || !Number.isSafeInteger(value.amount) || value.amount < 0)
            throw new RangeError("resource ledger is non-canonical");
        prior = value.resourceId;
    }
}
function validateState(state: ProductionQueueState): void {
    if (!exact(state, ["revision", "resources", "jobs"]) || !Number.isSafeInteger(state.revision) || state.revision < 0
        || !array(state.resources, 1, 4096) || !array(state.jobs, 0, 65535))
        throw new RangeError("production state is invalid");
    validateAmounts(state.resources);
    let priorTick = -1, priorId = "", ids = new Set<string>();
    for (const unknownJob of state.jobs) {
        if (!exact(unknownJob, ["id", "definitionId", "producerEntityId", "outputAssetId", "startTick", "completeTick"]))
            throw new TypeError("production job is invalid");
        const job = unknownJob as unknown as ProductionJob;
        if (![job.id, job.definitionId, job.producerEntityId, job.outputAssetId].every(value => ID.test(value))
            || ids.has(job.id) || !Number.isSafeInteger(job.startTick) || job.startTick < 0 || !Number.isSafeInteger(job.completeTick)
            || job.completeTick <= job.startTick || job.completeTick < priorTick || job.completeTick === priorTick && job.id <= priorId)
            throw new RangeError("production queue is non-canonical");
        ids.add(job.id);
        priorTick = job.completeTick;
        priorId = job.id;
    }
}
function ownState(state: ProductionQueueState, revision = state.revision): ProductionQueueState {
    return Object.freeze({ revision, resources: Object.freeze(state.resources.map(value => Object.freeze({ ...value }))),
        jobs: Object.freeze(state.jobs.map(value => Object.freeze({ ...value }))) });
}
function rejected(state: ProductionQueueState, diagnostic: ProductionEnqueueDiagnostic): ProductionEnqueueReceipt {
    return Object.freeze({ accepted: false, diagnostic, state: ownState(state) });
}
/** AX-ECO-001 */
export function enqueueProductionJob(state: ProductionQueueState,
definition: ProductionDefinition, producerEntityId: string, jobId: string, startTick: number, queueCapacity: number): ProductionEnqueueReceipt {
    validateState(state);
    if (!exact(definition, ["id", "outputAssetId", "durationTicks", "costs"]) || !ID.test(definition.id)
        || !ID.test(definition.outputAssetId) || !array(definition.costs, 1, 256) || !Number.isSafeInteger(definition.durationTicks)
        || definition.durationTicks < 1 || definition.durationTicks > 0xffffffff || !ID.test(producerEntityId) || !ID.test(jobId)
        || !Number.isSafeInteger(startTick) || startTick < 0 || !Number.isSafeInteger(queueCapacity)
        || queueCapacity < 1 || queueCapacity > 65535)
        throw new RangeError("production enqueue input is invalid");
    validateAmounts(definition.costs);
    if (definition.costs.some(cost => cost.amount === 0))
        throw new RangeError("production costs must be positive");
    const completeTick = startTick + definition.durationTicks;
    if (!Number.isSafeInteger(completeTick))
        throw new RangeError("production completion tick overflowed");
    if (state.jobs.length >= queueCapacity)
        return rejected(state, "queue-capacity");
    if (state.jobs.some(job => job.id === jobId))
        return rejected(state, "duplicate-job");
    const resources = new Map(state.resources.map(value => [value.resourceId, value.amount]));
    for (const cost of definition.costs)
        if ((resources.get(cost.resourceId) ?? 0) < cost.amount)
            return rejected(state, "insufficient-resource");
    for (const cost of definition.costs)
        resources.set(cost.resourceId, resources.get(cost.resourceId)! - cost.amount);
    const nextResources = Object.freeze([...resources].sort(([left], [right]) => left.localeCompare(right))
        .map(([resourceId, amount]) => Object.freeze({ resourceId, amount })));
    const job = Object.freeze({ id: jobId, definitionId: definition.id, producerEntityId, outputAssetId: definition.outputAssetId,
        startTick, completeTick }), jobs = Object.freeze([...state.jobs, job].sort((left, right) => left.completeTick - right.completeTick
        || left.id.localeCompare(right.id)));
    const next = Object.freeze({ revision: state.revision + 1, resources: nextResources, jobs });
    return Object.freeze({ accepted: true, diagnostic: null, state: next });
}
/** AX-ECO-002 */
export function advanceProductionQueue(state: ProductionQueueState, tick: number, completionBudget: number): ProductionAdvanceReceipt {
    validateState(state);
    if (!Number.isSafeInteger(tick) || tick < 0 || !Number.isSafeInteger(completionBudget)
        || completionBudget < 1 || completionBudget > 65535)
        throw new RangeError("production advance input is invalid");
    const due = state.jobs.filter(job => job.completeTick <= tick), count = Math.min(due.length, completionBudget), completed
    = due.slice(0, count), completeIds = new Set(completed.map(job => job.id)), remaining = state.jobs.filter(job => !completeIds.has(job.id));
    const next = ownState(Object
        .freeze({ revision: state.revision, resources: state.resources, jobs: Object.freeze(remaining) }), state.revision + (count > 0 ? 1 : 0));
    const completions = Object.freeze(completed.map(job => Object.freeze({ jobId: job.id, producerEntityId: job.producerEntityId,
        outputAssetId: job.outputAssetId })));
    return Object.freeze({ state: next, completions, deferredCount: due.length - count });
}
