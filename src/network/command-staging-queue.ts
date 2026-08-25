import { readCommandFrame, type CommandFrameHeader } from "./command-frame.ts";
export interface CommandStagingQueue {
    readonly maximumMessages: number;
    readonly maximumBytes: number;
    readonly ownerSlots: number;
    readonly replayWindow: number;
    readonly closed: boolean;
}
export interface CommandStagingSnapshot {
    readonly queuedMessages: number;
    readonly queuedBytes: number;
    readonly maximumMessages: number;
    readonly maximumBytes: number;
    readonly acceptedCount: number;
    readonly duplicateCount: number;
    readonly tooOldCount: number;
    readonly rejectedFullCount: number;
    readonly takenCount: number;
    readonly closed: boolean;
}
interface Entry {
    readonly frame: Uint8Array;
    readonly header: CommandFrameHeader;
}
interface QueueState {
    entries: Entry[] | null;
    highest: Uint32Array | null;
    replay: Uint32Array | null;
    readonly wordsPerOwner: number;
    readonly maximumMessages: number;
    readonly maximumBytes: number;
    readonly ownerSlots: number;
    readonly replayWindow: number;
    queuedBytes: number;
    acceptedCount: number;
    duplicateCount: number;
    tooOldCount: number;
    rejectedFullCount: number;
    takenCount: number;
    closed: boolean;
}
const queues = new WeakMap<CommandStagingQueue, QueueState>();
function requireCommandQueue(owner: CommandStagingQueue): QueueState {
    const state = queues.get(owner);
    if (state === undefined || state.closed
        || !Object.isFrozen(owner) || state.entries === null || state.highest === null || state.replay === null)
        throw new TypeError("command staging queue is closed or foreign");
    return state;
}
function compareCommandEntries(left: Entry, right: Entry): number {
    return left.header.tick - right.header.tick || left.header.ownerSlot - right.header.ownerSlot
        || left.header.sequence - right.header.sequence;
}
function replayOffset(state: QueueState, ownerSlot: number, sequence: number): number {
    const highest = state.highest![ownerSlot]!;
    if (highest === 0
        || sequence > highest)
        return -1;
    const difference = highest - sequence;
    if (difference >= state.replayWindow)
        return -2;
    const base = ownerSlot * state.wordsPerOwner;
    return state.replay![base + (difference >>> 5)]! >>> (difference & 31) & 1 ? -3 : difference;
}
function commitReplaySequence(state: QueueState, ownerSlot: number, sequence: number, disposition: number): void {
    const base = ownerSlot * state.wordsPerOwner;
    if (disposition >= 0) {
        state.replay![base + (disposition >>> 5)]! |= 1 << (disposition & 31);
        return;
    }
    const highest = state.highest![ownerSlot]!, shift = highest === 0 ? state.replayWindow : sequence - highest;
    if (shift >= state.replayWindow)
        state.replay!.fill(0, base, base + state.wordsPerOwner);
    else {
        const wordShift = shift >>> 5, bitShift = shift & 31;
        for (let word = state.wordsPerOwner - 1; word >= 0; word -= 1) {
            const source = word - wordShift;
            let value = source >= 0 ? state.replay![base + source]! << bitShift : 0;
            if (bitShift !== 0 && source > 0)
                value |= state.replay![base + source - 1]! >>> (32 - bitShift);
            state.replay![base + word] = value >>> 0;
        }
    }
    state.replay![base]! |= 1;
    state.highest![ownerSlot] = sequence;
}
/** AX-NET-004 */
export function createCommandStagingQueue(maximumMessages: number, maximumBytes: number, ownerSlots: number, replayWindow: number): CommandStagingQueue {
    if (!Number.isInteger(maximumMessages) || maximumMessages < 1 || maximumMessages > 4096
        || !Number.isInteger(maximumBytes) || maximumBytes < 28 || maximumBytes > 8388608 || !Number.isInteger(ownerSlots) || ownerSlots < 1
        || ownerSlots > 256 || !Number.isInteger(replayWindow) || replayWindow < 1 || replayWindow > 1024)
        throw new RangeError("command staging limits are invalid");
    const wordsPerOwner = Math.ceil(replayWindow / 32);
    let state: QueueState;
    const owner = Object.freeze(Object.defineProperties({}, { maximumMessages: { enumerable: true, value: maximumMessages },
        maximumBytes: { enumerable: true, value: maximumBytes }, ownerSlots: { enumerable: true, value: ownerSlots },
        replayWindow: { enumerable: true, value: replayWindow }, closed: { enumerable: true, get: () => state.closed } })) as CommandStagingQueue;
    state = { entries: [], highest: new Uint32Array(ownerSlots), replay: new Uint32Array(ownerSlots * wordsPerOwner), wordsPerOwner,
        maximumMessages, maximumBytes, ownerSlots, replayWindow, queuedBytes: 0, acceptedCount: 0, duplicateCount: 0, tooOldCount: 0,
        rejectedFullCount: 0, takenCount: 0, closed: false };
    queues.set(owner, state);
    return owner;
}
/** AX-NET-005 */
export function stageCommandFrame(owner: CommandStagingQueue, frame: Uint8Array): CommandFrameHeader {
    const state = requireCommandQueue(owner);
    if (!(frame instanceof Uint8Array) || frame.byteLength < 28)
        throw new RangeError("command staging frame is invalid");
    const payload = new Uint8Array(frame.byteLength - 28), header = readCommandFrame(frame, payload);
    if (header.ownerSlot >= state.ownerSlots)
        throw new RangeError("command owner slot is invalid");
    if (state.entries!.length >= state.maximumMessages
        || frame.byteLength > state.maximumBytes - state.queuedBytes) {
        state.rejectedFullCount += 1;
        throw new RangeError("command staging queue is full");
    }
    const disposition = replayOffset(state, header.ownerSlot, header.sequence);
    if (disposition === -3) {
        state.duplicateCount += 1;
        throw new RangeError("command sequence is duplicate");
    }
    if (disposition === -2) {
        state.tooOldCount += 1;
        throw new RangeError("command sequence is too old");
    }
    const copy = frame.slice();
    commitReplaySequence(state, header.ownerSlot, header.sequence, disposition);
    state.entries!.push({ frame: copy, header });
    state.entries!.sort(compareCommandEntries);
    state.queuedBytes += copy.byteLength;
    state.acceptedCount += 1;
    return header;
}
/** AX-NET-006 */
export function peekStagedCommand(owner: CommandStagingQueue): CommandFrameHeader | null {
    const state = requireCommandQueue(owner);
    return state.entries!.length === 0 ? null : state.entries![0]!.header;
}
/** AX-NET-007 */
export function takeStagedCommand(owner: CommandStagingQueue, payloadOutput: Uint8Array): CommandFrameHeader | null {
    const state = requireCommandQueue(owner);
    if (!(payloadOutput instanceof Uint8Array))
        throw new TypeError("command payload output is invalid");
    if (state.entries!.length === 0) {
        if (payloadOutput.byteLength !== 0)
            throw new RangeError("empty command output must be empty");
        return null;
    }
    const entry = state.entries![0]!, header = readCommandFrame(entry.frame, payloadOutput);
    state.entries!.shift();
    state.queuedBytes -= entry.frame.byteLength;
    state.takenCount += 1;
    return header;
}
/** AX-NET-008 */
export function readCommandStagingSnapshot(owner: CommandStagingQueue): CommandStagingSnapshot {
    const state = requireCommandQueue(owner);
    return Object.freeze({ queuedMessages: state.entries!.length, queuedBytes: state.queuedBytes, maximumMessages: state.maximumMessages,
        maximumBytes: state.maximumBytes, acceptedCount: state.acceptedCount, duplicateCount: state.duplicateCount, tooOldCount: state.tooOldCount,
        rejectedFullCount: state.rejectedFullCount, takenCount: state.takenCount, closed: state.closed });
}
/** AX-NET-009 */
export function destroyCommandStagingQueue(owner: CommandStagingQueue): void {
    const state = queues.get(owner);
    if (state === undefined
        || !Object.isFrozen(owner))
        throw new TypeError("command staging queue is foreign");
    if (state.closed)
        return;
    state.entries = null;
    state.highest = null;
    state.replay = null;
    state.queuedBytes = 0;
    state.closed = true;
}
