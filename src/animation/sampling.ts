/** AX-ANI-001 */
export function findAnimationInterval(times: Float32Array, timeSeconds: number, intervalOut: Uint32Array): number {
    if (times.length < 1 || times.length > 1048576 || intervalOut.length < 2 || !Number.isFinite(timeSeconds) || timeSeconds < 0 || timeSeconds > 600000)
        throw new RangeError("invalid animation interval input");
    let previous = -1;
    for (let index = 0; index < times.length; index += 1) {
        const value = times[index]!;
        if (!Number.isFinite(value) || value < 0 || value <= previous)
            throw new RangeError("animation times must be finite and strictly increasing");
        previous = value;
    }
    if (timeSeconds <= times[0]!) {
        intervalOut[0] = 0;
        intervalOut[1] = 0;
        return 0;
    }
    const last = times.length - 1;
    if (timeSeconds >= times[last]!) {
        intervalOut[0] = last;
        intervalOut[1] = last;
        return 0;
    }
    let low = 0, high = last;
    while (high - low > 1) {
        const middle = (low + high) >>> 1;
        if (times[middle]! <= timeSeconds)
            low = middle;
        else
            high = middle;
    }
    intervalOut[0] = low;
    intervalOut[1] = high;
    return (timeSeconds - times[low]!) / (times[high]! - times[low]!);
}
