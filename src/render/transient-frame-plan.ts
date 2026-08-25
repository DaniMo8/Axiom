export interface TransientFrameResource {
    readonly id: string;
    readonly format: string;
    readonly width: number;
    readonly height: number;
    readonly samples: 1 | 2 | 4 | 8;
    readonly byteLength: number;
    readonly firstPass: number;
    readonly lastPass: number;
}
export interface TransientFramePlan {
    readonly resourceCount: number;
    readonly slotCount: number;
    readonly byteLength: number;
    readonly closed: boolean;
}
interface State {
    resources: readonly TransientFrameResource[];
    slots: Uint16Array | null;
    slotBytes: Uint32Array | null;
    standaloneBytes: number;
    aliasedBytes: number;
    closed: boolean;
}
const states = new WeakMap<TransientFramePlan, State>();
function requirePlan(owner: TransientFramePlan): State {
    const state = states.get(owner);
    if (state === undefined || state.closed
        || state.slots === null || state.slotBytes === null || !Object.isFrozen(owner))
        throw new TypeError("transient frame plan is closed or foreign");
    return state;
}
function compatible(left: TransientFrameResource, right: TransientFrameResource): boolean {
    return left.format === right.format
        && left.width === right.width && left.height === right.height && left.samples === right.samples;
}
function overlap(left: TransientFrameResource, right: TransientFrameResource): boolean {
    return left.firstPass <= right.lastPass && right.firstPass <= left.lastPass;
}
/** AX-FRG-001 */
export function compileTransientFramePlan(resources: readonly Readonly<TransientFrameResource>[]): TransientFramePlan {
    if (!Array.isArray(resources) || !Object.isFrozen(resources) || resources.length < 1 || resources.length > 256)
        throw new RangeError("transient resource list is invalid");
    const ids = new Set<string>();
    let standaloneBytes = 0;
    for (const resource of resources) {
        if (!Object.isFrozen(resource) || typeof resource.id !== "string" || resource.id.length < 1
            || resource.id.length > 64 || ids.has(resource.id) || typeof resource.format !== "string" || resource.format.length < 1
            || resource.format.length > 32 || !Number.isInteger(resource.width) || resource.width < 1 || resource.width > 16384
            || !Number.isInteger(resource.height) || resource.height < 1 || resource.height > 16384 || ![1, 2, 4, 8].includes(resource.samples)
            || !Number.isSafeInteger(resource.byteLength) || resource.byteLength < 1 || resource.byteLength > 0xffffffff
            || !Number.isInteger(resource.firstPass) || resource.firstPass < 0 || resource.firstPass > 255
            || !Number.isInteger(resource.lastPass) || resource.lastPass < resource.firstPass || resource.lastPass > 255)
            throw new RangeError("transient resource is invalid");
        ids.add(resource.id);
        standaloneBytes += resource.byteLength;
    }
    const slots = new Uint16Array(resources.length), slotBytes = new Uint32Array(resources.length);
    let slotCount = 0;
    for (let index = 0; index < resources.length; index += 1) {
        const resource = resources[index]!;
        let selected = -1;
        for (let slot = 0; slot < slotCount && selected < 0; slot += 1) {
            let allowed = true;
            for (let prior = 0; prior < index; prior += 1)
                if (slots[prior] === slot
                    && (!compatible(resource, resources[prior]!) || overlap(resource, resources[prior]!))) {
                    allowed = false;
                    break;
                }
            if (allowed)
                selected = slot;
        }
        if (selected < 0)
            selected = slotCount++;
        slots[index] = selected;
        slotBytes[selected] = Math.max(slotBytes[selected]!, resource.byteLength);
    }
    let aliasedBytes = 0;
    for (let slot = 0; slot < slotCount; slot += 1)
        aliasedBytes += slotBytes[slot]!;
    if (aliasedBytes > 1073741824)
        throw new RangeError("transient plan exceeds one GiB");
    let state: State;
    const owner = Object.freeze({ resourceCount: resources.length, slotCount, get byteLength() {
            return state.closed ? 0
                : slots.byteLength + slotBytes.byteLength;
        }, get closed() { return state.closed; } }) as TransientFramePlan;
    state = { resources, slots, slotBytes, standaloneBytes, aliasedBytes, closed: false };
    states.set(owner, state);
    return owner;
}
/** AX-FRG-002 */
export function writeTransientFrameSlots(owner: TransientFramePlan, output: Uint16Array): number {
    const state = requirePlan(owner);
    if (!(output instanceof Uint16Array) || output.length !== owner.resourceCount)
        throw new RangeError("transient slot output is invalid");
    output.set(state.slots!);
    return owner.resourceCount;
}
/** AX-FRG-003 */
export function validateTransientFramePlan(owner: TransientFramePlan): true {
    const state = requirePlan(owner);
    for (let left = 0; left < owner.resourceCount; left += 1)
        for (let right = left + 1; right < owner.resourceCount; right += 1)
            if (state.slots![left] === state.slots![right] && (!compatible(state.resources[left]!, state.resources[right]!)
                || overlap(state.resources[left]!, state.resources[right]!)))
                throw new Error("transient alias conflict");
    return true;
}
/** AX-FRG-004 */
export function readTransientFramePlanSnapshot(owner: TransientFramePlan) {
    const state = requirePlan(owner);
    return Object.freeze({
        resourceCount: owner.resourceCount, slotCount: owner.slotCount, standaloneBytes: state.standaloneBytes,
        aliasedBytes: state.aliasedBytes, savedBytes: state.standaloneBytes - state.aliasedBytes, byteLength: owner.byteLength
    });
}
/** AX-FRG-005 */
export function destroyTransientFramePlan(owner: TransientFramePlan): void {
    const state = states.get(owner);
    if (state === undefined || !Object.isFrozen(owner))
        throw new TypeError("transient frame plan is foreign");
    if (state.closed)
        return;
    state.slots = null;
    state.slotBytes = null;
    state.closed = true;
}
