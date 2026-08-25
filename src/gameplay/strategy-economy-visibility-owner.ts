import { advanceGameplayRuntimeFrame, type GameplayRuntimeFrameReceipt } from "../app/runtime-gameplay-coordinator.ts";
import { enqueueProductionJob, type ProductionDefinition, type ProductionQueueState } from "./resource-production-queue.ts";
import { projectMinimapContacts, type MinimapProjectedContact } from "../render/fog-minimap-projection.ts";
export interface StrategyPresentationSnapshot {
    readonly resourceAmount: number;
    readonly queuedJobs: number;
    readonly visibleCells: number;
    readonly minimap: readonly MinimapProjectedContact[];
}
export interface StrategyEconomyVisibilityOwner {
    readonly capabilities: readonly string[];
    readonly closed: boolean;
    readonly enqueue: (definition: ProductionDefinition, producerId: string, jobId: string, tick: number) => boolean;
    readonly frame: (tick: number) => GameplayRuntimeFrameReceipt;
    readonly snapshot: () => StrategyPresentationSnapshot;
}
interface State {
    production: ProductionQueueState;
    fog: readonly number[];
    latest: GameplayRuntimeFrameReceipt | null;
    closed: boolean;
}
const states = new WeakMap<StrategyEconomyVisibilityOwner, State>(), resourceId = "81000000000000000000000000000001";
/** AX-PLY-015 */
export function createStrategyEconomyVisibilityOwner(componentTypes: readonly string[]): StrategyEconomyVisibilityOwner {
    if (!Object.isFrozen(componentTypes) || !["game-data.resource-owner", "strategy.production", "ui.fog-map", "ui.hud", "ui.minimap"]
        .every(kind => componentTypes.includes(kind)))
        throw new RangeError("Strategy economy/visibility dependencies are missing");
    const state: State = { production: Object.freeze({ revision: 0, resources: Object.freeze([Object.freeze({ resourceId, amount: 1000 })]),
            jobs: Object.freeze([]) }), fog: Object.freeze(Array<number>(256).fill(0)), latest: null, closed: false };
    let facade: StrategyEconomyVisibilityOwner;
    const requireLive = () => {
        if (state.closed)
            throw new TypeError("Strategy economy/visibility owner is closed");
    };
    const enqueue = (definition: ProductionDefinition, producerId: string, jobId: string, tick: number) => {
        requireLive();
        const receipt = enqueueProductionJob(state.production, definition, producerId, jobId, tick, 256);
        if (receipt.accepted)
            state.production = receipt.state;
        return receipt.accepted;
    };
    const frame = (tick: number) => {
        requireLive();
        const receipt = advanceGameplayRuntimeFrame(Object.freeze({ productionState: state.production,
            tick, completionBudget: 64, producerTransforms:
            Object.freeze([Object.freeze({ producerEntityId: "83000000000000000000000000000003", position: Object.freeze([0, 0, 0] as const) })]),
            existingEntityIds: Object.freeze([]), navigationDispatch: null,
            deltaSeconds: 0, movementSpeed: 1, arrivalRadius: .1, fogWidth: 16, fogHeight: 16,
            fogBounds: Object.freeze({ minimumX: -100, minimumZ: -100, maximumX: 100, maximumZ: 100 }), priorFogCells: state.fog,
            fogObservers: Object.freeze([Object.freeze({ entityId: "82000000000000000000000000000001", x: 0, z: 0, radius: 30 })]),
            selectedEntities: 0 }));
        state.production = receipt.productionState;
        state.fog = receipt.fog.cells;
        state.latest = receipt;
        return receipt;
    };
    const snapshot = () => {
        requireLive();
        if (state.latest === null)
            throw new Error("Strategy presentation has no frame");
        const minimap = projectMinimapContacts(state.latest.fog, Object.freeze([Object.freeze({
                entityId: "82000000000000000000000000000001", x: 0, z: 0, kind: "unit", alwaysVisible: false
            })]));
        return Object.freeze({ resourceAmount: state.production.resources[0]!.amount, queuedJobs: state.production.jobs.length,
            visibleCells: state.latest.fog.visibleCount, minimap });
    };
    facade = Object.freeze(Object.defineProperties({}, { capabilities: { enumerable: true, value: Object.freeze(["strategy.production",
                "strategy.resources", "ui.fog-of-war", "ui.hud", "ui.minimap"]) }, closed: { enumerable: true, get: () => state.closed },
        enqueue: { enumerable: true, value: enqueue }, frame: { enumerable: true, value: frame },
        snapshot: { enumerable: true, value: snapshot } })) as StrategyEconomyVisibilityOwner;
    states.set(facade, state);
    return facade;
}
/** AX-PLY-016 */
export function destroyStrategyEconomyVisibilityOwner(owner: StrategyEconomyVisibilityOwner): void {
    const state = states.get(owner);
    if (state === undefined || !Object.isFrozen(owner))
        throw new TypeError("Strategy economy/visibility owner is foreign");
    state.closed = true;
}
