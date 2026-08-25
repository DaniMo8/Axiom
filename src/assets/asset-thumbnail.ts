export interface AssetThumbnail {
    readonly assetId: string;
    readonly width: number;
    readonly height: number;
    readonly byteLength: number;
    readonly closed: boolean;
}
interface ThumbnailState {
    readonly assetId: string;
    pixels: Uint8Array;
    width: number;
    height: number;
    closed: boolean;
}
const thumbnailStates = new WeakMap<AssetThumbnail, ThumbnailState>();
const THUMBNAIL_ID = /^[0-9a-f]{32}$/u;
function requireAssetThumbnail(thumbnail: AssetThumbnail): ThumbnailState {
    const state = thumbnailStates.get(thumbnail);
    if (state === undefined || !Object.isFrozen(thumbnail) || state.closed)
        throw new TypeError("asset thumbnail is closed or foreign");
    return state;
}
/** AX-ADB-028 */
export function createAssetThumbnail(assetId: string,
sourcePixels: Uint8Array, sourceWidth: number, sourceHeight: number, targetWidth: number, targetHeight: number, flipSourceY: boolean): AssetThumbnail {
    if (typeof assetId !== "string" || !THUMBNAIL_ID.test(assetId) || !(sourcePixels instanceof Uint8Array)
        || !Number.isInteger(sourceWidth) || sourceWidth < 1 || sourceWidth > 4096
        || !Number.isInteger(sourceHeight) || sourceHeight < 1 || sourceHeight > 4096
        || sourcePixels.byteLength !== sourceWidth * sourceHeight * 4 || !Number.isInteger(targetWidth)
        || targetWidth < 1 || targetWidth > 256 || targetWidth > sourceWidth || !Number.isInteger(targetHeight)
        || targetHeight < 1 || targetHeight > 256 || targetHeight > sourceHeight || typeof flipSourceY !== "boolean") {
        throw new RangeError("asset thumbnail inputs are invalid");
    }
    const output = new Uint8Array(targetWidth * targetHeight * 4);
    for (let targetY = 0; targetY < targetHeight; targetY += 1) {
        const sourceY0 = Math.floor(targetY * sourceHeight / targetHeight);
        const sourceY1 = Math.ceil((targetY + 1) * sourceHeight / targetHeight);
        for (let targetX = 0; targetX < targetWidth; targetX += 1) {
            const sourceX0 = Math.floor(targetX * sourceWidth / targetWidth);
            const sourceX1 = Math.ceil((targetX + 1) * sourceWidth / targetWidth);
            let red = 0, green = 0, blue = 0, alpha = 0, count = 0;
            for (let sourceY = sourceY0; sourceY < sourceY1; sourceY += 1) {
                const readY = flipSourceY ? sourceHeight - 1 - sourceY : sourceY;
                for (let sourceX = sourceX0; sourceX < sourceX1; sourceX += 1) {
                    const offset = (readY * sourceWidth + sourceX) * 4;
                    red += sourcePixels[offset]!;
                    green += sourcePixels[offset + 1]!;
                    blue += sourcePixels[offset + 2]!;
                    alpha += sourcePixels[offset + 3]!;
                    count += 1;
                }
            }
            const target = (targetY * targetWidth + targetX) * 4;
            output[target] = Math.floor(red / count);
            output[target + 1] = Math.floor(green / count);
            output[target + 2] = Math.floor(blue / count);
            output[target + 3] = Math.floor(alpha / count);
        }
    }
    const state: ThumbnailState = { assetId, pixels: output, width: targetWidth, height: targetHeight, closed: false };
    let facade: AssetThumbnail;
    facade = Object.freeze(Object.defineProperties({}, {
        assetId: { enumerable: true, get: () => state.closed ? "" : state.assetId },
        width: { enumerable: true, get: () => state.closed ? 0 : state.width },
        height: { enumerable: true, get: () => state.closed ? 0 : state.height },
        byteLength: { enumerable: true, get: () => state.closed ? 0 : state.pixels.byteLength },
        closed: { enumerable: true, get: () => state.closed },
    })) as AssetThumbnail;
    thumbnailStates.set(facade, state);
    return facade;
}
/** AX-ADB-029 */
export function copyAssetThumbnailPixels(thumbnail: AssetThumbnail): Uint8Array {
    return requireAssetThumbnail(thumbnail).pixels.slice();
}
/** AX-ADB-030 */
export function destroyAssetThumbnail(thumbnail: AssetThumbnail): void {
    const state = thumbnailStates.get(thumbnail);
    if (state === undefined || !Object.isFrozen(thumbnail))
        throw new TypeError("asset thumbnail is foreign");
    if (state.closed)
        return;
    state.closed = true;
    state.pixels = new Uint8Array(0);
    state.width = 0;
    state.height = 0;
}
