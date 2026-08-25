/** AX-DSP-001 */
export function toneMapReinhard(value: number, exposure: number): number {
    if (!Number.isFinite(value) || value < 0 || value > 65504
        || !Number.isFinite(exposure) || exposure < .0625 || exposure > 16)
        throw new RangeError("tone map input is invalid");
    const exposed = value * exposure;
    return exposed / (1 + exposed);
}
/** AX-DSP-002 */
export function encodeLinearSrgb(value: number): number {
    if (!Number.isFinite(value) || value < 0 || value > 1)
        throw new RangeError("linear sRGB input is invalid");
    return value <= .0031308 ? value * 12.92 : 1.055 * Math.pow(value, 1 / 2.4) - .055;
}
/** AX-DSP-003 */
export function writeDisplayColor(linearRgb: Float32Array, exposure: number, output: Float32Array): number {
    if (!(linearRgb instanceof Float32Array) || linearRgb.length !== 3 || !(output instanceof Float32Array) || output.length !== 3
        || !Number.isFinite(exposure) || exposure < .0625 || exposure > 16 || !linearRgb.every(value => Number.isFinite(value) && value >= 0 && value <= 65504))
        throw new RangeError("display color input is invalid");
    const red = encodeLinearSrgb(toneMapReinhard(linearRgb[0]!,
    exposure)), green = encodeLinearSrgb(toneMapReinhard(linearRgb[1]!, exposure)), blue = encodeLinearSrgb(toneMapReinhard(linearRgb[2]!, exposure));
    output[0] = Math.fround(red);
    output[1] = Math.fround(green);
    output[2] = Math.fround(blue);
    return 3;
}
