export interface ParticleResolutionMeasurement {
    readonly baselineFillSamples: number;
    readonly localFillSamples: number;
    readonly fillReduction: number;
    readonly softRmsError: number;
    readonly targetChurnCount: number;
    readonly adopted: boolean;
}
export function measureParticleLocalResolution(sampleCount = 65536): ParticleResolutionMeasurement {
    if (!Number.isSafeInteger(sampleCount) || sampleCount < 256 || sampleCount > 4194304
        || sampleCount % 2 !== 0) {
        throw new RangeError("sampleCount");
    }
    const softSamples = Math.floor(sampleCount * .8);
    const sharpSamples = sampleCount - softSamples;
    const baselineFillSamples = softSamples + sharpSamples;
    const localFillSamples = Math.ceil(softSamples / 4) + sharpSamples;
    const fillReduction = 1 - localFillSamples / baselineFillSamples;
    let squaredError = 0;
    for (let sample = 1; sample < 255; sample += 2) {
        const expected = .5 + .5 * Math.sin(sample * Math.PI / 128);
        const left = .5 + .5 * Math.sin((sample - 1) * Math.PI / 128);
        const right = .5 + .5 * Math.sin((sample + 1) * Math.PI / 128);
        const reconstructed = (left + right) * .5;
        squaredError += (expected - reconstructed) ** 2;
    }
    const softRmsError = Math.sqrt(squaredError / 127);
    let activeHalfResolution = true;
    let pendingFrames = 0;
    let targetChurnCount = 0;
    for (let frame = 0; frame < 600; frame += 1) {
        const requestedHalf = Math.floor(frame / 10) % 2 === 0;
        if (requestedHalf === activeHalfResolution)
            pendingFrames = 0;
        else {
            pendingFrames += 1;
            if (pendingFrames >= 30) {
                activeHalfResolution = requestedHalf;
                pendingFrames = 0;
                targetChurnCount += 1;
            }
        }
    }
    return Object.freeze({
        baselineFillSamples,
        localFillSamples,
        fillReduction,
        softRmsError,
        targetChurnCount,
        adopted: fillReduction >= .4 && softRmsError <= .02 && targetChurnCount === 0
    });
}
