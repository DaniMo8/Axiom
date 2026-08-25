import assert from "node:assert/strict";
import test from "node:test";
import { destroyPhysicsDebugInspectorUi, initializePhysicsDebugInspectorUi, refreshPhysicsDebugInspectorUi } from "../src/app/physics-debug-inspector-ui.ts";
import { createCompoundRigidSimulation, destroyCompoundRigidSimulation } from "../src/physics/compound-rigid-simulation.ts";
import { createPhysicsEventStream } from "../src/physics/physics-event-stream.ts";
import { createRigidComBody } from "../src/physics/rigid-com-body.ts";
import { createRotationalBody } from "../src/physics/rotational-body.ts";
class Element {
    textContent = "";
    children: Element[] = [];
    replaceChildren(...items: Element[]): void { this.children = items; }
}
test("AX-PDI-001–003 render and release a borrowed simulation", () => {
    const prior = globalThis.document;
    Object.defineProperty(globalThis, "document", { value: { createElement: () => new Element() }, configurable: true });
    try {
        const rotation = createRotationalBody(Object.freeze({ orientation: Object.freeze([0, 0, 0, 1]) as readonly [
                number,
                number,
                number,
                number
            ],
            angularVelocity: Object.freeze([0, 0, 0]) as readonly [
                number,
                number,
                number
            ], inertia: Object.freeze([1, 1, 1]) as readonly [
                number,
                number,
                number
            ],
            damping: 0, sleepThreshold: 0, sleepTicks: 10 })), body = createRigidComBody(new Float64Array(3),
            new Float64Array(3), 1, rotation, true), child = Object.freeze({ kind: "sphere" as const, offset: Object.freeze([0, 0, 0]) as readonly [
                number,
                number,
                number
            ], radius: 1 }), simulation = createCompoundRigidSimulation(Object.freeze([Object.freeze({ id: "a0000000000000000000000000000001",
                body, children: Object.freeze([child]) })]), createPhysicsEventStream(4,
                2), true), root = new Element(), ui = initializePhysicsDebugInspectorUi(root as unknown as HTMLElement, simulation);
        assert.match(root.children[0]!.textContent, /Tick 0/);
        assert.match(root.children[1]!.children[0]!.textContent, /awake/);
        refreshPhysicsDebugInspectorUi(ui);
        destroyPhysicsDebugInspectorUi(ui);
        assert.equal(root.children.length, 0);
        assert.equal(simulation.closed, false);
        assert.throws(() => refreshPhysicsDebugInspectorUi(ui));
        destroyCompoundRigidSimulation(simulation);
    }
    finally {
        Object.defineProperty(globalThis, "document", { value: prior, configurable: true });
    }
});
