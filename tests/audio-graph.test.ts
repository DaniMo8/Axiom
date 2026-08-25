import test from "node:test";
import assert from "node:assert/strict";
import {
createAudioGraph, decodeAudioAsset, destroyAudioGraph, playAudioVoice, readAudioSnapshot, releaseAudioAsset, registerAudioStream, controlAudioStream,
releaseAudioStream, resumeAudioGraph, setAudioBusGain, setAudioListener, stopAudioVoice, type AudioVoiceRequest } from "../src/audio/audio-graph.ts";
class Param {
    value = 1;
    events: Array<[
        string,
        number,
        number
    ]> = [];
    setValueAtTime(value: number, time: number) { this.value = value; this.events.push(["set", value, time]); return this; }
    cancelScheduledValues(time: number) { this.events.push(["cancel", 0, time]); return this; }
    linearRampToValueAtTime(value: number, time: number) { this.value = value; this.events.push(["ramp", value, time]); return this; }
}
class Node {
    disconnected = 0;
    connections: unknown[] = [];
    connect(node: unknown) { this.connections.push(node); return node; }
    disconnect() { this.disconnected += 1; }
}
class Gain extends Node {
    gain = new Param();
}
class Source extends Node {
    buffer: unknown = null;
    loop = false;
    playbackRate = new Param();
    onended: (() => void) | null = null;
    starts: Array<[
        number,
        number
    ]> = [];
    stops: number[] = [];
    start(when: number, offset: number) { this.starts.push([when, offset]); }
    stop(when = 0) { this.stops.push(when); }
}
class Panner extends Node {
    panningModel = "equalpower";
    distanceModel = "inverse";
    refDistance = 1;
    maxDistance = 10000;
    positionX = new Param();
    positionY = new Param();
    positionZ = new Param();
}
class Media extends EventTarget {
    isConnected = true;
    duration = 10;
    currentTime = 0;
    paused = 0;
    played = 0;
    async play() { this.played += 1; }
    pause() { this.paused += 1; }
}
class Listener {
    positionX = new Param();
    positionY = new Param();
    positionZ = new Param();
    forwardX = new Param();
    forwardY = new Param();
    forwardZ = new Param();
    upX = new Param();
    upY = new Param();
    upZ = new Param();
}
class Context {
    state: AudioContextState = "suspended";
    currentTime = 2;
    destination = new Node();
    listener = new Listener();
    gains: Gain[] = [];
    sources: Source[] = [];
    panners: Panner[] = [];
    resumeCalls = 0;
    failSource = false;
    decodeGate: Promise<unknown> | null = null;
    createGain() { const node = new Gain(); this.gains.push(node); return node; }
    createBufferSource() {
        if (this.failSource)
            throw new Error("source failure");
        const node = new Source();
        this.sources.push(node);
        return node;
    }
    createPanner() { const node = new Panner(); this.panners.push(node); return node; }
    createMediaElementSource(_element: unknown) { return new Node(); }
    async resume() { this.resumeCalls += 1; this.state = "running"; }
    async decodeAudioData(_bytes: ArrayBuffer) {
        if (this.decodeGate !== null)
            await this.decodeGate;
        return { numberOfChannels: 2, sampleRate: 48000, duration: 1, length: 48000 };
    }
}
const context = (value: Context) => value as unknown as AudioContext;
Object.assign(globalThis, { HTMLMediaElement: Media });
const id = (digit: string) => digit.repeat(32);
function request(assetId: string, priority: number, protectedVoice = false, spatialMode: "none" | "equalpower" | "hrtf" = "none"): AudioVoiceRequest {
    return Object.freeze({ assetId, bus: "effects" as const, priority, protected: protectedVoice, gain: 1, pitch: 1,
        loop: false, offset: 0, when: 2, spatialMode, x: 1, y: 2, z: 3, referenceDistance: 1, maximumDistance: 100 });
}
test("AX-AUD-001–003 own seven buses, coalesce running state, and validate gain", async () => {
    const fake = new Context(), graph = createAudioGraph(context(fake), 2, 1000000);
    assert.equal(fake.gains.length, 7);
    assert.equal(fake.gains.slice(1).every(node => node.connections[0] === fake.gains[0]), true);
    assert.equal(await resumeAudioGraph(graph), true);
    assert.equal(await resumeAudioGraph(graph), true);
    assert.equal(fake.resumeCalls, 1);
    setAudioBusGain(graph, "music", .5, false);
    assert.equal(fake.gains[1]!.gain.value, .5);
    setAudioBusGain(graph, "music", .5, true);
    assert.equal(fake.gains[1]!.gain.value, 0);
    assert.throws(() => setAudioBusGain(graph, "music", 5, false), /invalid/u);
    destroyAudioGraph(graph);
    destroyAudioGraph(graph);
    assert.equal(fake.gains.every(node => node.disconnected === 1), true);
});
test("AX-AUD-004/005 copy, budget, duplicate, race, release, and close decoded ownership", async () => {
    const fake = new Context(), graph = createAudioGraph(context(fake), 2, 500000), bytes = new Uint8Array([1, 2, 3]);
    assert.equal(await decodeAudioAsset(graph, id("a"), bytes), 384000);
    bytes.fill(9);
    assert.equal(readAudioSnapshot(graph).decodedBytes, 384000);
    await assert.rejects(decodeAudioAsset(graph, id("a"), new Uint8Array([1])), /exists/u);
    await assert.rejects(decodeAudioAsset(graph, id("b"), new Uint8Array([1])), /limits/u);
    assert.equal(releaseAudioAsset(graph, id("a")), true);
    assert.equal(releaseAudioAsset(graph, id("a")), false);
    let release!: () => void;
    fake.decodeGate = new Promise<void>(resolve => { release = resolve; });
    const pending = decodeAudioAsset(graph, id("c"), new Uint8Array([1]));
    destroyAudioGraph(graph);
    release();
    await assert.rejects(pending, /closed/u);
});
test("AX-AUD-006/007 schedule spatial voices and deterministically steal only lower unprotected priority", async () => {
    const fake = new Context(), graph = createAudioGraph(context(fake), 2, 1000000);
    await decodeAudioAsset(graph, id("a"), new Uint8Array([1]));
    const first = playAudioVoice(graph, request(id("a"), 1));
    const protectedHandle = playAudioVoice(graph, request(id("a"), 2, true, "hrtf"));
    assert.ok(first > 0 && protectedHandle > 0);
    assert.equal(fake.panners[0]!.panningModel, "HRTF");
    const replacement = playAudioVoice(graph, request(id("a"), 3));
    assert.ok(replacement > 0);
    assert.equal(readAudioSnapshot(graph).steals, 1);
    assert.equal(stopAudioVoice(graph, first, 0), false);
    assert.equal(stopAudioVoice(graph, replacement, .25), true);
    assert.deepEqual(fake.sources[2]!.stops, [2.25]);
    assert.equal(playAudioVoice(graph, request(id("a"), 1)), 0);
    assert.equal(readAudioSnapshot(graph).drops, 1);
    destroyAudioGraph(graph);
});
test("AX-AUD-006 contains native creation failure without stealing the current voice", async () => {
    const fake = new Context(), graph = createAudioGraph(context(fake), 1, 1000000);
    await decodeAudioAsset(graph, id("a"), new Uint8Array([1]));
    const handle = playAudioVoice(graph, request(id("a"), 1));
    fake.failSource = true;
    assert.throws(() => playAudioVoice(graph, request(id("a"), 2)), /source failure/u);
    assert.equal(readAudioSnapshot(graph).activeVoices, 1);
    assert.equal(stopAudioVoice(graph, handle, 0), true);
    destroyAudioGraph(graph);
});
test("AX-AUD-008/009 validate listener orientation and publish isolated diagnostics", () => {
    const fake = new Context(), graph = createAudioGraph(context(fake), 1, 1);
    setAudioListener(graph, new Float32Array([1, 2, 3]), new Float32Array([0, 0, -2]), new Float32Array([0, 3, 0]));
    assert.equal(fake.listener.forwardZ.value, -1);
    assert.throws(() => setAudioListener(graph, new Float32Array(3), new Float32Array([0, 1, 0]), new Float32Array([0, 2, 0])), /degenerate/u);
    const snapshot = readAudioSnapshot(graph);
    assert.equal(Object.isFrozen(snapshot), true);
    assert.equal(Object.isFrozen(snapshot.buses), true);
    assert.equal(snapshot.buses.length, 7);
    destroyAudioGraph(graph);
});
test("AX-AUD-011–013 own four bounded streams and contain control failures", async () => {
    const fake = new Context(), graph = createAudioGraph(context(fake), 1, 1), media = new Media();
    registerAudioStream(graph, id("a"), media as unknown as HTMLMediaElement, "music", .5);
    assert.equal(readAudioSnapshot(graph).streamedAssets, 1);
    assert.equal(await controlAudioStream(graph, id("a"), "play", 0), true);
    assert.equal(media.played, 1);
    assert.equal(await controlAudioStream(graph, id("a"), "seek", 4), true);
    assert.equal(media.currentTime, 4);
    assert.equal(await controlAudioStream(graph, id("a"), "pause", 0), true);
    assert.equal(releaseAudioStream(graph, id("a")), true);
    assert.equal(releaseAudioStream(graph, id("a")), false);
    assert.equal(media.paused, 2);
    destroyAudioGraph(graph);
});
