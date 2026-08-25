import type { IndoorScenePlanSnapshot, IndoorRoomPlacement } from "./indoor-generation.ts";
const LIMIT = 100000;
/** AX-GEN-031 */
export function composeIndoorRoomTranslationEdit(snapshot: IndoorScenePlanSnapshot, roomIndex: number, delta: readonly [
    number,
    number,
    number
]): IndoorScenePlanSnapshot {
    if (typeof snapshot !== "object" || snapshot === null || !Object.isFrozen(snapshot)
        || !Array.isArray(snapshot.rooms) || !Object.isFrozen(snapshot.rooms) || snapshot.rooms.length < 1 || snapshot.rooms.length > 128
        || !Array.isArray(snapshot.portals) || !Object.isFrozen(snapshot.portals)
        || !Array.isArray(snapshot.navigation) || !Object.isFrozen(snapshot.navigation)
        || !(snapshot.roomBounds instanceof Float64Array) || snapshot.roomBounds.length !== snapshot.rooms.length * 6
        || !Number.isInteger(roomIndex) || roomIndex < 0 || roomIndex >= snapshot.rooms.length
        || !Array.isArray(delta) || !Object.isFrozen(delta) || delta.length !== 3
        || delta.some(value => !Number.isFinite(value) || Math.abs(value) > LIMIT))
        throw new RangeError("indoor room translation edit is invalid");
    const rooms = snapshot.rooms.map((room, index): IndoorRoomPlacement => {
        if (!Object.isFrozen(room) || !Array.isArray(room.translation) || !Object.isFrozen(room.translation))
            throw new RangeError("indoor room edit source is invalid");
        const translation = index === roomIndex ? room.translation.map((value: number, axis: number) => value + delta[axis]!)
            : [...room.translation];
        if (translation.some((value: number) => !Number.isFinite(value) || Math.abs(value) > LIMIT))
            throw new RangeError("indoor room translation exceeds world limits");
        return Object.freeze({ ...room, translation: Object.freeze(translation) as readonly [
                number,
                number,
                number
            ] });
    });
    const bounds = snapshot.roomBounds.slice(), boundOffset = roomIndex * 6;
    for (let axis = 0; axis < 3; axis += 1) {
        bounds[boundOffset + axis]! += delta[axis]!;
        bounds[boundOffset + axis + 3]! += delta[axis]!;
    }
    const portals = snapshot.portals.map(portal => {
        if (!Object.isFrozen(portal) || !Array.isArray(portal.vertices) || !Object.isFrozen(portal.vertices))
            throw new RangeError("indoor room portal source is invalid");
        const scale = Number(portal.from === roomIndex) + Number(portal.to === roomIndex);
        const vertices = portal.vertices.map((vertex: readonly number[]) => {
            const moved = vertex.map((value: number, axis: number) => value + delta[axis]! * scale * .5);
            return Object.freeze(moved) as unknown as readonly [
                number,
                number,
                number
            ];
        });
        return Object.freeze({ ...portal, vertices: Object.freeze(vertices) });
    });
    return Object.freeze({ planHash: snapshot.planHash, rooms: Object.freeze(rooms), portals: Object.freeze(portals),
        navigation: Object.freeze(snapshot.navigation.map(link => Object.freeze({ ...link }))), roomBounds: bounds,
        conflicts: Object.freeze(snapshot.conflicts.map(conflict => Object.freeze({ ...conflict }))) });
}
