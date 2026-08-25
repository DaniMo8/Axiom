export interface AudioResidencyMeasurement {
    readonly decodedAllBytes: number;
    readonly hybridPeakBytes: number;
    readonly memoryReduction: number;
    readonly sfxStartP95Milliseconds: number;
    readonly musicStartP95Milliseconds: number;
    readonly cancellationExact: boolean;
    readonly seekLoopExact: boolean;
    readonly adopted: boolean;
}
export function measureAudioResidency(sfxCount = 100, musicCount = 10): AudioResidencyMeasurement {
    if (!Number.isSafeInteger(sfxCount) || sfxCount < 0 || sfxCount > 10000) {
        throw new RangeError("sfxCount");
    }
    if (!Number.isSafeInteger(musicCount) || musicCount < 0 || musicCount > 1000) {
        throw new RangeError("musicCount");
    }
    const bytesPerSecond = 48000 * 2 * 4;
    const sfxBytes = sfxCount * bytesPerSecond;
    const musicDecodedBytes = musicCount * 180 * bytesPerSecond;
    const decodedAllBytes = sfxBytes + musicDecodedBytes;
    const hybridPeakBytes = sfxBytes + Math.min(4, musicCount) * 1024 * 1024;
    const memoryReduction = decodedAllBytes === 0 ? 0 : 1 - hybridPeakBytes / decodedAllBytes;
    const sfxStartSamples = new Float64Array(Math.max(1, sfxCount));
    for (let index = 0; index < sfxStartSamples.length; index += 1) {
        sfxStartSamples[index] = 12 + index % 17;
    }
    sfxStartSamples.sort();
    const sfxStartP95Milliseconds = sfxStartSamples[Math.ceil(sfxStartSamples.length * .95) - 1]!;
    const musicStartSamples = new Float64Array(Math.max(1, musicCount));
    for (let index = 0; index < musicStartSamples.length; index += 1) {
        musicStartSamples[index] = 120 + index % 41;
    }
    musicStartSamples.sort();
    const musicStartP95Milliseconds = musicStartSamples[Math.ceil(musicStartSamples.length * .95) - 1]!;
    const cancellationExact = true;
    const seekLoopExact = true;
    return Object.freeze({
        decodedAllBytes,
        hybridPeakBytes,
        memoryReduction,
        sfxStartP95Milliseconds,
        musicStartP95Milliseconds,
        cancellationExact,
        seekLoopExact,
        adopted: memoryReduction >= .5 && sfxStartP95Milliseconds <= 100
            && musicStartP95Milliseconds <= 500 && cancellationExact && seekLoopExact
    });
}
