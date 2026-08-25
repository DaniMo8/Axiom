export type TextureColorSpace = "linear" | "srgb";
export interface TextureBakeSource {
    readonly width: number;
    readonly height: number;
    readonly pixels: Uint8Array;
}
export interface TextureBakeChannel {
    readonly source: number | null;
    readonly channel: 0 | 1 | 2 | 3;
    readonly constant: number;
    readonly invert: boolean;
}
export interface TextureBakeSampler {
    readonly magFilter: 9728 | 9729;
    readonly minFilter: 9728 | 9729 | 9984 | 9985 | 9986 | 9987;
    readonly wrapS: 33071 | 33648 | 10497;
    readonly wrapT: 33071 | 33648 | 10497;
}
export interface BakedTexture {
    readonly width: number;
    readonly height: number;
    readonly colorSpace: TextureColorSpace;
    readonly sampler: TextureBakeSampler;
    readonly byteLength: number;
    readonly closed: boolean;
}
interface State {
    pixels: Uint8Array | null;
    width: number;
    height: number;
    colorSpace: TextureColorSpace;
    sampler: TextureBakeSampler;
    closed: boolean;
}
const states = new WeakMap<BakedTexture, State>();
/** AX-ADB-062 */
export function bakeTextureChannels(sources: readonly TextureBakeSource[], channels: readonly [
    TextureBakeChannel,
    TextureBakeChannel,
    TextureBakeChannel,
    TextureBakeChannel
], colorSpace: TextureColorSpace, sampler: TextureBakeSampler): BakedTexture {
    if (!Array.isArray(sources) || !Object.isFrozen(sources) || sources.length > 16 || !Array.isArray(channels)
        || !Object.isFrozen(channels) || channels.length !== 4 || !["linear", "srgb"].includes(colorSpace)
        || !Object.isFrozen(sampler) || ![9728, 9729].includes(sampler.magFilter)
        || ![9728, 9729, 9984, 9985, 9986, 9987].includes(sampler.minFilter)
        || ![33071, 33648, 10497].includes(sampler.wrapS) || ![33071, 33648, 10497].includes(sampler.wrapT))
        throw new RangeError("texture bake definition is invalid");
    let width = 1, height = 1, sourceIndex = 0;
    for (const source of sources) {
        if (!Object.isFrozen(source) || !Number.isInteger(source.width) || !Number.isInteger(source.height)
            || source.width < 1 || source.height < 1 || source.width > 8192 || source.height > 8192
            || !(source.pixels instanceof Uint8Array) || source.pixels.length !== source.width * source.height * 4)
            throw new RangeError("texture bake source is invalid");
        if (sourceIndex > 0) {
            if (source.width !== width || source.height !== height)
                throw new RangeError("texture bake source dimensions differ");
        }
        width = source.width;
        height = source.height;
        sourceIndex += 1;
    }
    for (const channel of channels)
        if (!Object.isFrozen(channel) || channel.source !== null && (!Number.isInteger(channel.source) || channel.source < 0
            || channel.source >= sources.length) || !Number.isInteger(channel.channel) || channel.channel < 0 || channel.channel > 3
            || !Number.isInteger(channel.constant) || channel.constant < 0 || channel.constant > 255 || typeof channel.invert !== "boolean")
            throw new RangeError("texture bake channel is invalid");
    const pixels = new Uint8Array(width * height * 4);
    for (let pixel = 0; pixel < width * height; pixel += 1)
        for (let output = 0; output < 4; output += 1) {
            const channel = channels[output]!, source = channel.source === null ? null : sources[channel.source]!;
            const value = source === null ? channel.constant : source.pixels[pixel * 4 + channel.channel]!;
            pixels[pixel * 4 + output] = channel.invert ? 255 - value : value;
        }
    const ownedSampler = Object.freeze({ ...sampler }), state: State = { pixels, width, height, colorSpace,
        sampler: ownedSampler, closed: false };
    let facade: BakedTexture;
    facade = Object.freeze(Object.defineProperties({}, { width: { enumerable: true, get: () => state.closed ? 0 : state.width },
        height: { enumerable: true, get: () => state.closed ? 0 : state.height }, colorSpace: { enumerable: true, value: colorSpace },
        sampler: { enumerable: true, value: ownedSampler }, byteLength: { enumerable: true, get: () => state.closed ? 0 : state.pixels!.byteLength },
        closed: { enumerable: true, get: () => state.closed } })) as BakedTexture;
    states.set(facade, state);
    return facade;
}
/** AX-ADB-063 */
export function copyBakedTexturePixels(owner: BakedTexture): Uint8Array {
    const state = states.get(owner);
    if (state === undefined || state.closed || !Object.isFrozen(owner))
        throw new TypeError("baked texture is closed or foreign");
    return state.pixels!.slice();
}
/** AX-ADB-064 */
export function destroyBakedTexture(owner: BakedTexture): void {
    const state = states.get(owner);
    if (state === undefined || !Object.isFrozen(owner))
        throw new TypeError("baked texture is foreign");
    if (state.closed)
        return;
    state.pixels = null;
    state.width = 0;
    state.height = 0;
    state.closed = true;
}
/** AX-ADB-065 */
export function generateProceduralTexture(width: number, height: number,
seed: number, scale: number, kind: "checker" | "noise" | "gradient", colorSpace: TextureColorSpace, sampler: TextureBakeSampler): BakedTexture {
    if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1 || width > 8192 || height > 8192
        || width * height > 16777216 || !Number.isSafeInteger(seed) || seed < 0 || seed > 0xffffffff
        || !Number.isInteger(scale) || scale < 1 || scale > 1024 || !["checker", "noise", "gradient"].includes(kind))
        throw new RangeError("procedural texture definition is invalid");
    const pixels = new Uint8Array(width * height * 4);
    for (let y = 0; y < height; y += 1)
        for (let x = 0; x < width; x += 1) {
            let value: number;
            if (kind === "checker")
                value = ((Math.floor(x / scale) + Math.floor(y / scale)) & 1) === 0 ? 48 : 208;
            else if (kind === "gradient")
                value = width === 1 ? 0 : Math.round(x / (width - 1) * 255);
            else {
                let hash = (seed ^ Math.imul(x + 1, 0x9e3779b1) ^ Math.imul(y + 1, 0x85ebca77)) >>> 0;
                hash ^= hash >>> 16;
                hash = Math.imul(hash, 0x7feb352d);
                hash ^= hash >>> 15;
                value = hash >>> 24;
            }
            const offset = (y * width + x) * 4;
            pixels[offset] = value;
            pixels[offset + 1] = value;
            pixels[offset + 2] = value;
            pixels[offset + 3] = 255;
        }
    const source
    = Object.freeze({ width, height, pixels }), map = (channel: 0 | 1 | 2 | 3) => Object.freeze({ source: 0, channel, constant: 0, invert: false });
    return bakeTextureChannels(Object.freeze([source]), Object.freeze([map(0), map(1), map(2), map(3)]), colorSpace, sampler);
}
/** AX-ADB-066 */
export function encodeBakedTextureArtifact(owner: BakedTexture): Uint8Array {
    const state = states.get(owner);
    if (state === undefined || state.closed || !Object.isFrozen(owner))
        throw new TypeError("baked texture is closed or foreign");
    const output = new Uint8Array(24 + state.pixels!.length), view = new DataView(output.buffer);
    output.set([65, 88, 84, 69, 88, 49], 0);
    view.setUint16(6, state.width, true);
    view.setUint16(8, state.height, true);
    output[10] = state.colorSpace === "srgb" ? 1 : 0;
    view.setUint16(12, state.sampler.magFilter, true);
    view.setUint16(14, state.sampler.minFilter, true);
    view.setUint16(16, state.sampler.wrapS, true);
    view.setUint16(18, state.sampler.wrapT, true);
    view.setUint32(20, state.pixels!.length, true);
    output.set(state.pixels!, 24);
    return output;
}
/** AX-ADB-067 */
export function decodeBakedTextureArtifact(bytes: Uint8Array): BakedTexture {
    if (!(bytes instanceof Uint8Array) || bytes.length < 28 || bytes.length > 67108888
        || ![65, 88, 84, 69, 88, 49].every((value, index) => bytes[index] === value))
        throw new RangeError("baked texture artifact is invalid");
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength), width = view.getUint16(6, true), height = view.getUint16(8, true);
    const length = view.getUint32(20, true), colorSpace = bytes[10] === 1 ? "srgb" : bytes[10] === 0 ? "linear" : null;
    if (width < 1 || height < 1 || width * height * 4 !== length || bytes.length !== 24 + length || colorSpace === null
        || bytes[11] !== 0)
        throw new RangeError("baked texture artifact layout is invalid");
    const sampler = Object.freeze({ magFilter: view.getUint16(12, true) as TextureBakeSampler["magFilter"],
        minFilter: view.getUint16(14, true) as TextureBakeSampler["minFilter"], wrapS: view.getUint16(16, true) as TextureBakeSampler["wrapS"],
        wrapT: view.getUint16(18, true) as TextureBakeSampler["wrapT"] });
    const source = Object.freeze({
        width, height, pixels: bytes.slice(24)
    }), map = (channel: 0 | 1 | 2 | 3) => Object.freeze({ source: 0, channel, constant: 0, invert: false });
    return bakeTextureChannels(Object.freeze([source]), Object.freeze([map(0), map(1), map(2), map(3)]), colorSpace, sampler);
}
