import type { IndoorScenePlanSnapshot } from "./indoor-generation.ts";
export interface IndoorAuthoringProducts {
    readonly roomCount: number;
    readonly corridorCount: number;
    readonly doorCount: number;
    readonly stairCount: number;
    readonly floorCount: number;
    readonly navigationLinkCount: number;
    readonly collisionBoxes: Float64Array;
}
/** AX-GEN-029 */
export function composeIndoorAuthoringProducts(snapshot: IndoorScenePlanSnapshot): IndoorAuthoringProducts {
    if (typeof snapshot !== "object" || snapshot === null || !Object.isFrozen(snapshot)
        || !Array.isArray(snapshot.rooms) || !Object.isFrozen(snapshot.rooms) || snapshot.rooms.length < 1 || snapshot.rooms.length > 128
        || !Array.isArray(snapshot.portals) || !Object.isFrozen(snapshot.portals) || snapshot.portals.length > 16384
        || !Array.isArray(snapshot.navigation) || !Object.isFrozen(snapshot.navigation) || snapshot.navigation.length > 8192
        || !(snapshot.roomBounds instanceof Float64Array) || snapshot.roomBounds.length !== snapshot.rooms.length * 6)
        throw new RangeError("indoor authoring snapshot is invalid");
    const floors = new Set<number>();
    for (const room of snapshot.rooms) {
        if (!Object.isFrozen(room) || !Array.isArray(room.translation) || !Object.isFrozen(room.translation)
            || room.translation.length !== 3 || room.translation.some((value: number) => !Number.isFinite(value)))
            throw new RangeError("indoor authoring room is invalid");
        floors.add(Math.round(room.translation[1] * 1000));
    }
    let stairs = 0;
    for (const link of snapshot.navigation) {
        if (!Object.isFrozen(link) || !Number.isInteger(link.from) || !Number.isInteger(link.to)
            || link.from < 0 || link.to < 0 || link.from >= snapshot.rooms.length || link.to >= snapshot.rooms.length)
            throw new RangeError("indoor authoring navigation is invalid");
        if (Math.abs(snapshot.rooms[link.from]!.translation[1] - snapshot.rooms[link.to]!.translation[1]) > .001)
            stairs += 1;
    }
    if (snapshot.portals.length % 2 !== 0 || snapshot.roomBounds.some(value => !Number.isFinite(value)))
        throw new RangeError("indoor authoring products are incomplete");
    return Object.freeze({ roomCount: snapshot.rooms.length, corridorCount: snapshot.navigation.length,
        doorCount: snapshot.portals.length / 2, stairCount: stairs, floorCount: floors.size,
        navigationLinkCount: snapshot.navigation.length, collisionBoxes: snapshot.roomBounds.slice() });
}
