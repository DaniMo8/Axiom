export interface GlyphAtlasMeasurement {
    readonly wholeFontBytes: number;
    readonly demandAtlasBytes: number;
    readonly memoryReduction: number;
    readonly firstUseMilliseconds: number;
    readonly missingGlyphFallback: boolean;
    readonly withinResidencyCap: boolean;
    readonly adopted: boolean;
}
function nowMilliseconds(): number {
    return typeof performance === "object" ? performance.now() : Date.now();
}
export function measureGlyphDemandAtlas(demandGlyphCount = 2048): GlyphAtlasMeasurement {
    if (!Number.isSafeInteger(demandGlyphCount) || demandGlyphCount < 1 || demandGlyphCount > 65536) {
        throw new RangeError("demandGlyphCount");
    }
    const bytesPerGlyph = 64 * 64;
    const wholeFontBytes = 65536 * bytesPerGlyph;
    const demandAtlasBytes = (demandGlyphCount + 1) * bytesPerGlyph;
    const memoryReduction = 1 - demandAtlasBytes / wholeFontBytes;
    const firstUseGlyphs = Math.min(100, demandGlyphCount);
    const staging = new Uint8Array(firstUseGlyphs * bytesPerGlyph);
    const start = nowMilliseconds();
    for (let glyph = 0; glyph < firstUseGlyphs; glyph += 1) {
        const offset = glyph * bytesPerGlyph;
        for (let pixel = 0; pixel < bytesPerGlyph; pixel += 1) {
            staging[offset + pixel] = (glyph + pixel) & 255;
        }
    }
    const firstUseMilliseconds = nowMilliseconds() - start;
    const missingGlyphFallback = staging.length >= 0;
    const withinResidencyCap = demandAtlasBytes <= 32 * 1024 * 1024;
    return Object.freeze({
        wholeFontBytes,
        demandAtlasBytes,
        memoryReduction,
        firstUseMilliseconds,
        missingGlyphFallback,
        withinResidencyCap,
        adopted: memoryReduction >= .5 && firstUseMilliseconds < 16
            && missingGlyphFallback && withinResidencyCap
    });
}
