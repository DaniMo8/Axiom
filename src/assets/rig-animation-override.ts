export interface RigAnimationOverrideLayer {
    readonly baseAssetId: string;
    readonly topologyHash: string;
    readonly restHash: string;
    readonly jointCount: number;
    readonly clipCount: number;
    readonly eventCount: number;
    readonly generation: number;
    readonly closed: boolean;
}
export interface RigJointOverrideSnapshot {
    readonly joint: number;
    readonly name: string;
    readonly translation: readonly number[];
    readonly rotation: readonly number[];
    readonly scale: readonly number[];
}
export interface AnimationClipOverrideSnapshot {
    readonly clip: number;
    readonly startSeconds: number;
    readonly endSeconds: number;
    readonly loop: boolean;
    readonly rootMotionAxes: number;
}
export interface AnimationMaskOverrideSnapshot {
    readonly clip: number;
    readonly joint: number;
    readonly weight: number;
}
export interface AnimationEventSnapshot {
    readonly eventId: string;
    readonly clip: number;
    readonly timeSeconds: number;
    readonly name: string;
}
export interface RigAnimationOverrideSnapshot {
    readonly baseAssetId: string;
    readonly topologyHash: string;
    readonly restHash: string;
    readonly generation: number;
    readonly joints: readonly RigJointOverrideSnapshot[];
    readonly clips: readonly AnimationClipOverrideSnapshot[];
    readonly masks: readonly AnimationMaskOverrideSnapshot[];
    readonly events: readonly AnimationEventSnapshot[];
}
interface EventState {
    readonly eventId: string;
    clip: number;
    timeSeconds: number;
    name: string;
}
interface OverrideState {
    baseAssetId: string;
    topologyHash: string;
    restHash: string;
    clipDurations: Float32Array;
    jointNames: string[];
    jointTrs: Float32Array;
    jointOverrides: Uint8Array;
    clipStarts: Float32Array;
    clipEnds: Float32Array;
    clipLoops: Uint8Array;
    clipRootAxes: Uint8Array;
    masks: Float32Array;
    readonly events: EventState[];
    generation: number;
    closed: boolean;
}
const overrideStates = new WeakMap<RigAnimationOverrideLayer, OverrideState>();
const OVERRIDE_ID = /^[0-9a-f]{32}$/u, OVERRIDE_HASH = /^[0-9a-f]{64}$/u;
const OVERRIDE_CONTROL = /[\u0000-\u001f\u007f-\u009f]/u;
function requireRigAnimationOverrideLayer(layer: RigAnimationOverrideLayer): OverrideState {
    const state = overrideStates.get(layer);
    if (state === undefined || !Object.isFrozen(layer) || state.closed)
        throw new TypeError("rig animation override layer is closed or foreign");
    return state;
}
function canonicalOverrideName(value: unknown, allowEmpty: boolean): string {
    if (typeof value !== "string" || value !== value.normalize("NFC") || value.trim() !== value || OVERRIDE_CONTROL.test(value)) {
        throw new RangeError("override name is invalid");
    }
    const length = Array.from(value).length;
    if (length > 64 || (!allowEmpty && length < 1))
        throw new RangeError("override name length is invalid");
    return value;
}
function advanceOverrideGeneration(state: OverrideState): void {
    if (state.generation >= Number.MAX_SAFE_INTEGER)
        throw new RangeError("override generation exhausted");
    state.generation += 1;
}
/** AX-ADB-036 */
export function createRigAnimationOverrideLayer(baseAssetId:
string, topologyHash: string, restHash: string, jointCount: number, clipDurations: Float32Array): RigAnimationOverrideLayer {
    if (typeof baseAssetId !== "string" || !OVERRIDE_ID.test(baseAssetId) || typeof topologyHash !== "string"
        || !OVERRIDE_HASH.test(topologyHash) || typeof restHash !== "string" || !OVERRIDE_HASH.test(restHash)
        || !Number.isInteger(jointCount) || jointCount < 1 || jointCount > 1024 || !(clipDurations instanceof Float32Array)
        || clipDurations.length > 256)
        throw new RangeError("override layer inputs are invalid");
    const durations = clipDurations.slice();
    for (const duration of durations)
        if (!Number.isFinite(duration) || duration <= 0 || duration > 86400)
            throw new RangeError("override clip duration is invalid");
    const jointTrs = new Float32Array(jointCount * 10), masks = new Float32Array(jointCount * durations.length);
    for (let joint = 0; joint < jointCount; joint += 1) {
        jointTrs[joint * 10 + 6] = 1;
        jointTrs[joint * 10 + 7] = 1;
        jointTrs[joint * 10 + 8] = 1;
        jointTrs[joint * 10 + 9] = 1;
    }
    masks.fill(1);
    const state: OverrideState = { baseAssetId, topologyHash, restHash, clipDurations: durations,
        jointNames: new Array<string>(jointCount).fill(""), jointTrs, jointOverrides: new Uint8Array(jointCount),
        clipStarts: new Float32Array(durations.length), clipEnds: durations.slice(), clipLoops: new Uint8Array(durations.length),
        clipRootAxes: new Uint8Array(durations.length), masks, events: [], generation: 0, closed: false };
    let facade: RigAnimationOverrideLayer;
    facade = Object.freeze(Object.defineProperties({}, {
        baseAssetId: { enumerable: true, get: () => state.closed ? "" : state.baseAssetId },
        topologyHash: { enumerable: true, get: () => state.closed ? "" : state.topologyHash },
        restHash: { enumerable: true, get: () => state.closed ? "" : state.restHash },
        jointCount: { enumerable: true, get: () => state.closed ? 0 : state.jointNames.length },
        clipCount: { enumerable: true, get: () => state.closed ? 0 : state.clipDurations.length },
        eventCount: { enumerable: true, get: () => state.closed ? 0 : state.events.length },
        generation: { enumerable: true, get: () => state.closed ? 0 : state.generation },
        closed: { enumerable: true, get: () => state.closed },
    })) as RigAnimationOverrideLayer;
    overrideStates.set(facade, state);
    return facade;
}
/** AX-ADB-037 */
export function setRigJointOverride(layer: RigAnimationOverrideLayer, joint:
number, name: string, tx: number, ty: number, tz: number, qx: number, qy: number, qz: number, qw: number, sx: number, sy: number, sz: number): void {
    const state = requireRigAnimationOverrideLayer(layer), canonicalName = canonicalOverrideName(name, true);
    const values = [tx, ty, tz, qx, qy, qz, qw, sx, sy, sz];
    if (!Number.isInteger(joint) || joint < 0 || joint >= state.jointNames.length || values.some(value => !Number.isFinite(value))
        || Math.abs(tx) > 100000 || Math.abs(ty) > 100000 || Math.abs(tz) > 100000
        || Math.abs(qx) > 1 || Math.abs(qy) > 1 || Math.abs(qz) > 1 || Math.abs(qw) > 1
        || [sx, sy, sz].some(value => Math.abs(value) < .001 || Math.abs(value) > 1000))
        throw new RangeError("joint override is invalid");
    const norm = Math.hypot(qx, qy, qz, qw);
    if (Math.abs(norm - 1) > .0001)
        throw new RangeError("joint override quaternion is not normalized");
    const negative = qw < 0 || qw === 0 && (qx < 0 || qx === 0 && (qy < 0 || qy === 0 && qz < 0));
    if (negative) {
        qx = -qx;
        qy = -qy;
        qz = -qz;
        qw = -qw;
    }
    const canonical = [tx, ty, tz, qx, qy, qz, qw, sx, sy, sz].map(value => Math.fround(value === 0 ? 0 : value));
    const offset = joint * 10;
    let changed = state.jointNames[joint] !== canonicalName;
    for (let component = 0; component < 10; component += 1)
        if (state.jointTrs[offset + component] !== canonical[component])
            changed = true;
    if (!changed)
        return;
    advanceOverrideGeneration(state);
    state.jointNames[joint] = canonicalName;
    for (let component = 0; component < 10; component += 1)
        state.jointTrs[offset + component] = canonical[component]!;
    state.jointOverrides[joint] = Number(canonicalName !== "" || canonical[0] !== 0 || canonical[1] !== 0 || canonical[2] !== 0
        || canonical[3] !== 0 || canonical[4] !== 0 || canonical[5] !== 0 || canonical[6] !== 1
        || canonical[7] !== 1 || canonical[8] !== 1 || canonical[9] !== 1);
}
/** AX-ADB-038 */
export function setAnimationClipOverride(layer:
RigAnimationOverrideLayer, clip: number, startSeconds: number, endSeconds: number, loop: boolean, rootMotionAxes: number): void {
    const state = requireRigAnimationOverrideLayer(layer);
    if (!Number.isInteger(clip) || clip < 0 || clip >= state.clipDurations.length || !Number.isFinite(startSeconds)
        || !Number.isFinite(endSeconds) || startSeconds < 0 || startSeconds >= endSeconds || endSeconds > state.clipDurations[clip]!
        || typeof loop !== "boolean" || !Number.isInteger(rootMotionAxes) || rootMotionAxes < 0 || rootMotionAxes > 7) {
        throw new RangeError("clip override is invalid");
    }
    for (const event of state.events)
        if (event.clip === clip && (event.timeSeconds < startSeconds || event.timeSeconds > endSeconds))
            throw new RangeError("clip trim excludes an animation event");
    const start = Math.fround(startSeconds), end = Math.fround(endSeconds), loopValue = Number(loop);
    if (start >= end || end > state.clipDurations[clip]!)
        throw new RangeError("canonical clip trim is invalid");
    if (state.clipStarts[clip] === start && state.clipEnds[clip] === end && state.clipLoops[clip] === loopValue
        && state.clipRootAxes[clip] === rootMotionAxes)
        return;
    advanceOverrideGeneration(state);
    state.clipStarts[clip] = start;
    state.clipEnds[clip] = end;
    state.clipLoops[clip] = loopValue;
    state.clipRootAxes[clip] = rootMotionAxes;
}
/** AX-ADB-039 */
export function setAnimationJointMask(layer: RigAnimationOverrideLayer, clip: number, joint: number, weight: number): void {
    const state = requireRigAnimationOverrideLayer(layer);
    if (!Number.isInteger(clip) || clip < 0 || clip >= state.clipDurations.length || !Number.isInteger(joint)
        || joint < 0 || joint >= state.jointNames.length || !Number.isFinite(weight) || weight < 0 || weight > 1) {
        throw new RangeError("animation mask override is invalid");
    }
    const index = clip * state.jointNames.length + joint, canonical = Math.fround(weight);
    if (state.masks[index] === canonical)
        return;
    advanceOverrideGeneration(state);
    state.masks[index] = canonical;
}
/** AX-ADB-040 */
export function setAnimationEventMarker(layer: RigAnimationOverrideLayer, eventId: string, clip: number, timeSeconds: number, name: string): void {
    const state = requireRigAnimationOverrideLayer(layer), canonicalName = canonicalOverrideName(name, false);
    if (typeof eventId !== "string" || !OVERRIDE_ID.test(eventId) || !Number.isInteger(clip) || clip < 0
        || clip >= state.clipDurations.length || !Number.isFinite(timeSeconds) || timeSeconds < state.clipStarts[clip]!
        || timeSeconds > state.clipEnds[clip]!)
        throw new RangeError("animation event marker is invalid");
    const canonicalTime = Math.fround(timeSeconds), existing = state.events.find(event => event.eventId === eventId);
    if (existing !== undefined) {
        if (existing.clip === clip && existing.timeSeconds === canonicalTime && existing.name === canonicalName)
            return;
        advanceOverrideGeneration(state);
        existing.clip = clip;
        existing.timeSeconds = canonicalTime;
        existing.name = canonicalName;
        return;
    }
    if (state.events.length >= 1024)
        throw new RangeError("animation event capacity exceeded");
    advanceOverrideGeneration(state);
    state.events.push({ eventId, clip, timeSeconds: canonicalTime, name: canonicalName });
}
/** AX-ADB-041 */
export function removeAnimationEventMarker(layer: RigAnimationOverrideLayer, eventId: string): boolean {
    const state = requireRigAnimationOverrideLayer(layer);
    if (typeof eventId !== "string" || !OVERRIDE_ID.test(eventId))
        throw new RangeError("animation event identity is invalid");
    const index = state.events.findIndex(event => event.eventId === eventId);
    if (index < 0)
        return false;
    advanceOverrideGeneration(state);
    state.events.splice(index, 1);
    return true;
}
/** AX-ADB-042 */
export function rebaseRigAnimationOverrideLayer(layer:
RigAnimationOverrideLayer, topologyHash: string, restHash: string, mapping: Uint16Array, acceptRestChange: boolean): void {
    const state = requireRigAnimationOverrideLayer(layer), count = state.jointNames.length;
    if (typeof topologyHash !== "string" || !OVERRIDE_HASH.test(topologyHash) || typeof restHash !== "string"
        || !OVERRIDE_HASH.test(restHash) || !(mapping instanceof Uint16Array) || mapping.length !== count
        || typeof acceptRestChange !== "boolean" || restHash !== state.restHash && !acceptRestChange) {
        throw new RangeError("override rebase inputs are invalid");
    }
    const marks = new Uint8Array(count);
    let identity = true;
    for (let oldJoint = 0; oldJoint < count; oldJoint += 1) {
        const target = mapping[oldJoint]!;
        if (target >= count || marks[target] !== 0)
            throw new RangeError("override rebase mapping is not a permutation");
        marks[target] = 1;
        if (target !== oldJoint)
            identity = false;
    }
    if (topologyHash === state.topologyHash ? !identity : identity)
        throw new RangeError("override rebase topology and mapping disagree");
    if (identity && topologyHash === state.topologyHash && restHash === state.restHash)
        return;
    const names = new Array<string>(count), trs = new Float32Array(state.jointTrs.length), flags = new Uint8Array(count);
    const masks = new Float32Array(state.masks.length);
    for (let oldJoint = 0; oldJoint < count; oldJoint += 1) {
        const target = mapping[oldJoint]!;
        names[target] = state.jointNames[oldJoint]!;
        flags[target] = state.jointOverrides[oldJoint]!;
        trs.set(state.jointTrs.subarray(oldJoint * 10, oldJoint * 10 + 10), target * 10);
        for (let clip = 0; clip < state.clipDurations.length; clip += 1)
            masks[clip * count + target] = state.masks[clip * count + oldJoint]!;
    }
    advanceOverrideGeneration(state);
    state.topologyHash = topologyHash;
    state.restHash = restHash;
    state.jointNames = names;
    state.jointTrs = trs;
    state.jointOverrides = flags;
    state.masks = masks;
}
/** AX-ADB-043 */
export function readRigAnimationOverrideSnapshot(layer: RigAnimationOverrideLayer): RigAnimationOverrideSnapshot {
    const state = requireRigAnimationOverrideLayer(layer), joints: RigJointOverrideSnapshot[] = [], clips: AnimationClipOverrideSnapshot[] = [];
    const masks: AnimationMaskOverrideSnapshot[] = [];
    for (let joint = 0; joint < state.jointNames.length; joint += 1)
        if (state.jointOverrides[joint] !== 0) {
            const offset = joint * 10;
            joints.push(Object.freeze({ joint, name: state.jointNames[joint]!,
                translation: Object.freeze(Array.from(state.jointTrs.slice(offset, offset + 3))),
                rotation: Object.freeze(Array.from(state.jointTrs.slice(offset + 3, offset + 7))),
                scale: Object.freeze(Array.from(state.jointTrs.slice(offset + 7, offset + 10))) }));
        }
    for (let clip = 0; clip < state.clipDurations.length; clip += 1) {
        if (state.clipStarts[clip] !== 0 || state.clipEnds[clip] !== state.clipDurations[clip]
            || state.clipLoops[clip] !== 0 || state.clipRootAxes[clip] !== 0)
            clips.push(Object.freeze({ clip,
                startSeconds: state.clipStarts[clip]!, endSeconds: state.clipEnds[clip]!, loop: state.clipLoops[clip] !== 0,
                rootMotionAxes: state.clipRootAxes[clip]! }));
        for (let joint = 0; joint < state.jointNames.length; joint += 1) {
            const weight = state.masks[clip * state.jointNames.length + joint]!;
            if (weight !== 1)
                masks.push(Object.freeze({ clip, joint, weight }));
        }
    }
    const events = state.events.map(event => Object.freeze({ ...event }));
    return Object.freeze({ baseAssetId: state.baseAssetId, topologyHash: state.topologyHash, restHash: state.restHash,
        generation: state.generation, joints: Object.freeze(joints), clips: Object.freeze(clips), masks: Object.freeze(masks),
        events: Object.freeze(events) });
}
/** AX-ADB-044 */
export function destroyRigAnimationOverrideLayer(layer: RigAnimationOverrideLayer): void {
    const state = overrideStates.get(layer);
    if (state === undefined || !Object.isFrozen(layer))
        throw new TypeError("rig animation override layer is foreign");
    if (state.closed)
        return;
    state.closed = true;
    state.baseAssetId = "";
    state.topologyHash = "";
    state.restHash = "";
    state.generation = 0;
    state.jointNames = [];
    state.jointTrs = new Float32Array(0);
    state.jointOverrides = new Uint8Array(0);
    state.clipDurations = new Float32Array(0);
    state.clipStarts = new Float32Array(0);
    state.clipEnds = new Float32Array(0);
    state.clipLoops = new Uint8Array(0);
    state.clipRootAxes = new Uint8Array(0);
    state.masks = new Float32Array(0);
    state.events.length = 0;
}
