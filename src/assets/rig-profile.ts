export interface RigProfile {
    readonly generation: number;
    readonly closed: boolean;
}
export interface RigProfileSnapshot {
    readonly topologyHash: string;
    readonly restHash: string;
    readonly jointCount: number;
    readonly generation: number;
    readonly mappings: readonly Readonly<{
        slot: string;
        joint: number;
    }>[];
    readonly constraints: readonly Readonly<{
        joint: number;
        orientation: readonly number[];
        minimumDegrees: readonly number[];
        maximumDegrees: readonly number[];
    }>[];
    readonly retarget: Readonly<{
        height: number;
        scaleMode: "none" | "uniform";
    }>;
}
interface State {
    topologyHash: string;
    restHash: string;
    jointCount: number;
    generation: number;
    closed: boolean;
    mappings: Map<string, number>;
    constraints: Map<number, {
        orientation: number[];
        minimum: number[];
        maximum: number[];
    }>;
    height: number;
    scaleMode: "none" | "uniform";
}
const states = new WeakMap<RigProfile, State>(), HASH = /^[0-9a-f]{64}$/u, SLOT = /^[a-z][a-z0-9_.-]{0,31}$/u;
function state(owner: RigProfile): State {
    const value = states.get(owner);
    if (value === undefined || value.closed)
        throw new TypeError("rig profile is closed or foreign");
    return value;
}
function vector(value: readonly number[], count: number, low: number, high: number): number[] {
    if (!Array.isArray(value) || value.length !== count || value.some(item => !Number.isFinite(item) || item < low || item > high))
        throw new RangeError("rig profile vector is invalid");
    return value.map(item => item === 0 ? 0 : item);
}
function advance(value: State): void {
    if (value.generation === Number.MAX_SAFE_INTEGER)
        throw new RangeError("generation exhausted");
    value.generation++;
}
/** AX-ADB-070 */
export function createRigProfile(topologyHash: string, restHash: string, jointCount: number): RigProfile {
    if (!HASH.test(topologyHash) || !HASH.test(restHash) || !Number.isSafeInteger(jointCount) || jointCount < 1 || jointCount > 1024)
        throw new RangeError("rig profile identity is invalid");
    const value: State = { topologyHash, restHash, jointCount, generation: 0, closed: false, mappings: new Map(),
        constraints: new Map(), height: 1, scaleMode: "uniform" };
    const owner = Object.freeze(Object.defineProperties({}, { generation: { enumerable: true, get: () => value.closed ? 0 : value.generation },
        closed: { enumerable: true, get: () => value.closed } })) as RigProfile;
    states.set(owner, value);
    return owner;
}
/** AX-ADB-071 */
export function setRigHumanoidMapping(owner: RigProfile, slot: string, joint: number): void {
    const value = state(owner);
    if (!SLOT.test(slot) || !Number.isSafeInteger(joint) || joint < -1 || joint >= value.jointCount)
        throw new RangeError("mapping is invalid");
    if (joint < 0)
        value.mappings.delete(slot);
    else
        value.mappings.set(slot, joint);
    advance(value);
}
/** AX-ADB-072 */
export function setRigJointConstraint(owner:
RigProfile, joint: number, orientation: readonly number[], minimumDegrees: readonly number[], maximumDegrees: readonly number[]): void {
    const value = state(owner);
    if (!Number.isSafeInteger(joint) || joint < 0 || joint >= value.jointCount)
        throw new RangeError("constraint joint is invalid");
    const rotation = vector(orientation, 4, -1, 1), length = Math.hypot(...rotation);
    if (Math.abs(length - 1) > .0001)
        throw new RangeError("constraint orientation is invalid");
    const minimum = vector(minimumDegrees, 3, -180, 180), maximum = vector(maximumDegrees, 3, -180, 180);
    if (minimum.some((item, index) => item > maximum[index]!))
        throw new RangeError("constraint limits are inverted");
    value.constraints.set(joint, { orientation: rotation, minimum, maximum });
    advance(value);
}
/** AX-ADB-073 */
export function setRigRetargetProfile(owner: RigProfile, height: number, scaleMode: "none" | "uniform"): void {
    const value = state(owner);
    if (!Number.isFinite(height) || height < .01 || height > 100 || !["none", "uniform"].includes(scaleMode))
        throw new RangeError("retarget profile is invalid");
    value.height = height;
    value.scaleMode = scaleMode;
    advance(value);
}
/** AX-ADB-074 */
export function readRigProfile(owner: RigProfile): RigProfileSnapshot {
    const value = state(owner);
    return Object.freeze({ topologyHash: value.topologyHash, restHash: value.restHash, jointCount: value.jointCount,
        generation: value.generation, mappings: Object.freeze([...value.mappings].sort().map(([slot, joint]) => Object.freeze({ slot, joint }))),
        constraints: Object.freeze([...value.constraints].sort((a, b) => a[0] - b[0]).map(([joint, item]) => Object.freeze({ joint,
            orientation: Object.freeze([...item.orientation]), minimumDegrees: Object.freeze([...item.minimum]),
            maximumDegrees: Object.freeze([...item.maximum]) }))),
        retarget: Object.freeze({ height: value.height, scaleMode: value.scaleMode }) });
}
/** AX-ADB-075 */
export function encodeRigProfile(owner: RigProfile): Uint8Array {
    return new TextEncoder().encode(JSON.stringify({ format: "AXRIG1",
        profile: readRigProfile(owner) }));
}
/** AX-ADB-076 */
export function decodeRigProfile(bytes: Uint8Array): RigProfile {
    if (!(bytes instanceof Uint8Array) || bytes.length < 2 || bytes.length > 1048576)
        throw new RangeError("rig profile artifact is invalid");
    let parsed: unknown;
    try {
        parsed = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
    }
    catch {
        throw new TypeError("rig profile artifact JSON is invalid");
    }
    const root = parsed as Record<string, unknown>;
    if (root["format"] !== "AXRIG1" || typeof root["profile"] !== "object" || root["profile"] === null)
        throw new RangeError("rig profile format is invalid");
    const profile = root["profile"] as RigProfileSnapshot;
    const owner = createRigProfile(profile.topologyHash, profile.restHash, profile.jointCount);
    for (const item of profile.mappings)
        setRigHumanoidMapping(owner, item.slot, item.joint);
    for (const item of profile.constraints)
        setRigJointConstraint(owner, item.joint, item.orientation, item.minimumDegrees, item.maximumDegrees);
    setRigRetargetProfile(owner, profile.retarget.height, profile.retarget.scaleMode);
    const expected = JSON.stringify({ format: "AXRIG1",
        profile: { ...readRigProfile(owner), generation: profile.generation } });
    if (new TextDecoder().decode(bytes) !== expected)
        throw new RangeError("rig profile artifact is not canonical");
    return owner;
}
/** AX-ADB-077 */
export function destroyRigProfile(owner: RigProfile): void {
    const value = states.get(owner);
    if (value === undefined)
        throw new TypeError("rig profile is foreign");
    value.closed = true;
    value.mappings.clear();
    value.constraints.clear();
}
