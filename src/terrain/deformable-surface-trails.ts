export interface SurfaceTrailSettings {
    readonly maximumSamples: number;
    readonly minimumSpacing: number;
    readonly lifetimeSeconds: number;
    readonly width: number;
    readonly depth: number;
}
export interface SurfaceTrailSample {
    readonly id: number;
    readonly position: readonly [
        number,
        number,
        number
    ];
    readonly width: number;
    readonly depth: number;
    readonly ageSeconds: number;
}
export interface DeformableSurfaceTrails {
    readonly closed: boolean;
    readonly sampleCount: number;
    readonly generation: number;
}
interface State {
    settings: SurfaceTrailSettings;
    samples: SurfaceTrailSample[];
    nextId: number;
    generation: number;
    closed: boolean;
}
const states = new WeakMap<DeformableSurfaceTrails, State>();
function requireOwner(owner: DeformableSurfaceTrails): State {
    const state = states.get(owner);
    if (state === undefined || state.closed
        || !Object.isFrozen(owner))
        throw new TypeError("deformable surface trails are closed or foreign");
    return state;
}
/** AX-SRF-001 */
export function createDeformableSurfaceTrails(settings: SurfaceTrailSettings): DeformableSurfaceTrails {
    if (!Object.isFrozen(settings) || !Number.isSafeInteger(settings.maximumSamples) || settings.maximumSamples < 2
        || settings.maximumSamples > 1000000 || !Number.isFinite(settings.minimumSpacing) || settings.minimumSpacing <= 0
        || !Number.isFinite(settings.lifetimeSeconds) || settings.lifetimeSeconds <= 0 || !Number.isFinite(settings.width)
        || settings.width <= 0 || !Number.isFinite(settings.depth) || settings.depth <= 0)
        throw new RangeError("surface trail settings are invalid");
    const state: State = { settings: Object.freeze({ ...settings }), samples: [], nextId: 1, generation: 0, closed: false };
    const owner = Object.freeze(Object.defineProperties({}, { closed: { enumerable: true, get: () => state.closed }, sampleCount: {
            enumerable: true, get: () => state.samples.length
        }, generation: { enumerable: true, get: () => state.generation } })) as DeformableSurfaceTrails;
    states.set(owner, state);
    return owner;
}
/** AX-SRF-002 */
export function stampSurfaceTrail(owner: DeformableSurfaceTrails, position: readonly [
    number,
    number,
    number
], pressure = 1): SurfaceTrailSample | null {
    const state = requireOwner(owner);
    if (position.length !== 3
        || !position.every(value => Number.isFinite(value) && Math.abs(value) <= 1e7)
        || !Number.isFinite(pressure) || pressure < 0 || pressure > 1)
        throw new RangeError("surface trail stamp is invalid");
    const prior = state.samples.at(-1);
    if (prior !== undefined && Math.hypot(position[0] - prior.position[0], position[1] - prior.position[1], position[2] - prior.position[2])
        < state.settings.minimumSpacing)
        return null;
    const sample = Object.freeze({ id: state.nextId++, position: Object.freeze([...position]) as readonly [
            number,
            number,
            number
        ],
        width: state.settings.width, depth: state.settings.depth * pressure, ageSeconds: 0 });
    state.samples.push(sample);
    if (state.samples.length > state.settings.maximumSamples)
        state.samples.splice(0, state.samples.length - state.settings.maximumSamples);
    state.generation += 1;
    return sample;
}
/** AX-SRF-003 */
export function stepSurfaceTrails(owner: DeformableSurfaceTrails, deltaSeconds: number): readonly SurfaceTrailSample[] {
    const state = requireOwner(owner);
    if (!Number.isFinite(deltaSeconds) || deltaSeconds < 0 || deltaSeconds > 10)
        throw new RangeError("surface trail delta is invalid");
    let changed = false;
    const samples: SurfaceTrailSample[] = [];
    for (const sample of state.samples) {
        const ageSeconds = sample.ageSeconds + deltaSeconds;
        if (ageSeconds < state.settings.lifetimeSeconds)
            samples.push(Object.freeze({ ...sample, ageSeconds }));
        else
            changed = true;
    }
    if (deltaSeconds > 0 && samples.length > 0)
        changed = true;
    state.samples = samples;
    if (changed)
        state.generation += 1;
    return Object.freeze([...samples]);
}
/** AX-SRF-004 */
export function readSurfaceTrails(owner: DeformableSurfaceTrails): readonly SurfaceTrailSample[] { return Object.freeze([...requireOwner(owner).samples]); }
/** AX-SRF-005 */
export function clearSurfaceTrails(owner: DeformableSurfaceTrails): void {
    const state = requireOwner(owner);
    if (state.samples.length > 0) {
        state.samples = [];
        state.generation += 1;
    }
}
/** AX-SRF-006 */
export function destroyDeformableSurfaceTrails(owner: DeformableSurfaceTrails): void {
    const state = states.get(owner);
    if (state === undefined || !Object.isFrozen(owner))
        throw new TypeError("deformable surface trails are foreign");
    state.samples = [];
    state.closed = true;
}
