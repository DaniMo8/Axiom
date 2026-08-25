import assert from "node:assert/strict";
import test from "node:test";
import { createControllerPlayLifecycle,
destroyControllerPlayLifecycle, setControllerPlayLifecycleMode, stepControllerPlayLifecycle } from "../src/app/controller-play-lifecycle.ts";
import type { ControllerAuthoringConfig } from "../src/app/controller-play-authoring.ts";
import { createPlayControllerOwner, destroyPlayControllerOwner } from "../src/editor/play-controller-owner.ts";
import { createSemanticInputResolver, destroySemanticInputResolver, type SemanticBindingDefinition } from "../src/input/semantic-input-resolver.ts";
import { createPhysicsCharacterController, destroyPhysicsCharacterController } from "../src/physics/character-controller.ts";
class Button {
    disabled = false;
}
class Output {
    textContent = "";
}
class Input {
    type = "number";
    isConnected = true;
    readonly valueAsNumber: number;
    constructor(value: number) { this.valueAsNumber = value; }
    checkValidity() { return true; }
}
test("AX-APP-192–195 own create/pause/step/stop and truthful discard presentation", () => {
    const ids = ["10000000000000000000000000000001", "10000000000000000000000000000002",
        "10000000000000000000000000000003", "10000000000000000000000000000004"], resolver = createSemanticInputResolver(Object.freeze([
        Object.freeze({ id: ids[0]!, kind: "vec2" as const }), Object.freeze({ id: ids[1]!, kind: "vec2" as const }),
        Object.freeze({ id: ids[2]!, kind: "boolean" as const }), Object.freeze({ id: ids[3]!, kind: "boolean" as const }),
    ]), Object.freeze<SemanticBindingDefinition[]>([
        ...ids.map((id, index) => Object.freeze({ actionId: id, component: 0, physical: `key-${index}`, scale: 1, contextRank: 0 })),
        Object.freeze({ actionId: ids[0]!, component: 1, physical: "move-z", scale: 1, contextRank: 0 }),
        Object.freeze({ actionId: ids[1]!, component: 1, physical: "look-y", scale: 1, contextRank: 0 })
    ])), controller = createPhysicsCharacterController(0, 2, 0, .4, .8, .02, .7, .3, .2, 4), play = new Button(), pause
    = new Button(), stop = new Button(), status = new Output(), controls = new Map<string, unknown>([["editor-play", play], ["editor-pause", pause],
        ["editor-stop", stop], ["controller-play-status", status], ["controller-move-speed", new Input(5)],
        ["controller-look-sensitivity", new Input(2)], ["controller-gravity", new Input(9.81)], ["controller-jump-speed", new Input(5)],
        ["controller-pitch-limit", new Input(1.4)], ["camera-yaw",
            new Input(0)], ["camera-pitch", new Input(0)]]), root = { getElementById: (id: string) => controls.get(id) ?? null } as unknown as Document;
    const priorButton = globalThis.HTMLButtonElement, priorOutput = globalThis.HTMLOutputElement, priorInput = globalThis.HTMLInputElement;
    Object.defineProperty(globalThis, "HTMLButtonElement", { configurable: true, value: Button });
    Object.defineProperty(globalThis, "HTMLOutputElement", { configurable: true, value: Output });
    Object.defineProperty(globalThis, "HTMLInputElement", { configurable: true, value: Input });
    try {
        const factory = Object.freeze((config: ControllerAuthoringConfig) => {
            const owner = createPlayControllerOwner(resolver,
            controller, config.mapping, config.yaw, config.pitch, config.gravity, config.jumpSpeed, config.pitchLimit);
            let physicalTick = 0;
            return Object.freeze({ owner, nextTick: () => physicalTick++, destroy: () => destroyPlayControllerOwner(owner) });
        }), lifecycle = createControllerPlayLifecycle(root, factory);
        setControllerPlayLifecycleMode(lifecycle, "playing", true);
        assert.equal(status.textContent.includes("discarded on Stop"), true);
        stepControllerPlayLifecycle(lifecycle, 0, .1, new Float64Array(0), 0);
        setControllerPlayLifecycleMode(lifecycle, "paused", true);
        assert.equal(pause.disabled, true);
        setControllerPlayLifecycleMode(lifecycle, "edit", true);
        assert.equal(lifecycle.mode, "edit");
        assert.equal(play.disabled, false);
        destroyControllerPlayLifecycle(lifecycle);
        destroyControllerPlayLifecycle(lifecycle);
    }
    finally {
        Object.defineProperty(globalThis, "HTMLButtonElement", { configurable: true, value: priorButton });
        Object.defineProperty(globalThis, "HTMLOutputElement", { configurable: true, value: priorOutput });
        Object.defineProperty(globalThis, "HTMLInputElement", { configurable: true, value: priorInput });
        destroySemanticInputResolver(resolver);
        destroyPhysicsCharacterController(controller);
    }
});
