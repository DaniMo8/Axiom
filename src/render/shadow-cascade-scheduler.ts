export interface ShadowCascadeScheduler {
    readonly cascadeCount: number;
    readonly generation: number;
    readonly byteLength: number;
    readonly closed: boolean;
}
interface State {
    maximumAges: Uint8Array | null;
    ages: Uint8Array | null;
    errors: Float32Array | null;
    stage: Uint8Array | null;
    threshold: number;
    generation: number;
    updateCount: number;
    maximumLatency: number;
    maximumError: number;
    initialized: boolean;
    closed: boolean;
}
const states = new WeakMap<ShadowCascadeScheduler, State>();
function requireScheduler(owner: ShadowCascadeScheduler): State {
    const state = states.get(owner);
    if (state === undefined || state.closed
        || state.maximumAges === null || state.ages === null || state.errors === null || state.stage === null || !Object.isFrozen(owner))
        throw new TypeError("shadow cascade scheduler is closed or foreign");
    return state;
}
/** AX-SHD-001 */
export function createShadowCascadeScheduler(maximumAges: readonly number[], thresholdPixels: number): ShadowCascadeScheduler {
    if (!Array.isArray(maximumAges) || !Object.isFrozen(maximumAges) || maximumAges.length < 1 || maximumAges.length > 4
        || maximumAges.some((age, index) => !Number.isInteger(age) || age < 1 || age > 255 || index === 0 && age !== 1)
        || !Number.isFinite(thresholdPixels) || thresholdPixels <= 0 || thresholdPixels > 8)
        throw new RangeError("shadow cascade definition is invalid");
    const count = maximumAges
        .length, maxima = Uint8Array.from(maximumAges), ages = new Uint8Array(count), errors = new Float32Array(count), stage = new Uint8Array(count);
    let state: State;
    const owner = Object.freeze({ cascadeCount: count, get generation() { return state.generation; }, get byteLength() {
            return state.closed ? 0
                : maxima.byteLength + ages.byteLength + errors.byteLength + stage.byteLength;
        }, get closed() { return state.closed; } }) as ShadowCascadeScheduler;
    state = { maximumAges: maxima, ages, errors, stage, threshold: thresholdPixels, generation: 0, updateCount: 0,
        maximumLatency: 0, maximumError: 0, initialized: false, closed: false };
    states.set(owner, state);
    return owner;
}
/** AX-SHD-002 */
export function scheduleShadowCascadeUpdates(owner: ShadowCascadeScheduler, projectedChanges: readonly number[], output: Uint8Array): number {
    const state = requireScheduler(owner);
    if (!Array.isArray(projectedChanges) || !Object.isFrozen(projectedChanges)
        || projectedChanges.length !== owner.cascadeCount || projectedChanges.some(value => !Number.isFinite(value) || value < 0 || value > 1000)
        || !(output instanceof Uint8Array) || output.length !== owner.cascadeCount)
        throw new RangeError("shadow cascade service is invalid");
    let updates = 0;
    for (let cascade = 0; cascade < owner.cascadeCount; cascade += 1) {
        const error = state.errors![cascade]! + projectedChanges[cascade]!, age
        = state.ages![cascade]! + 1, update = !state.initialized || cascade === 0 || age >= state.maximumAges![cascade]! || error >= state.threshold;
        state.stage![cascade] = update ? 1 : 0;
        if (update)
            updates += 1;
    }
    output.set(state.stage!);
    for (let cascade = 0; cascade < owner.cascadeCount; cascade += 1) {
        const error = state.errors![cascade]! + projectedChanges[cascade]!, age = state.ages![cascade]! + 1;
        if (state.stage![cascade] === 1) {
            state.maximumLatency = Math.max(state.maximumLatency, age - 1);
            state.maximumError = Math.max(state.maximumError, error);
            state.ages![cascade] = 0;
            state.errors![cascade] = 0;
        }
        else {
            state.ages![cascade] = age;
            state.errors![cascade] = Math.fround(error);
        }
    }
    state.initialized = true;
    state.updateCount += updates;
    state.generation += 1;
    return updates;
}
/** AX-SHD-003 */
export function resetShadowCascadeScheduler(owner: ShadowCascadeScheduler): void {
    const state = requireScheduler(owner);
    state.ages!.fill(0);
    state.errors!.fill(0);
    state.stage!.fill(0);
    state.initialized = false;
    state.generation += 1;
}
/** AX-SHD-004 */
export function readShadowCascadeSnapshot(owner: ShadowCascadeScheduler) {
    const state = requireScheduler(owner);
    return Object.freeze({
        cascadeCount: owner.cascadeCount, generation: state.generation, updateCount: state.updateCount,
        maximumLatency: state.maximumLatency, maximumErrorPixels: state.maximumError, byteLength: owner.byteLength
    });
}
/** AX-SHD-005 */
export function destroyShadowCascadeScheduler(owner: ShadowCascadeScheduler): void {
    const state = states.get(owner);
    if (state === undefined || !Object.isFrozen(owner))
        throw new TypeError("shadow cascade scheduler is foreign");
    if (state.closed)
        return;
    state.maximumAges = null;
    state.ages = null;
    state.errors = null;
    state.stage = null;
    state.closed = true;
}
