import { createAudioGraph, decodeAudioAsset, destroyAudioGraph, playAudioVoice, readAudioSnapshot, releaseAudioAsset,
registerAudioStream, controlAudioStream, releaseAudioStream, resumeAudioGraph, setAudioBusGain, type AudioGraph } from "../audio/audio-graph.ts";
import { addAudioClockSample, createAudioClockMap, destroyAudioClockMap, mapPerformanceToAudioTime, type AudioClockMap } from "../audio/audio-clock-map.ts";
export interface AudioUi {
    readonly closed: boolean;
}
interface State {
    enable: HTMLButtonElement;
    importInput: HTMLInputElement;
    play: HTMLButtonElement;
    volume: HTMLInputElement;
    captions: HTMLInputElement;
    caption: HTMLOutputElement;
    status: HTMLOutputElement;
    context: AudioContext | null;
    graph: AudioGraph | null;
    assetId: string | null;
    generation: number;
    captionTimer: number;
    closed: boolean;
    streamElement: HTMLAudioElement | null;
    streamUrl: string | null;
    clock: AudioClockMap;
    clockPerformance: number;
    enableListener: () => void;
    importListener: () => void;
    playListener: () => void;
    volumeListener: () => void;
}
const states = new WeakMap<AudioUi, State>(), diagnosticAssetId = "00000000000000000000000000000001";
function requireAudioUiElement<T extends Element>(value: T, constructor: {
    new (...args: never[]): T;
}, seen: Set<Element>): T {
    if (!(value instanceof constructor) || !value.isConnected || seen.has(value))
        throw new TypeError("audio UI element is invalid");
    seen.add(value);
    return value;
}
function createDiagnosticWave(): Uint8Array {
    const sampleRate = 8000, samples = 1600, bytes = new Uint8Array(44 + samples * 2), view = new DataView(bytes.buffer);
    const text = (offset: number, value: string) => {
        for (let index = 0; index < value.length; index += 1)
            bytes[offset + index] = value.charCodeAt(index);
    };
    text(0, "RIFF");
    view.setUint32(4, bytes.length - 8, true);
    text(8, "WAVEfmt ");
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true);
    view.setUint16(22, 1, true);
    view.setUint32(24, sampleRate, true);
    view.setUint32(28, sampleRate * 2, true);
    view.setUint16(32, 2, true);
    view.setUint16(34, 16, true);
    text(36, "data");
    view.setUint32(40, samples * 2, true);
    for (let index = 0; index < samples; index += 1) {
        const envelope
        = Math.min(1, index / 80, (samples - index) / 160), sample = Math.round(Math.sin(index * Math.PI * 2 * 440 / sampleRate) * envelope * 8192);
        view.setInt16(44 + index * 2, sample, true);
    }
    return bytes;
}
async function audioAssetIdentity(bytes: Uint8Array): Promise<string> {
    const digest = await crypto.subtle.digest("SHA-256", bytes.slice().buffer), values = new Uint8Array(digest);
    let result = "";
    for (let index = 0; index < 16; index += 1)
        result += values[index]!.toString(16).padStart(2, "0");
    return result;
}
function releaseActiveAudio(state: State): void {
    if (state.graph === null || state.assetId === null)
        return;
    if (state.streamElement === null)
        releaseAudioAsset(state.graph, state.assetId);
    else {
        releaseAudioStream(state.graph, state.assetId);
        state.streamElement.remove();
        if (state.streamUrl !== null)
            URL.revokeObjectURL(state.streamUrl);
        state.streamElement = null;
        state.streamUrl = null;
    }
    state.assetId = null;
}
/** AX-APP-129 */
export function initializeAudioUi(enable: HTMLButtonElement, importInput: HTMLInputElement,
play: HTMLButtonElement, volume: HTMLInputElement, captions: HTMLInputElement, caption: HTMLOutputElement, status: HTMLOutputElement): AudioUi {
    const seen = new Set<Element>();
    requireAudioUiElement(enable, HTMLButtonElement, seen);
    requireAudioUiElement(importInput, HTMLInputElement, seen);
    requireAudioUiElement(play, HTMLButtonElement, seen);
    requireAudioUiElement(volume, HTMLInputElement, seen);
    requireAudioUiElement(captions, HTMLInputElement, seen);
    requireAudioUiElement(caption, HTMLOutputElement, seen);
    requireAudioUiElement(status, HTMLOutputElement, seen);
    if (importInput.type !== "file" || volume.type !== "range" || captions.type !== "checkbox")
        throw new TypeError("audio UI control type is invalid");
    let state: State;
    const owner = Object.freeze(Object.defineProperty({}, "closed", { enumerable: true, get: () => state.closed })) as AudioUi;
    const enableAudio = async (): Promise<void> => {
        const token = state.generation;
        try {
            if (state.graph === null) {
                const context = new AudioContext(), graph = createAudioGraph(context, 32, 67108864);
                if (state.closed || token !== state.generation) {
                    destroyAudioGraph(graph);
                    void context.close();
                    return;
                }
                state.context = context;
                state.graph = graph;
            }
            const running = await resumeAudioGraph(state.graph);
            if (state.closed || token !== state.generation)
                return;
            if (!running) {
                state.status.textContent = "Audio is waiting for browser permission.";
                return;
            }
            if (state.assetId === null) {
                await decodeAudioAsset(state.graph, diagnosticAssetId, createDiagnosticWave());
                if (state.closed || token !== state.generation)
                    return;
                state.assetId = diagnosticAssetId;
            }
            const snapshot = readAudioSnapshot(state.graph);
            state.status.textContent = `Audio ready · ${snapshot.maximumVoices} voices · `
                + `${Math.round(snapshot.maximumDecodedBytes / 1048576)} MiB decoded budget`;
            state.enable.textContent = "Audio enabled";
        }
        catch (error) {
            if (!state.closed && token === state.generation)
                state.status.textContent = `Audio unavailable: `
                    + `${error instanceof Error ? error.message : "unknown error"}`;
        }
    };
    const importAudio = async (): Promise<void> => {
        const file = state.importInput.files?.[0];
        state.importInput.value = "";
        if (file === undefined)
            return;
        if (file.size < 1 || file.size > 67108864) {
            state.status.textContent = "Audio file must be between 1 byte and 64 MiB.";
            return;
        }
        await enableAudio();
        if (state.graph === null || state.closed)
            return;
        const token = state.generation;
        try {
            const bytes = new Uint8Array(await file.arrayBuffer()), assetId = await audioAssetIdentity(bytes);
            if (state.closed || token !== state.generation)
                return;
            if (assetId !== state.assetId) {
                if (file.size <= 8388608)
                    await decodeAudioAsset(state.graph, assetId, bytes);
                else {
                    const url = URL.createObjectURL(file), element = new Audio(url);
                    element.hidden = true;
                    element.preload = "metadata";
                    document.body.append(element);
                    try {
                        registerAudioStream(state.graph, assetId, element, "music", 1);
                    }
                    catch (error) {
                        element.remove();
                        URL.revokeObjectURL(url);
                        throw error;
                    }
                    if (state.closed || token !== state.generation) {
                        releaseAudioStream(state.graph, assetId);
                        element.remove();
                        URL.revokeObjectURL(url);
                        return;
                    }
                    releaseActiveAudio(state);
                    state.streamElement = element;
                    state.streamUrl = url;
                }
                if (state.closed || token !== state.generation)
                    return;
                if (state.assetId !== null)
                    releaseActiveAudio(state);
                state.assetId = assetId;
            }
            state.status.textContent = `${file.name} ready · ${(file.size / 1048576).toFixed(2)} MiB encoded`;
        }
        catch (error) {
            if (!state.closed && token === state.generation)
                state.status.textContent = `Audio import failed: `
                    + `${error instanceof Error ? error.message : "unknown error"}`;
        }
    };
    const playAudio = (): void => {
        if (state.captionTimer !== 0)
            clearTimeout(state.captionTimer);
        if (state.captions.checked) {
            state.caption.textContent = "Test sound";
            state.captionTimer = window.setTimeout(() => {
                if (!state.closed)
                    state.caption.textContent = "";
            }, 1200);
        }
        if (state.graph === null || state.assetId === null) {
            state.status.textContent = "Enable audio to hear the test sound.";
            return;
        }
        try {
            const snapshot = readAudioSnapshot(state.graph);
            if (snapshot.contextState !== "running") {
                state.status.textContent = "Enable audio to resume sound.";
                return;
            }
            if (state.streamElement !== null) {
                void controlAudioStream(state.graph, state.assetId, "play", 0).then(played => {
                    if (!state.closed)
                        state.status.textContent = played ? "Stream playing." : "Stream playback was blocked.";
                });
                return;
            }
            const now = Math.max(performance.now(), state.clockPerformance + .001);
            state.clockPerformance = now;
            addAudioClockSample(state.clock, now, state.context!.currentTime);
            const when = mapPerformanceToAudioTime(state.clock, now, state.context!.currentTime);
            playAudioVoice(state.graph, Object.freeze({ assetId: state.assetId, bus: "effects" as const, priority: 128, protected: false, gain: .4,
                pitch: 1, loop: false, offset: 0, when, spatialMode: "none" as const, x: 0, y: 0, z: 0,
                referenceDistance: 1, maximumDistance: 100 }));
            state.status.textContent = "Test sound playing.";
        }
        catch (error) {
            state.status.textContent = `Audio playback failed: ${error instanceof Error ? error.message : "unknown error"}`;
        }
    };
    const audioVolumeChanged = (): void => {
        if (state.graph === null)
            return;
        try {
            setAudioBusGain(state.graph, "master", Number(state.volume.value), false);
        }
        catch (error) {
            state.status.textContent = `Volume failed: ${error instanceof Error ? error.message : "unknown error"}`;
        }
    };
    state = { enable, importInput, play, volume, captions, caption, status, context: null, graph: null, assetId: null, generation: 0,
        streamElement: null, streamUrl: null, clock: createAudioClockMap(), clockPerformance: -.001,
        captionTimer: 0, closed: false, enableListener: () => { void enableAudio(); }, importListener: () => { void importAudio(); },
        playListener: playAudio, volumeListener: audioVolumeChanged };
    states.set(owner, state);
    enable.addEventListener("click", state.enableListener);
    importInput.addEventListener("change", state.importListener);
    play.addEventListener("click", state.playListener);
    volume.addEventListener("input", state.volumeListener);
    status.textContent = "Audio disabled until you choose Enable audio.";
    return owner;
}
/** AX-APP-130 */
export function destroyAudioUi(owner: AudioUi): void {
    const state = states.get(owner);
    if (state === undefined || !Object.isFrozen(owner))
        throw new TypeError("audio UI is foreign");
    if (state.closed)
        return;
    state.closed = true;
    state.generation += 1;
    state.enable.removeEventListener("click", state.enableListener);
    state.importInput.removeEventListener("change", state.importListener);
    state.play.removeEventListener("click", state.playListener);
    state.volume.removeEventListener("input", state.volumeListener);
    if (state.captionTimer !== 0)
        clearTimeout(state.captionTimer);
    state.caption.textContent = "";
    releaseActiveAudio(state);
    if (state.graph !== null)
        destroyAudioGraph(state.graph);
    destroyAudioClockMap(state.clock);
    if (state.context !== null)
        void state.context.close();
    state.graph = null;
    state.context = null;
    state.assetId = null;
}
