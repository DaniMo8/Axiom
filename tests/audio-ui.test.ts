import test from "node:test";
import assert from "node:assert/strict";
import { destroyAudioUi, initializeAudioUi } from "../src/app/audio-ui.ts";
class Element extends EventTarget {
    isConnected = true;
}
class Button extends Element {
    textContent = "";
    click() { this.dispatchEvent(new Event("click")); }
}
class Input extends Element {
    type = "";
    value = "";
    checked = false;
    files: File[] | null = null;
    input() { this.dispatchEvent(new Event("input")); }
    change() { this.dispatchEvent(new Event("change")); }
}
class Output extends Element {
    textContent: string | null = "";
}
class Param {
    value = 1;
    setValueAtTime(value: number) { this.value = value; }
    cancelScheduledValues() { }
    linearRampToValueAtTime(value: number) { this.value = value; }
}
class Node {
    disconnects = 0;
    connect(_target: unknown) { return _target; }
    disconnect() { this.disconnects += 1; }
}
class Gain extends Node {
    gain = new Param();
}
class Source extends Node {
    buffer: unknown = null;
    loop = false;
    playbackRate = new Param();
    onended: (() => void) | null = null;
    start() { }
    stop() { }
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
    static instances: Context[] = [];
    state: AudioContextState = "suspended";
    currentTime = 1;
    destination = new Node();
    listener = new Listener();
    closed = 0;
    sources: Source[] = [];
    constructor() { Context.instances.push(this); }
    createGain() { return new Gain(); }
    createBufferSource() { const source = new Source(); this.sources.push(source); return source; }
    createPanner() { throw new Error("not used"); }
    async resume() { this.state = "running"; }
    async decodeAudioData(_bytes: ArrayBuffer) { return { numberOfChannels: 1, sampleRate: 8000, duration: .2, length: 1600 }; }
    async close() { this.closed += 1; this.state = "closed"; }
}
Object.assign(globalThis, { HTMLButtonElement: Button, HTMLInputElement: Input, HTMLOutputElement: Output,
    AudioContext: Context, window: Object.assign(globalThis, { setTimeout, clearTimeout }) });
const settle = async () => {
    for (let index = 0; index < 12; index += 1)
        await Promise.resolve();
};
function controls() {
    const enable = new Button(),
    importInput = new Input(), play = new Button(), volume = new Input(), captions = new Input(), caption = new Output(), status = new Output();
    importInput.type = "file";
    volume.type = "range";
    volume.value = ".5";
    captions.type = "checkbox";
    captions.checked = true;
    return { enable, importInput, play, volume, captions, caption, status };
}
test("AX-APP-129 enables only by activation, plays a decoded diagnostic, and captions silent mode", async () => {
    const view = controls(), ui = initializeAudioUi(view.enable as unknown as HTMLButtonElement,
    view.importInput as unknown as HTMLInputElement, view.play as unknown as HTMLButtonElement, view.volume as unknown as HTMLInputElement,
    view.captions as unknown as HTMLInputElement, view.caption as unknown as HTMLOutputElement, view.status as unknown as HTMLOutputElement);
    assert.equal(Context.instances.length, 0);
    view.play.click();
    assert.equal(view.caption.textContent, "Test sound");
    assert.match(view.status.textContent ?? "", /Enable audio/u);
    view.enable.click();
    await settle();
    assert.equal(Context.instances.length, 1);
    assert.match(view.status.textContent ?? "", /Audio ready/u);
    view.volume.input();
    view.play.click();
    assert.equal(Context.instances[0]!.sources.length, 1);
    assert.match(view.status.textContent ?? "", /playing/u);
    destroyAudioUi(ui);
    destroyAudioUi(ui);
    assert.equal(Context.instances[0]!.closed, 1);
    assert.equal(ui.closed, true);
});
test("AX-APP-129 validates every distinct connected control before installing listeners", () => {
    const view = controls();
    view.status.isConnected = false;
    assert.throws(() => initializeAudioUi(view.enable as unknown as HTMLButtonElement,
    view.importInput as unknown as HTMLInputElement, view.play as unknown as HTMLButtonElement, view.volume as unknown as HTMLInputElement, view
        .captions as unknown as HTMLInputElement, view.caption as unknown as HTMLOutputElement, view.status as unknown as HTMLOutputElement), /invalid/u);
});
