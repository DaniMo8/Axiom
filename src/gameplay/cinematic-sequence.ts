export type CinematicTrackKind = "camera" | "animation" | "audio" | "event" | "subtitle" | "branch";
export interface CinematicKey {
    readonly trackId: string;
    readonly bindingId: string;
    readonly kind: CinematicTrackKind;
    readonly time: number;
    readonly payload: string;
    readonly curve?: "cut" | "linear" | "smooth";
}
export interface CinematicSequence {
    readonly duration: number;
    readonly keyCount: number;
    readonly closed: boolean;
}
interface State {
    duration: number;
    keys: CinematicKey[];
    closed: boolean;
}
const states = new WeakMap<CinematicSequence, State>(), id = /^[0-9a-f]{32}$/u;
/** AX-CIN-001 */
export function compileCinematicSequence(duration: number, keys: readonly CinematicKey[]): CinematicSequence {
    if (!Number.isFinite(duration) || duration <= 0 || duration > 86400 || !Array.isArray(keys) || !Object.isFrozen(keys)
        || keys.length < 1 || keys.length > 4096)
        throw new RangeError("Cinematic sequence is invalid");
    let previousTime = -1, previousTrack = "";
    const owned = keys.map(key => {
        if (!Object.isFrozen(key) || !id.test(key.trackId)
            || !id.test(key.bindingId) || !["camera", "animation", "audio", "event", "subtitle", "branch"].includes(key.kind)
            || !Number.isFinite(key.time) || key.time < 0 || key.time > duration || key.payload.length > 4096
            || key.curve !== undefined && !["cut", "linear", "smooth"].includes(key.curve)
            || key.payload !== key.payload.normalize("NFC") || key.time < previousTime || key.time === previousTime && key.trackId <= previousTrack)
            throw new RangeError("Cinematic key is invalid or noncanonical");
        previousTime = key.time;
        previousTrack = key.trackId;
        return Object.freeze({ ...key });
    }), state: State = { duration, keys: owned, closed: false }, owner = Object.freeze(Object.defineProperties({}, {
        duration: { enumerable: true, value: duration }, keyCount: { enumerable: true, get: () => state.closed ? 0 : state.keys.length },
        closed: { enumerable: true, get: () => state.closed }
    })) as CinematicSequence;
    states.set(owner, state);
    return owner;
}
/** AX-CIN-002 */
export function sampleCinematicSequence(owner: CinematicSequence, time: number): readonly CinematicKey[] {
    const state = states.get(owner);
    if (state === undefined || state.closed || !Object.isFrozen(owner) || !Number.isFinite(time) || time < 0 || time > state.duration)
        throw new RangeError("Cinematic sample is invalid");
    const latest = new Map<string, CinematicKey>();
    for (const key of state.keys) {
        if (key.time > time)
            break;
        latest.set(key.trackId, key);
    }
    return Object.freeze([...latest.values()].sort((left, right) => left.trackId.localeCompare(right.trackId)).map(key => Object.freeze({ ...key })));
}
/** AX-CIN-004 */
export function sampleCinematicInterpolation(owner: CinematicSequence, trackId: string, time: number): Readonly<{
    readonly previous: CinematicKey;
    readonly next: CinematicKey;
    readonly alpha: number;
}> {
    const state = states.get(owner);
    if (state === undefined || state.closed || !Object.isFrozen(owner) || !id.test(trackId) || !Number.isFinite(time)
        || time < 0 || time > state.duration)
        throw new RangeError("Cinematic interpolation input is invalid");
    const track = state.keys.filter(key => key.trackId === trackId);
    if (track.length === 0)
        throw new RangeError("Cinematic track is missing");
    let previous = track[0]!, next = track[track.length - 1]!;
    for (const key of track) {
        if (key.time <= time)
            previous = key;
        if (key.time >= time) {
            next = key;
            break;
        }
    }
    const span = next.time - previous.time, alpha = span === 0 ? 0 : (time - previous.time) / span;
    const curve = previous.curve ?? (["event", "audio", "subtitle", "branch"]
        .includes(previous.kind) ? "cut" : "linear"), evaluated = curve === "cut" ? 0 : curve === "smooth" ? alpha * alpha * (3 - 2 * alpha) : alpha;
    return Object.freeze({ previous: Object.freeze({ ...previous }), next: Object.freeze({ ...next }), alpha: evaluated });
}
/** AX-CIN-005 */
export function exportCinematicSequence(owner: CinematicSequence): Uint8Array {
    const state = states.get(owner);
    if (state === undefined || state.closed || !Object.isFrozen(owner))
        throw new TypeError("Cinematic sequence is closed or foreign");
    return new TextEncoder().encode(JSON.stringify({ duration: state.duration, keys: state.keys }));
}
/** AX-CIN-003 */
export function destroyCinematicSequence(owner: CinematicSequence): void {
    const state = states.get(owner);
    if (state === undefined || !Object.isFrozen(owner))
        throw new TypeError("Cinematic sequence is foreign");
    if (!state.closed) {
        state.keys = [];
        state.closed = true;
    }
}
