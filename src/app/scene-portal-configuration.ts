import { createPortalInstanceRooms, createPortalVisibilityGraph,
createPortalVisibilityWorkspace, type PortalEntityRoomAssignment, type PortalVisibilitySource, } from "../render/portal-visibility.ts";
import type { SceneEngine } from "./scene-runtime.ts";
function nextPortalGeneration(engine: SceneEngine): number {
    if (!Number.isSafeInteger(engine.cameraGeneration) || engine.cameraGeneration < 1
        || engine.cameraGeneration >= Number.MAX_SAFE_INTEGER) {
        throw new RangeError("scene portal generation is exhausted");
    }
    return engine.cameraGeneration + 1;
}
/** AX-APP-059 */
export function configureScenePortalVisibility(engine: SceneEngine, roomCount: number, portals: readonly PortalVisibilitySource[], assignments:
readonly PortalEntityRoomAssignment[], initialRoom: number, stateCapacity: number, planeCapacityPerState: number, vertexCapacity = 32): void {
    if (typeof engine !== "object" || engine === null || engine.destroyed || engine.contextLost
        || engine.instanceEntityIds === undefined || !Object.isFrozen(engine.instanceEntityIds)) {
        throw new Error("scene portal configuration requires a live engine");
    }
    if (!Number.isSafeInteger(initialRoom) || initialRoom < 0 || initialRoom >= roomCount) {
        throw new RangeError("scene initial portal room is invalid");
    }
    const nextGeneration = nextPortalGeneration(engine);
    const graph = createPortalVisibilityGraph(roomCount, portals);
    const instanceRooms = createPortalInstanceRooms(engine.instanceEntityIds, assignments, roomCount);
    const workspace = createPortalVisibilityWorkspace(roomCount, stateCapacity, planeCapacityPerState, vertexCapacity);
    const visibleRooms = new Uint16Array(roomCount);
    const camera = new Float64Array(3);
    engine.portalVisibilityGraph = graph;
    engine.portalVisibilityWorkspace = workspace;
    engine.portalInstanceRooms = instanceRooms;
    engine.portalVisibleRooms = visibleRooms;
    engine.portalCamera = camera;
    engine.portalCurrentRoom = initialRoom;
    engine.cameraGeneration = nextGeneration;
}
/** AX-APP-060 */
export function setScenePortalRoom(engine: SceneEngine, room: number): boolean {
    const graph = engine.portalVisibilityGraph;
    if (engine.destroyed || engine.contextLost || graph === undefined || graph === null) {
        throw new Error("scene portal room requires a configured live engine");
    }
    if (!Number.isSafeInteger(room) || room < 0 || room >= graph.roomCount) {
        throw new RangeError("scene portal room is invalid");
    }
    if (engine.portalCurrentRoom === room)
        return false;
    const nextGeneration = nextPortalGeneration(engine);
    engine.portalCurrentRoom = room;
    engine.cameraGeneration = nextGeneration;
    return true;
}
/** AX-APP-061 */
export function clearScenePortalVisibility(engine: SceneEngine): boolean {
    if (engine.destroyed)
        throw new Error("cannot clear a destroyed scene engine");
    if (engine.portalVisibilityGraph === undefined || engine.portalVisibilityGraph === null)
        return false;
    const nextGeneration = nextPortalGeneration(engine);
    engine.portalVisibilityGraph = null;
    engine.portalVisibilityWorkspace = null;
    engine.portalInstanceRooms = null;
    engine.portalVisibleRooms = null;
    engine.portalCamera = null;
    engine.portalCurrentRoom = -1;
    engine.cameraGeneration = nextGeneration;
    return true;
}
