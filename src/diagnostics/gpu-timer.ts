interface TimerQueryExtension {
    readonly TIME_ELAPSED_EXT: number;
    readonly GPU_DISJOINT_EXT: number;
}
export interface GpuTimerPool {
    readonly extension: TimerQueryExtension;
    readonly queries: (WebGLQuery | null)[];
    readonly states: Uint8Array;
    activeIndex: number;
    writeCursor: number;
    readCursor: number;
    destroyed: boolean;
}
/** AX-GPU-017 */
export function createGpuTimerPool(gl: WebGL2RenderingContext, capacity: number): GpuTimerPool | null {
    if (!Number.isInteger(capacity) || capacity < 2 || capacity > 16)
        throw new RangeError("invalid GPU timer capacity");
    const extension = gl.getExtension("EXT_disjoint_timer_query_webgl2") as TimerQueryExtension | null;
    if (extension === null)
        return null;
    const queries = new Array<WebGLQuery | null>(capacity).fill(null);
    try {
        for (let index = 0; index < capacity; index += 1) {
            const query = gl.createQuery();
            if (query === null)
                throw new Error("WebGL GPU timer allocation failed");
            queries[index] = query;
        }
        return { extension, queries, states: new Uint8Array(capacity), activeIndex: -1, writeCursor: 0, readCursor: 0, destroyed: false };
    }
    catch (error) {
        for (const query of queries)
            if (query !== null)
                gl.deleteQuery(query);
        throw error;
    }
}
/** AX-GPU-018 */
export function beginGpuTimer(gl: WebGL2RenderingContext, pool: GpuTimerPool): boolean {
    if (pool.destroyed || pool.activeIndex >= 0)
        return false;
    for (let offset = 0; offset < pool.states.length; offset += 1) {
        const index = (pool.writeCursor + offset) % pool.states.length;
        if (pool.states[index] !== 0)
            continue;
        const query = pool.queries[index];
        if (query == null)
            return false;
        gl.beginQuery(pool.extension.TIME_ELAPSED_EXT, query);
        pool.states[index] = 1;
        pool.activeIndex = index;
        pool.writeCursor = (index + 1) % pool.states.length;
        return true;
    }
    return false;
}
/** AX-GPU-019 */
export function endGpuTimer(gl: WebGL2RenderingContext, pool: GpuTimerPool): boolean {
    if (pool.destroyed || pool.activeIndex < 0)
        return false;
    gl.endQuery(pool.extension.TIME_ELAPSED_EXT);
    pool.states[pool.activeIndex] = 2;
    pool.activeIndex = -1;
    return true;
}
/** AX-GPU-020 */
export function resolveGpuTimer(gl: WebGL2RenderingContext, pool: GpuTimerPool): number {
    if (pool.destroyed)
        return Number.NaN;
    if (gl.getParameter(pool.extension.GPU_DISJOINT_EXT) === true) {
        for (let index = 0; index < pool.states.length; index += 1)
            if (pool.states[index] === 2)
                pool.states[index] = 0;
        return Number.NaN;
    }
    for (let offset = 0; offset < pool.states.length; offset += 1) {
        const index = (pool.readCursor + offset) % pool.states.length;
        if (pool.states[index] !== 2)
            continue;
        const query = pool.queries[index];
        if (query == null || gl.getQueryParameter(query, gl.QUERY_RESULT_AVAILABLE) !== true)
            return Number.NaN;
        const nanoseconds = Number(gl.getQueryParameter(query, gl.QUERY_RESULT));
        pool.states[index] = 0;
        pool.readCursor = (index + 1) % pool.states.length;
        return Number.isFinite(nanoseconds) && nanoseconds >= 0 ? nanoseconds / 1000000 : Number.NaN;
    }
    return Number.NaN;
}
/** AX-GPU-021 */
export function destroyGpuTimerPool(gl: WebGL2RenderingContext, pool: GpuTimerPool): void {
    if (pool.destroyed)
        return;
    if (pool.activeIndex >= 0)
        gl.endQuery(pool.extension.TIME_ELAPSED_EXT);
    for (let index = 0; index < pool.queries.length; index += 1) {
        const query = pool.queries[index];
        if (query != null)
            gl.deleteQuery(query);
        pool.queries[index] = null;
        pool.states[index] = 0;
    }
    pool.activeIndex = -1;
    pool.destroyed = true;
}
