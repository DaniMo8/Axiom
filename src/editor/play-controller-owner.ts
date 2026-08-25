import { composeControllerIntent, type ControllerIntentMapping } from "../input/controller-intent.ts";
import { writeSemanticInputSnapshot, type SemanticInputResolver } from "../input/semantic-input-resolver.ts";
import { movePhysicsCharacterController, readPhysicsCharacterControllerSnapshot, type PhysicsCharacterController } from "../physics/character-controller.ts";
export interface PlayControllerOwner {
    readonly closed: boolean;
    readonly generation: number;
}
export interface PlayControllerSnapshot {
    readonly x: number;
    readonly y: number;
    readonly z: number;
    readonly yaw: number;
    readonly pitch: number;
    readonly verticalVelocity: number;
    readonly grounded: boolean;
    readonly jump: boolean;
    readonly interact: boolean;
    readonly tick: number;
    readonly generation: number;
}
interface State {
    resolver: SemanticInputResolver;
    controller: PhysicsCharacterController;
    mapping: ControllerIntentMapping;
    values: Float32Array | null;
    pressed: Uint8Array | null;
    released: Uint8Array | null;
    movement: Float64Array | null;
    yaw: number;
    pitch: number;
    gravity: number;
    jumpSpeed: number;
    pitchLimit: number;
    verticalVelocity: number;
    jump: boolean;
    interact: boolean;
    tick: number;
    generation: number;
    closed: boolean;
}
const states = new WeakMap<PlayControllerOwner, State>();
function requireOwner(owner: PlayControllerOwner): State {
    const state = states.get(owner);
    if (state === undefined || state.closed || state.values === null || state.pressed === null || state.released === null || state.movement === null)
        throw new TypeError("play controller owner is closed or foreign");
    return state;
}
function snapshot(state: State): PlayControllerSnapshot {
    const character = readPhysicsCharacterControllerSnapshot(state.controller);
    return Object.freeze({ x: character.x, y: character.y, z: character.z, yaw: state.yaw, pitch: state.pitch,
        verticalVelocity: state.verticalVelocity, grounded: character.grounded, jump: state.jump, interact: state.interact,
        tick: state.tick, generation: state.generation });
}
/** AX-PLY-001 */
export function createPlayControllerOwner(resolver: SemanticInputResolver, controller: PhysicsCharacterController,
mapping: ControllerIntentMapping, yaw: number, pitch: number, gravity: number, jumpSpeed: number, pitchLimit: number): PlayControllerOwner {
    if (resolver.closed || controller.closed || !Object.isFrozen(mapping) || !Number.isFinite(yaw) || Math.abs(yaw) > 1e12
        || !Number.isFinite(pitch) || !Number.isFinite(pitchLimit) || pitchLimit <= 0 || pitchLimit >= Math.PI / 2 || Math.abs(pitch) > pitchLimit
        || !Number.isFinite(gravity) || gravity < 0 || gravity > 100 || !Number.isFinite(jumpSpeed) || jumpSpeed < 0 || jumpSpeed > 100)
        throw new RangeError("play controller configuration is invalid");
    const state: State = { resolver, controller, mapping, values: new Float32Array(resolver.componentCount),
        pressed: new Uint8Array(resolver.componentCount), released: new Uint8Array(resolver.componentCount), movement: new Float64Array(12),
        yaw, pitch, gravity, jumpSpeed, pitchLimit, verticalVelocity: 0, jump: false, interact: false, tick: -1, generation: 0, closed: false };
    const facade = Object.freeze(Object.defineProperties({}, { closed: { enumerable: true, get: () => state.closed },
        generation: { enumerable: true, get: () => state.generation } })) as PlayControllerOwner;
    states.set(facade, state);
    return facade;
}
/** AX-PLY-002 */
export function stepPlayControllerOwner(owner:
PlayControllerOwner, tick: number, deltaSeconds: number, obstacles: Float64Array, obstacleCount: number, paused: boolean): PlayControllerSnapshot {
    const state = requireOwner(owner);
    if (!Number.isSafeInteger(tick) || tick <= state.tick || !Number.isFinite(deltaSeconds) || deltaSeconds <= 0 || deltaSeconds > .25
        || !(obstacles instanceof Float64Array) || !Number.isInteger(obstacleCount) || obstacleCount < 0 || obstacleCount > 4096
        || obstacles.length < obstacleCount * 6 || typeof paused !== "boolean")
        throw new RangeError("play controller step is invalid");
    if (paused)
        return snapshot(state);
    const before = readPhysicsCharacterControllerSnapshot(state.controller);
    writeSemanticInputSnapshot(state.resolver, tick, state.values!, state.pressed!, state.released!);
    const intent = composeControllerIntent(state.mapping, state.values!, state.yaw, deltaSeconds, before.grounded);
    state.yaw += intent.lookYaw;
    state.pitch = Math.max(-state.pitchLimit, Math.min(state.pitchLimit, state.pitch + intent.lookPitch));
    if (intent.jump)
        state.verticalVelocity = state.jumpSpeed;
    else
        state.verticalVelocity -= state.gravity * deltaSeconds;
    movePhysicsCharacterController(state
        .controller, obstacles, obstacleCount, intent.moveX, state.verticalVelocity * deltaSeconds, intent.moveZ, state.movement!);
    const after = readPhysicsCharacterControllerSnapshot(state.controller);
    if (after.grounded && state.verticalVelocity < 0)
        state.verticalVelocity = 0;
    state.jump = intent.jump;
    state.interact = intent.interact;
    state.tick = tick;
    state.generation += 1;
    return snapshot(state);
}
/** AX-PLY-003 */
export function readPlayControllerSnapshot(owner: PlayControllerOwner): PlayControllerSnapshot { return snapshot(requireOwner(owner)); }
/** AX-PLY-004 */
export function destroyPlayControllerOwner(owner: PlayControllerOwner): void {
    const state = states.get(owner);
    if (state === undefined || !Object.isFrozen(owner))
        throw new TypeError("play controller owner is foreign");
    if (state.closed)
        return;
    state.values = null;
    state.pressed = null;
    state.released = null;
    state.movement = null;
    state.closed = true;
}
