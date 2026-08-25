export type AudioBus = "master" | "music" | "ambience" | "dialogue" | "effects" | "ui" | "accessibility";
export type AudioSpatialMode = "none" | "equalpower" | "hrtf";
export interface AudioGraph {
    readonly maximumVoices: number;
    readonly maximumDecodedBytes: number;
    readonly closed: boolean;
    readonly byteLength: number;
}
export interface AudioVoiceRequest {
    readonly assetId: string;
    readonly bus: Exclude<AudioBus, "master">;
    readonly priority: number;
    readonly protected: boolean;
    readonly gain: number;
    readonly pitch: number;
    readonly loop: boolean;
    readonly offset: number;
    readonly when: number;
    readonly spatialMode: AudioSpatialMode;
    readonly x: number;
    readonly y: number;
    readonly z: number;
    readonly referenceDistance: number;
    readonly maximumDistance: number;
}
export interface AudioGraphSnapshot {
    readonly contextState: string;
    readonly activeVoices: number;
    readonly maximumVoices: number;
    readonly decodedAssets: number;
    readonly streamedAssets: number;
    readonly decodedBytes: number;
    readonly maximumDecodedBytes: number;
    readonly steals: number;
    readonly drops: number;
    readonly resumeFailures: number;
    readonly generation: number;
    readonly buses: ReadonlyArray<Readonly<{
        bus: AudioBus;
        gain: number;
        muted: boolean;
    }>>;
}
interface Asset {
    readonly buffer: AudioBuffer;
    readonly bytes: number;
    readonly duration: number;
}
interface Voice {
    generation: number;
    assetId: string;
    priority: number;
    protected: boolean;
    sequence: number;
    source: AudioBufferSourceNode | null;
    gain: GainNode | null;
    panner: PannerNode | null;
}
interface Stream {
    readonly element: HTMLMediaElement;
    readonly source: MediaElementAudioSourceNode;
    readonly gain: GainNode;
    generation: number;
}
interface State {
    context: AudioContext;
    buses: Record<AudioBus, GainNode>;
    gains: Float32Array;
    muted: Uint8Array;
    voices: Voice[];
    assets: Map<string, Asset>;
    streams: Map<string, Stream>;
    decoding: Set<string>;
    decodedBytes: number;
    maximumDecodedBytes: number;
    activeVoices: number;
    sequence: number;
    steals: number;
    drops: number;
    resumeFailures: number;
    generation: number;
    resumePromise: Promise<boolean> | null;
    closed: boolean;
}
const busNames = ["master", "music", "ambience", "dialogue", "effects", "ui", "accessibility"] as const;
const childBusNames = ["music", "ambience", "dialogue", "effects", "ui", "accessibility"] as const;
const states = new WeakMap<AudioGraph, State>();
function requireGraph(owner: AudioGraph): State {
    const state = states.get(owner);
    if (state === undefined || state.closed || !Object.isFrozen(owner))
        throw new TypeError("audio graph is closed or foreign");
    return state;
}
function requireAssetId(value: string): void {
    if (typeof value !== "string" || !/^[0-9a-f]{32}$/u.test(value))
        throw new RangeError("audio asset ID is invalid");
}
function disconnect(node: AudioNode | null): void {
    if (node === null)
        return;
    try {
        node.disconnect();
    }
    catch { /* already detached */ }
}
function releaseVoice(state: State, slot: number, stop: boolean): void {
    const voice = state.voices[slot]!;
    if (voice.source === null)
        return;
    const source = voice.source, gain = voice.gain, panner = voice.panner;
    voice.source = null;
    voice.gain = null;
    voice.panner = null;
    voice.assetId = "";
    state.activeVoices -= 1;
    if (stop)
        try {
            source.stop();
        }
        catch { /* already ended */ }
    disconnect(source);
    disconnect(panner);
    disconnect(gain);
}
function decodeHandle(owner: AudioGraph, handle: number): [
    State,
    number
] | null {
    const state = requireGraph(owner);
    if (!Number.isSafeInteger(handle) || handle <= 0)
        return null;
    const slot = (handle - 1) & 255, generation = Math.floor((handle - 1) / 256);
    if (slot >= state.voices.length)
        return null;
    const voice = state.voices[slot]!;
    return voice.source !== null && voice.generation === generation ? [state, slot] : null;
}
/** AX-AUD-001 */
export function createAudioGraph(context: AudioContext, maximumVoices: number, maximumDecodedBytes: number): AudioGraph {
    if (context === null || typeof context !== "object" || typeof context.createGain !== "function" || typeof context.resume !== "function"
        || !Number.isInteger(maximumVoices) || maximumVoices < 1 || maximumVoices > 256 || !Number.isSafeInteger(maximumDecodedBytes)
        || maximumDecodedBytes < 1 || maximumDecodedBytes > 268435456)
        throw new RangeError("audio graph configuration is invalid");
    const created: GainNode[] = [];
    try {
        const buses = {} as Record<AudioBus, GainNode>;
        for (const name of busNames) {
            const node = context.createGain();
            if (node === null)
                throw new Error("audio gain allocation failed");
            buses[name] = node;
            created.push(node);
        }
        for (const name of childBusNames)
            buses[name].connect(buses.master);
        buses.master.connect(context.destination);
        let state: State;
        const owner = Object.freeze(Object.defineProperties({}, {
            maximumVoices: { enumerable: true, value: maximumVoices }, maximumDecodedBytes: { enumerable: true, value: maximumDecodedBytes },
            closed: { enumerable: true, get: () => state.closed }, byteLength: { enumerable: true,
                get: () => state.closed ? 0 : 128 + maximumVoices * 48 + state.assets.size * 48 }
        })) as AudioGraph;
        const voices: Voice[] = Array.from({ length: maximumVoices }, () => ({ generation: 0, assetId: "", priority: 0,
            protected: false, sequence: 0, source: null, gain: null, panner: null }));
        state = { context, buses, gains: new Float32Array([1, 1, 1, 1, 1, 1, 1]), muted: new Uint8Array(7), voices,
            assets: new Map(), streams: new Map(), decoding: new Set(), decodedBytes: 0, maximumDecodedBytes, activeVoices: 0, sequence: 0,
            steals: 0, drops: 0, resumeFailures: 0, generation: 0, resumePromise: null, closed: false };
        states.set(owner, state);
        return owner;
    }
    catch (error) {
        for (const node of created)
            disconnect(node);
        throw error;
    }
}
/** AX-AUD-002 */
export function resumeAudioGraph(owner: AudioGraph): Promise<boolean> {
    const state = requireGraph(owner);
    if (state.context.state === "running")
        return Promise.resolve(true);
    if (state.context.state === "closed")
        return Promise.resolve(false);
    if (state.resumePromise !== null)
        return state.resumePromise;
    const promise = state.context.resume().then(() => !state.closed && state.context.state === "running", () => {
        if (!state.closed)
            state.resumeFailures += 1;
        return false;
    }).finally(() => {
        if (state.resumePromise === promise)
            state.resumePromise = null;
    });
    state.resumePromise = promise;
    return promise;
}
/** AX-AUD-003 */
export function setAudioBusGain(owner: AudioGraph, bus: AudioBus, gain: number, muted: boolean): void {
    const state = requireGraph(owner), index = busNames.indexOf(bus);
    if (index < 0 || !Number.isFinite(gain) || gain < 0 || gain > 4 || typeof muted !== "boolean")
        throw new RangeError("audio bus setting is invalid");
    const value = Math.fround(gain);
    if (state.gains[index] === value && state.muted[index] === +muted)
        return;
    state.gains[index] = value;
    state.muted[index] = +muted;
    state.buses[bus].gain.setValueAtTime(muted ? 0 : value, state.context.currentTime);
    state.generation += 1;
}
/** AX-AUD-004 */
export async function decodeAudioAsset(owner: AudioGraph, assetId: string, bytes: Uint8Array): Promise<number> {
    const state = requireGraph(owner);
    requireAssetId(assetId);
    if (!(bytes instanceof Uint8Array) || bytes.byteLength < 1 || bytes.byteLength > 67108864)
        throw new RangeError("encoded audio bytes are invalid");
    if (state.assets.has(assetId) || state.decoding.has(assetId))
        throw new RangeError("audio asset ID already exists");
    state.decoding.add(assetId);
    const copy = bytes.slice().buffer;
    try {
        const buffer = await state.context.decodeAudioData(copy);
        if (state.closed)
            throw new Error("audio graph closed during decode");
        const channels = buffer.numberOfChannels, rate = buffer.sampleRate, duration = buffer.duration, length = buffer.length, modeled = length * channels * 4;
        if (!Number.isFinite(duration) || duration <= 0 || !Number.isInteger(channels) || channels < 1 || channels > 8
            || !Number.isFinite(rate) || rate < 8000 || rate > 384000 || !Number.isSafeInteger(modeled) || modeled < 1
            || state.decodedBytes + modeled > state.maximumDecodedBytes)
            throw new RangeError("decoded audio exceeds validated limits");
        state.assets.set(assetId, { buffer, bytes: modeled, duration });
        state.decodedBytes += modeled;
        state.generation += 1;
        return modeled;
    }
    finally {
        state.decoding.delete(assetId);
    }
}
/** AX-AUD-005 */
export function releaseAudioAsset(owner: AudioGraph, assetId: string): boolean {
    const state = requireGraph(owner);
    requireAssetId(assetId);
    const asset = state.assets.get(assetId);
    if (asset === undefined)
        return false;
    for (let slot = 0; slot < state.voices.length; slot += 1)
        if (state.voices[slot]!.assetId === assetId)
            releaseVoice(state, slot, true);
    state.assets.delete(assetId);
    state.decodedBytes -= asset.bytes;
    state.generation += 1;
    return true;
}
/** AX-AUD-006 */
export function playAudioVoice(owner: AudioGraph, request: AudioVoiceRequest): number {
    const state = requireGraph(owner);
    if (!Object.isFrozen(request))
        throw new TypeError("audio voice request must be frozen");
    requireAssetId(request.assetId);
    const asset = state.assets.get(request
        .assetId), busValid = childBusNames.includes(request.bus), spatialValid = request.spatialMode === "none" || request.spatialMode === "equalpower"
        || request.spatialMode === "hrtf";
    if (asset === undefined || !busValid || !Number.isInteger(request.priority) || request.priority < 0
        || request.priority > 255 || typeof request.protected !== "boolean" || !Number.isFinite(request.gain) || request.gain < 0 || request.gain > 4
        || !Number.isFinite(request.pitch) || request.pitch < .25 || request.pitch > 4 || typeof request.loop !== "boolean"
        || !Number.isFinite(request.offset) || request.offset < 0 || request.offset > asset.duration || !Number.isFinite(request.when)
        || request.when < state.context.currentTime || request.when > state.context.currentTime + 60 || !spatialValid
        || ![request.x, request.y, request.z].every(value => Number.isFinite(value) && Math.abs(value) <= 100000)
        || !Number.isFinite(request.referenceDistance) || request.referenceDistance <= 0 || request.referenceDistance > 10000
        || !Number.isFinite(request.maximumDistance) || request.maximumDistance < request.referenceDistance || request.maximumDistance > 1000000)
        throw new RangeError("audio voice request is invalid");
    let slot = state.voices.findIndex(voice => voice.source === null);
    if (slot < 0) {
        let candidate = -1;
        for (let index = 0; index < state.voices.length; index += 1) {
            const voice = state.voices[index]!;
            if (voice.protected)
                continue;
            if (candidate < 0)
                candidate = index;
            else {
                const selected = state.voices[candidate]!;
                if (voice.priority < selected.priority || voice.priority === selected.priority && (voice.sequence < selected.sequence
                    || voice.sequence === selected.sequence && index < candidate))
                    candidate = index;
            }
        }
        if (candidate < 0 || request.priority <= state.voices[candidate]!.priority) {
            state.drops += 1;
            return 0;
        }
        slot = candidate;
    }
    let source: AudioBufferSourceNode | null = null, gain: GainNode | null = null, panner: PannerNode | null = null;
    try {
        source = state.context.createBufferSource();
        gain = state.context.createGain();
        source.buffer = asset.buffer;
        source.loop = request.loop;
        source.playbackRate.setValueAtTime(request.pitch, state.context.currentTime);
        gain.gain.setValueAtTime(request.gain, state.context.currentTime);
        if (request.spatialMode !== "none") {
            panner = state.context.createPanner();
            panner.panningModel = request.spatialMode === "hrtf" ? "HRTF" : "equalpower";
            panner.distanceModel = "inverse";
            panner.refDistance = request.referenceDistance;
            panner.maxDistance = request.maximumDistance;
            panner.positionX.setValueAtTime(request.x, state.context.currentTime);
            panner.positionY.setValueAtTime(request.y, state.context.currentTime);
            panner.positionZ.setValueAtTime(request.z, state.context.currentTime);
            source.connect(gain);
            gain.connect(panner);
            panner.connect(state.buses[request.bus]);
        }
        else {
            source.connect(gain);
            gain.connect(state.buses[request.bus]);
        }
        source.start(request.when, request.offset);
    }
    catch (error) {
        disconnect(source);
        disconnect(gain);
        disconnect(panner);
        throw error;
    }
    if (state.voices[slot]!.source !== null) {
        releaseVoice(state, slot, true);
        state.steals += 1;
    }
    const voice = state.voices[slot]!;
    voice.generation = voice.generation >= 0x1fffffff ? 1 : voice.generation + 1;
    voice.assetId = request.assetId;
    voice.priority = request.priority;
    voice.protected = request.protected;
    voice.sequence = ++state.sequence;
    voice.source = source;
    voice.gain = gain;
    voice.panner = panner;
    state.activeVoices += 1;
    state.generation += 1;
    const generation = voice.generation;
    source.onended = () => {
        if (!state.closed && voice.source === source && voice.generation === generation)
            releaseVoice(state, slot, false);
    };
    return generation * 256 + slot + 1;
}
/** AX-AUD-007 */
export function stopAudioVoice(owner: AudioGraph, handle: number, fadeSeconds: number): boolean {
    const decoded = decodeHandle(owner, handle);
    if (!Number.isFinite(fadeSeconds) || fadeSeconds < 0 || fadeSeconds > 1)
        throw new RangeError("audio fade is invalid");
    if (decoded === null)
        return false;
    const [state, slot] = decoded, voice = state.voices[slot]!;
    if (fadeSeconds === 0)
        releaseVoice(state, slot, true);
    else {
        const end = state.context.currentTime + fadeSeconds;
        voice.gain!.gain.cancelScheduledValues(state.context.currentTime);
        voice.gain!.gain.linearRampToValueAtTime(0, end);
        voice.source!.stop(end);
    }
    state.generation += 1;
    return true;
}
/** AX-AUD-008 */
export function setAudioListener(owner: AudioGraph, position: Float32Array, forward: Float32Array, up: Float32Array): void {
    const state = requireGraph(owner);
    if (!(position instanceof Float32Array) || position.length !== 3 || !(forward instanceof Float32Array) || forward.length !== 3
        || !(up instanceof Float32Array) || up.length !== 3 || ![...position, ...forward, ...up].every(value => Number.isFinite(value)
        && Math.abs(value) <= 100000))
        throw new RangeError("audio listener vectors are invalid");
    const fl = Math.hypot(...forward), ul = Math.hypot(...up), cross
    = Math.hypot(forward[1]! * up[2]! - forward[2]! * up[1]!, forward[2]! * up[0]! - forward[0]! * up[2]!, forward[0]! * up[1]! - forward[1]! * up[0]!);
    if (fl < 1e-6 || ul < 1e-6 || cross / (fl * ul) < 1e-4)
        throw new RangeError("audio listener orientation is degenerate");
    const listener = state.context.listener, time = state.context.currentTime;
    listener.positionX.setValueAtTime(position[0]!, time);
    listener.positionY.setValueAtTime(position[1]!, time);
    listener.positionZ.setValueAtTime(position[2]!, time);
    listener.forwardX.setValueAtTime(forward[0]! / fl, time);
    listener.forwardY.setValueAtTime(forward[1]! / fl, time);
    listener.forwardZ.setValueAtTime(forward[2]! / fl, time);
    listener.upX.setValueAtTime(up[0]! / ul, time);
    listener.upY.setValueAtTime(up[1]! / ul, time);
    listener.upZ.setValueAtTime(up[2]! / ul, time);
}
/** AX-AUD-009 */
export function readAudioSnapshot(owner: AudioGraph): AudioGraphSnapshot {
    const state = requireGraph(owner);
    return Object.freeze({
        contextState: state.context.state, activeVoices: state.activeVoices, maximumVoices: state.voices.length, decodedAssets: state.assets.size,
        streamedAssets: state.streams.size,
        decodedBytes: state.decodedBytes, maximumDecodedBytes: state.maximumDecodedBytes, steals: state.steals, drops: state.drops,
        resumeFailures: state.resumeFailures, generation: state.generation, buses: Object.freeze(busNames.map((bus, index) => Object.freeze({
            bus, gain: state.gains[index]!, muted: state.muted[index] === 1
        })))
    });
}
/** AX-AUD-010 */
export function destroyAudioGraph(owner: AudioGraph): void {
    const state = states.get(owner);
    if (state === undefined || !Object.isFrozen(owner))
        throw new TypeError("audio graph is foreign");
    if (state.closed)
        return;
    state.closed = true;
    for (let slot = 0; slot < state.voices.length; slot += 1)
        releaseVoice(state, slot, true);
    state.assets.clear();
    state.decoding.clear();
    state.decodedBytes = 0;
    for (const stream of state.streams.values()) {
        stream.element.pause();
        disconnect(stream.source);
        disconnect(stream.gain);
    }
    state.streams.clear();
    for (const bus of busNames)
        disconnect(state.buses[bus]);
}
/** AX-AUD-011 */
export function registerAudioStream(owner:
AudioGraph, assetId: string, element: HTMLMediaElement, bus: "music" | "ambience" | "dialogue", gainValue: number): void {
    const state = requireGraph(owner);
    requireAssetId(assetId);
    if (!(element instanceof HTMLMediaElement) || !element.isConnected || !["music", "ambience", "dialogue"].includes(bus)
        || !Number.isFinite(gainValue) || gainValue < 0 || gainValue > 4 || state.assets.has(assetId) || state.streams.has(assetId)
        || state.streams.size >= 4)
        throw new RangeError("audio stream registration is invalid");
    let source: MediaElementAudioSourceNode | null = null, gain: GainNode | null = null;
    try {
        source = state.context.createMediaElementSource(element);
        gain = state.context.createGain();
        gain.gain.setValueAtTime(gainValue, state.context.currentTime);
        source.connect(gain);
        gain.connect(state.buses[bus]);
    }
    catch (error) {
        disconnect(source);
        disconnect(gain);
        throw error;
    }
    state.streams.set(assetId, { element, source, gain, generation: 1 });
    state.generation += 1;
}
/** AX-AUD-012 */
export async function controlAudioStream(owner: AudioGraph, assetId: string, action: "play" | "pause" | "seek", time: number): Promise<boolean> {
    const state = requireGraph(owner);
    requireAssetId(assetId);
    const stream = state.streams.get(assetId);
    if (stream === undefined || !Number.isFinite(time) || action !== "play" && action !== "pause" && action !== "seek"
        || action !== "seek" && time !== 0 || action === "seek" && (time < 0 || !Number.isFinite(stream.element.duration)
        || time > stream.element.duration))
        throw new RangeError("audio stream control is invalid");
    const generation = stream.generation;
    try {
        if (action === "play")
            await stream.element.play();
        else if (action === "pause")
            stream.element.pause();
        else
            stream.element.currentTime = time;
        return !state.closed && state.streams.get(assetId) === stream && stream.generation === generation;
    }
    catch {
        if (!state.closed)
            state.drops += 1;
        return false;
    }
}
/** AX-AUD-013 */
export function releaseAudioStream(owner: AudioGraph, assetId: string): boolean {
    const state = requireGraph(owner);
    requireAssetId(assetId);
    const stream = state.streams.get(assetId);
    if (stream === undefined)
        return false;
    state.streams.delete(assetId);
    stream.generation += 1;
    stream.element.pause();
    disconnect(stream.source);
    disconnect(stream.gain);
    state.generation += 1;
    return true;
}
