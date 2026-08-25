export interface CameraShotDefinition {
    readonly id: string;
    readonly name: string;
    readonly lens: Readonly<{
        focalLengthMm: number;
        sensorWidthMm: number;
        aperture: number;
        focusDistance: number;
        exposureEv: number;
        safeFrame: number;
    }>;
    readonly transition: Readonly<{
        kind: "cut" | "linear" | "ease";
        durationSeconds: number;
    }>;
    readonly shake: Readonly<{
        translationAmplitude: number;
        rotationAmplitude: number;
        frequencyHz: number;
    }>;
    readonly rail: readonly (readonly [
        number,
        number,
        number
    ])[];
}
export interface CameraShotAuthority {
    readonly shotCount: number;
    readonly pointCount: number;
    readonly byteLength: number;
    readonly closed: boolean;
}
export interface CameraShotSample {
    readonly position: readonly [
        number,
        number,
        number
    ];
    readonly verticalFovRadians: number;
    readonly exposureEv: number;
    readonly safeFrame: number;
    readonly transitionWeight: number;
}
interface State {
    shots: readonly CameraShotDefinition[];
    points: number;
    bytes: number;
    closed: boolean;
}
const states = new WeakMap<CameraShotAuthority, State>(), id = /^[0-9a-f]{32}$/u;
function requireAuthority(owner: CameraShotAuthority): State {
    const state = states.get(owner);
    if (state === undefined || state.closed || !Object.isFrozen(owner))
        throw new TypeError("camera shot authority is unavailable");
    return state;
}
/** AX-CAM-007 */
export function compileCameraShots(definitions: readonly CameraShotDefinition[]): CameraShotAuthority {
    if (!Array.isArray(definitions) || !Object.isFrozen(definitions) || definitions.length < 1 || definitions.length > 4096)
        throw new RangeError("camera shot definitions are invalid");
    const ids = new Set<string>();
    let points = 0;
    const shots = Object.freeze(definitions.map(definition => {
        if (!Object.isFrozen(definition) || !id.test(definition.id) || ids.has(definition.id)
            || typeof definition.name !== "string" || definition.name.length < 1 || definition.name.length > 256
            || !Object.isFrozen(definition.lens) || !Object.isFrozen(definition.transition) || !Object.isFrozen(definition.shake)
            || !Array.isArray(definition.rail) || !Object.isFrozen(definition.rail) || definition.rail.length < 1
            || definition.rail.length > 4096)
            throw new RangeError("camera shot definition is invalid");
        ids.add(definition.id);
        points += definition.rail.length;
        const lens = definition.lens, transition = definition.transition, shake = definition.shake;
        if (![lens.focalLengthMm, lens.sensorWidthMm, lens.aperture, lens.focusDistance, lens.exposureEv, lens.safeFrame,
            transition.durationSeconds, shake.translationAmplitude, shake.rotationAmplitude, shake.frequencyHz].every(Number.isFinite)
            || lens.focalLengthMm < 1 || lens.focalLengthMm > 300 || lens.sensorWidthMm < 1 || lens.sensorWidthMm > 100
            || lens.aperture < .7 || lens.aperture > 64 || lens.focusDistance < .01 || lens.focusDistance > 1000000
            || lens.exposureEv < -24 || lens.exposureEv > 24 || lens.safeFrame < .5 || lens.safeFrame > 1
            || !["cut", "linear", "ease"].includes(transition.kind) || transition.durationSeconds < 0
            || transition.durationSeconds > 60 || transition.kind === "cut" && transition.durationSeconds !== 0
            || shake.translationAmplitude < 0 || shake.translationAmplitude > 100 || shake.rotationAmplitude < 0
            || shake.rotationAmplitude > Math.PI || shake.frequencyHz < 0 || shake.frequencyHz > 120)
            throw new RangeError("camera shot settings are invalid");
        const sourceRail = definition.rail as readonly (readonly [
            number,
            number,
            number
        ])[], rail = Object.freeze(sourceRail.map((point: readonly [
            number,
            number,
            number
        ]) => {
            if (!Array.isArray(point) || !Object.isFrozen(point) || point.length !== 3
                || !point.every(value => Number.isFinite(value) && Math.abs(value) <= 1e9))
                throw new RangeError("camera rail point is invalid");
            return Object.freeze([...point]) as readonly [
                number,
                number,
                number
            ];
        }));
        return Object.freeze({ id: definition.id, name: definition.name, lens: Object.freeze({ ...lens }),
            transition: Object.freeze({ ...transition }), shake: Object.freeze({ ...shake }), rail });
    }));
    if (points > 1048576)
        throw new RangeError("camera rail capacity is exceeded");
    const bytes = points * 24 + shots.reduce((sum, shot) => sum + (shot.id.length
        + shot.name.length) * 2 + 96, 0), state: State = { shots, points, bytes, closed: false }, owner = Object.freeze(Object.defineProperties({}, {
        shotCount: { enumerable: true, get: () => state.closed ? 0 : state.shots.length },
        pointCount: { enumerable: true, get: () => state.closed ? 0 : state.points },
        byteLength: { enumerable: true, get: () => state.closed ? 0 : state.bytes },
        closed: { enumerable: true, get: () => state.closed }
    })) as CameraShotAuthority;
    states.set(owner, state);
    return owner;
}
/** AX-CAM-008 */
export function sampleCameraShot(owner: CameraShotAuthority, shotId: string, normalizedTime: number): CameraShotSample {
    const state = requireAuthority(owner), shot = state.shots.find(value => value.id === shotId);
    if (shot === undefined || !Number.isFinite(normalizedTime) || normalizedTime < 0 || normalizedTime > 1)
        throw new RangeError("camera shot sample is invalid");
    const scaled = normalizedTime * Math.max(0, shot.rail.length - 1), left = Math.floor(scaled),
    right = Math.min(left + 1, shot.rail.length - 1), alpha = scaled - left, a = shot.rail[left]!, b = shot.rail[right]!, position = Object.freeze([
        a[0] + (b[0] - a[0]) * alpha, a[1] + (b[1] - a[1]) * alpha, a[2] + (b[2] - a[2]) * alpha
    ]) as readonly [
        number,
        number,
        number
    ], linear = shot
        .transition.kind === "cut" ? 1 : normalizedTime, transitionWeight = shot.transition.kind === "ease" ? linear * linear * (3 - 2 * linear) : linear;
    return Object.freeze({ position, verticalFovRadians: 2 * Math.atan(18 / shot.lens.focalLengthMm),
        exposureEv: shot.lens.exposureEv, safeFrame: shot.lens.safeFrame, transitionWeight });
}
/** AX-CAM-011 */
export function sampleLayeredCameraShot(owner: CameraShotAuthority, shotId: string, normalizedTime: number, layerWeights: readonly number[]): CameraShotSample {
    const state = requireAuthority(owner), shot = state.shots.find(value => value.id === shotId);
    if (shot === undefined || !Object.isFrozen(layerWeights) || layerWeights.length > 8
        || layerWeights.some(value => !Number.isFinite(value) || value < 0 || value > 1))
        throw new RangeError("camera shake layers are invalid");
    const base = sampleCameraShot(owner, shotId, normalizedTime), phase = normalizedTime * shot.shake.frequencyHz * Math.PI * 2;
    let weight = 0;
    for (const value of layerWeights)
        weight += value;
    weight = Math.min(1, weight);
    const position = Object.freeze([base.position[0] + Math.sin(phase) * shot.shake.translationAmplitude * weight,
        base.position[1] + Math.cos(phase * .71) * shot.shake.translationAmplitude * weight,
        base.position[2] + Math.sin(phase * .43) * shot.shake.translationAmplitude * weight]) as readonly [
        number,
        number,
        number
    ];
    return Object.freeze({ ...base, position, verticalFovRadians: base.verticalFovRadians
            + Math.sin(phase * .83) * shot.shake.rotationAmplitude * weight });
}
/** AX-CAM-009 */
export function copyCameraShotDefinitions(owner: CameraShotAuthority): readonly CameraShotDefinition[] {
    const state = requireAuthority(owner);
    return Object.freeze(state.shots.map(shot => Object.freeze({ ...shot,
        lens: Object.freeze({ ...shot.lens }), transition: Object.freeze({ ...shot.transition }), shake: Object.freeze({ ...shot.shake }),
        rail: Object.freeze(shot.rail.map(point => Object.freeze([...point]) as readonly [
            number,
            number,
            number
        ])) })));
}
/** AX-CAM-010 */
export function destroyCameraShotAuthority(owner: CameraShotAuthority): void {
    const state = states.get(owner);
    if (state === undefined || !Object.isFrozen(owner))
        throw new TypeError("camera shot authority is foreign");
    state.shots = Object.freeze([]);
    state.points = 0;
    state.bytes = 0;
    state.closed = true;
}
