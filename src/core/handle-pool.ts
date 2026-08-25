const SLOT_FACTOR = 1048576;
const MAX_CAPACITY = SLOT_FACTOR - 1;
const MAX_GENERATION = 8388607;
export interface HandlePool {
    readonly capacity: number;
    readonly generations: Uint32Array;
    readonly live: Uint8Array;
    readonly nextFree: Int32Array;
    freeHead: number;
    liveCount: number;
}
/** AX-HND-001 */
export function createHandlePool(capacity: number): HandlePool {
    if (!Number.isInteger(capacity) || capacity < 1 || capacity > MAX_CAPACITY) {
        throw new RangeError("handle capacity must be an integer in [1, 1048575]");
    }
    const generations = new Uint32Array(capacity);
    generations.fill(1);
    const nextFree = new Int32Array(capacity);
    for (let index = 0; index < capacity - 1; index += 1)
        nextFree[index] = index + 1;
    nextFree[capacity - 1] = -1;
    return { capacity, generations, live: new Uint8Array(capacity), nextFree, freeHead: 0, liveCount: 0 };
}
/** AX-HND-002 */
export function acquireHandle(pool: HandlePool): number {
    const slot = pool.freeHead;
    if (slot < 0)
        return 0;
    pool.freeHead = pool.nextFree[slot]!;
    pool.live[slot] = 1;
    pool.liveCount += 1;
    return pool.generations[slot]! * SLOT_FACTOR + slot + 1;
}
function decodeSlot(handle: number): number {
    return handle % SLOT_FACTOR - 1;
}
/** AX-HND-004 */
export function isHandleAlive(pool: HandlePool, handle: number): boolean {
    if (!Number.isSafeInteger(handle) || handle <= 0)
        return false;
    const slot = decodeSlot(handle);
    if (slot < 0 || slot >= pool.capacity || pool.live[slot] !== 1)
        return false;
    const generation = Math.floor(handle / SLOT_FACTOR);
    return generation === pool.generations[slot];
}
/** AX-HND-003 */
export function releaseHandle(pool: HandlePool, handle: number): boolean {
    if (!isHandleAlive(pool, handle))
        return false;
    const slot = decodeSlot(handle);
    pool.live[slot] = 0;
    const generation = pool.generations[slot]!;
    pool.generations[slot] = generation >= MAX_GENERATION ? 1 : generation + 1;
    pool.nextFree[slot] = pool.freeHead;
    pool.freeHead = slot;
    pool.liveCount -= 1;
    return true;
}
