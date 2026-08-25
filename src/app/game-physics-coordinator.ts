import { allocatePhysicsBody, applyPhysicsBodyImpulse, createPhysicsShapeCatalog, createPhysicsWorld, destroyPhysicsShapeCatalog, destroyPhysicsWorld,
readPhysicsBodyState, readPhysicsWorldSnapshot, stepPhysicsWorld, type PhysicsShapeCatalog, type PhysicsWorld } from "../physics/physics-world.ts";
import { allocatePhysicsManifold,
createPhysicsManifoldPool, destroyPhysicsManifoldPool, updatePhysicsManifold, type PhysicsManifoldPool } from "../physics/persistent-manifold.ts";
import { createStaticTriangleCollision,
destroyStaticTriangleCollision, queryStaticTriangleSphere, type StaticTriangleCollision } from "../physics/static-triangle-collision.ts";
import { bindPhysicsSceneEntity, createPhysicsSceneBinding,
destroyPhysicsSceneBinding, writePhysicsDynamicTransforms, type PhysicsSceneBinding } from "../physics/scene-physics-binding.ts";
export type GamePhysicsAction = "step" | "impulse" | "reset";
export interface GamePhysicsCoordinator {
    readonly tick: number;
    readonly generation: number;
    readonly closed: boolean;
}
export interface GamePhysicsCoordinatorSnapshot {
    readonly tick: number;
    readonly generation: number;
    readonly positionY: number;
    readonly velocityY: number;
    readonly contacts: number;
    readonly ccdClamps: number;
    readonly stateHash: number;
    readonly ownedBytes: number;
}
interface State {
    catalog: PhysicsShapeCatalog | null;
    world: PhysicsWorld | null;
    manifold: PhysicsManifoldPool | null;
    manifoldHandle: number;
    manifoldCandidates: Float64Array | null;
    manifoldOutput: Uint32Array | null;
    staticCollision: StaticTriangleCollision | null;
    staticOutput: Float64Array | null;
    sceneBinding: PhysicsSceneBinding | null;
    sceneEntityIds: readonly string[] | null;
    scenePositions: Float64Array | null;
    bodyState: Float64Array | null;
    sphereHandle: number;
    generation: number;
    contacts: number;
    ccdClamps: number;
    closed: boolean;
}
const states = new WeakMap<GamePhysicsCoordinator, State>(), id = (value: number): string => value.toString(16).padStart(32, "0");
function requireCoordinator(owner: GamePhysicsCoordinator): State {
    const state = states.get(owner);
    if (state === undefined || state.closed || state.catalog === null || state.world === null || state.manifold === null
        || state.staticCollision === null || state.sceneBinding === null || !Object.isFrozen(owner))
        throw new TypeError("game physics coordinator is closed or foreign");
    return state;
}
function createAuthority(): {
    catalog: PhysicsShapeCatalog;
    world: PhysicsWorld;
    manifold: PhysicsManifoldPool;
    manifoldHandle: number;
    manifoldCandidates: Float64Array;
    manifoldOutput: Uint32Array;
    staticCollision: StaticTriangleCollision;
    staticOutput: Float64Array;
    sceneBinding: PhysicsSceneBinding;
    sceneEntityIds: readonly string[];
    scenePositions: Float64Array;
    bodyState: Float64Array;
    sphereHandle: number;
} {
    const catalog = createPhysicsShapeCatalog(Object.freeze([Object.freeze({ id: id(1), kind: "sphere", radius: 0.5 }),
        Object.freeze({ id: id(2), kind: "plane", normalX: 0, normalY: 1, normalZ: 0, offset: 0 })]));
    try {
        const world = createPhysicsWorld(catalog, 32, 256, 128, 0, -9.81, 0, 8, 3, 0.03, 30);
        try {
            allocatePhysicsBody(world, Object.freeze({ id: id(3), shapeId: id(2), type: "static", positionX: 0, positionY: 0,
                positionZ: 0, velocityX: 0, velocityY: 0, velocityZ: 0, mass: 0, friction: 0.6, restitution: 0, bullet: false,
                sensor: false }));
            const sphereHandle = allocatePhysicsBody(world, Object.freeze({ id: id(4), shapeId: id(1), type: "dynamic", positionX: 0,
                positionY: 2, positionZ: 0, velocityX: 0, velocityY: 0, velocityZ: 0, mass: 1, friction: 0.6,
                restitution: 0.1, bullet: true, sensor: false }));
            const manifold = createPhysicsManifoldPool(8), manifoldHandle = allocatePhysicsManifold(manifold, id(5));
            try {
                const staticCollision = createStaticTriangleCollision(new Float64Array([-100, 0, -100, 100, 0, -100,
                    -100, 0, 100, 100, 0, 100]), new Uint32Array([0, 2, 3, 0, 3, 1]));
                const sceneBinding = createPhysicsSceneBinding(1);
                try {
                    bindPhysicsSceneEntity(sceneBinding, world, id(6), id(4));
                    return { catalog, world, manifold, manifoldHandle, manifoldCandidates: new Float64Array([1, 0, .5, 0, 0]),
                        manifoldOutput: new Uint32Array(3), staticCollision, staticOutput: new Float64Array(8), sphereHandle,
                        sceneBinding, sceneEntityIds: Object.freeze([id(6)]), scenePositions: new Float64Array(3),
                        bodyState: new Float64Array(7) };
                }
                catch (error) {
                    destroyPhysicsSceneBinding(sceneBinding);
                    destroyStaticTriangleCollision(staticCollision);
                    throw error;
                }
            }
            catch (error) {
                destroyPhysicsManifoldPool(manifold);
                throw error;
            }
        }
        catch (error) {
            destroyPhysicsWorld(world);
            throw error;
        }
    }
    catch (error) {
        destroyPhysicsShapeCatalog(catalog);
        throw error;
    }
}
/** AX-APP-107 */
export function createGamePhysicsCoordinator(): GamePhysicsCoordinator {
    const authority = createAuthority(), state: State = { ...authority, generation: 0, contacts: 0, ccdClamps: 0, closed: false };
    const facadeObject = Object.freeze(Object.defineProperties({}, { tick: { enumerable: true, get: () => state.world?.tick ?? 0 },
        generation: { enumerable: true, get: () => state.generation }, closed: { enumerable: true, get: () => state.closed } }));
    const facade = facadeObject as GamePhysicsCoordinator;
    states.set(facade, state);
    return facade;
}
/** AX-APP-108 */
export function advanceGamePhysicsCoordinator(owner: GamePhysicsCoordinator, action: GamePhysicsAction): GamePhysicsCoordinatorSnapshot {
    const state = requireCoordinator(owner);
    if (action === "reset") {
        resetGamePhysicsCoordinatorProject(owner);
        return readGamePhysicsCoordinatorSnapshot(owner);
    }
    if (action !== "step" && action !== "impulse")
        throw new RangeError("game physics action is invalid");
    if (action === "impulse")
        applyPhysicsBodyImpulse(state.world!, state.sphereHandle, 0, 5, 0);
    const receipt = stepPhysicsWorld(state.world!, state.world!.tick + 1);
    writePhysicsDynamicTransforms(state.sceneBinding!, state.world!, state.sceneEntityIds!, state.scenePositions!, 1);
    const staticContact = queryStaticTriangleSphere(state
        .staticCollision!, state.scenePositions![0]!, state.scenePositions![1]!, state.scenePositions![2]!, .5, state.staticOutput!);
    if (staticContact === 1) {
        state.manifoldCandidates![0] = state.staticOutput![7]!;
        state.manifoldCandidates![1] = state.staticOutput![4]!;
        state.manifoldCandidates![2] = state.staticOutput![5]!;
        state.manifoldCandidates![3] = state.staticOutput![6]!;
        state.manifoldCandidates![4] = state.staticOutput![0]!;
    }
    updatePhysicsManifold(state.manifold!, state.manifoldHandle, state.manifoldCandidates!, staticContact === 1 ? 1 : 0, 1, 1, state.manifoldOutput!);
    state.contacts = receipt.contacts;
    state.ccdClamps = receipt.ccdClamps;
    state.generation += 1;
    return readGamePhysicsCoordinatorSnapshot(owner);
}
/** AX-APP-109 */
export function readGamePhysicsCoordinatorSnapshot(owner: GamePhysicsCoordinator): GamePhysicsCoordinatorSnapshot {
    const state = requireCoordinator(owner), snapshot = readPhysicsWorldSnapshot(state.world!);
    writePhysicsDynamicTransforms(state.sceneBinding!, state.world!, state.sceneEntityIds!, state.scenePositions!, 1);
    readPhysicsBodyState(state.world!, state.sphereHandle, state.bodyState!);
    return Object.freeze({ tick: snapshot.tick, generation: state.generation, positionY: state.scenePositions![1]!, velocityY: state.bodyState![5]!,
        contacts: state.contacts, ccdClamps: state.ccdClamps, stateHash: snapshot.stateHash,
        ownedBytes: state.catalog!.byteLength + state.world!.byteLength + state.manifold!.byteLength + state.staticCollision!.byteLength
            + state.sceneBinding!.byteLength });
}
/** AX-APP-110 */
export function resetGamePhysicsCoordinatorProject(owner: GamePhysicsCoordinator): void {
    const state = requireCoordinator(owner), candidate = createAuthority(), oldWorld = state.world!,
    oldCatalog = state.catalog!, oldManifold = state.manifold!, oldStaticCollision = state.staticCollision!, oldSceneBinding = state.sceneBinding!;
    state.catalog = candidate.catalog;
    state.world = candidate.world;
    state.sphereHandle = candidate.sphereHandle;
    state.manifold = candidate.manifold;
    state.manifoldHandle = candidate.manifoldHandle;
    state.manifoldCandidates = candidate.manifoldCandidates;
    state.manifoldOutput = candidate.manifoldOutput;
    state.staticCollision = candidate.staticCollision;
    state.staticOutput = candidate.staticOutput;
    state.sceneBinding = candidate.sceneBinding;
    state.sceneEntityIds = candidate.sceneEntityIds;
    state.scenePositions = candidate.scenePositions;
    state.bodyState = candidate.bodyState;
    state.contacts = 0;
    state.ccdClamps = 0;
    state.generation += 1;
    destroyPhysicsManifoldPool(oldManifold);
    destroyStaticTriangleCollision(oldStaticCollision);
    destroyPhysicsSceneBinding(oldSceneBinding);
    destroyPhysicsWorld(oldWorld);
    destroyPhysicsShapeCatalog(oldCatalog);
}
/** AX-APP-111 */
export function destroyGamePhysicsCoordinator(owner: GamePhysicsCoordinator): void {
    const state = states.get(owner);
    if (state === undefined || !Object.isFrozen(owner))
        throw new TypeError("game physics coordinator is foreign");
    if (!state.closed) {
        destroyPhysicsManifoldPool(state.manifold!);
        destroyStaticTriangleCollision(state.staticCollision!);
        destroyPhysicsSceneBinding(state.sceneBinding!);
        destroyPhysicsWorld(state.world!);
        destroyPhysicsShapeCatalog(state.catalog!);
        state.world = null;
        state.catalog = null;
        state.manifold = null;
        state.manifoldCandidates = null;
        state.manifoldOutput = null;
        state.staticCollision = null;
        state.staticOutput = null;
        state.sceneBinding = null;
        state.sceneEntityIds = null;
        state.scenePositions = null;
        state.bodyState = null;
        state.closed = true;
    }
}
