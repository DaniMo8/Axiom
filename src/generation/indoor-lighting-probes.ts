import type { IndoorScenePlanSnapshot } from "./indoor-generation.ts";
export interface IndoorLightingProbe {
    readonly id: string;
    readonly room: number;
    readonly position: readonly [
        number,
        number,
        number
    ];
    readonly floorMillimetres: number;
    readonly portalDegree: number;
}
/** AX-GEN-030 */
export function composeIndoorLightingProbes(snapshot: IndoorScenePlanSnapshot): readonly IndoorLightingProbe[] {
    if (typeof snapshot !== "object" || snapshot === null || !Object.isFrozen(snapshot)
        || !Array.isArray(snapshot.rooms) || !Object.isFrozen(snapshot.rooms)
        || snapshot.rooms.length < 1 || snapshot.rooms.length > 128
        || !Array.isArray(snapshot.portals) || !Object.isFrozen(snapshot.portals)
        || !(snapshot.roomBounds instanceof Float64Array) || snapshot.roomBounds.length !== snapshot.rooms.length * 6)
        throw new RangeError("indoor lighting probe snapshot is invalid");
    const degrees = new Uint16Array(snapshot.rooms.length);
    for (const portal of snapshot.portals) {
        if (!Object.isFrozen(portal) || !Number.isInteger(portal.from) || portal.from < 0 || portal.from >= snapshot.rooms.length)
            throw new RangeError("indoor lighting probe portal is invalid");
        if (degrees[portal.from] === 65535)
            throw new RangeError("indoor lighting probe degree overflow");
        degrees[portal.from]! += 1;
    }
    return Object.freeze(snapshot.rooms.map((room, index) => {
        const offset = index * 6, minimumX = snapshot.roomBounds[offset]!, minimumY = snapshot.roomBounds[offset + 1]!;
        const minimumZ = snapshot.roomBounds[offset + 2]!, maximumX = snapshot.roomBounds[offset + 3]!;
        const maximumY = snapshot.roomBounds[offset + 4]!, maximumZ = snapshot.roomBounds[offset + 5]!;
        if (!Object.isFrozen(room) || ![minimumX, minimumY, minimumZ, maximumX, maximumY, maximumZ].every(Number.isFinite)
            || minimumX > maximumX || minimumY > maximumY || minimumZ > maximumZ)
            throw new RangeError("indoor lighting probe bounds are invalid");
        const y = minimumY + Math.min(3, Math.max(.5, (maximumY - minimumY) * .75));
        return Object.freeze({ id: `probe.${room.provenance}`, room: index,
            position: Object.freeze([(minimumX + maximumX) * .5, y, (minimumZ + maximumZ) * .5]) as readonly [
                number,
                number,
                number
            ],
            floorMillimetres: Math.round(room.translation[1] * 1000), portalDegree: degrees[index]! });
    }));
}
