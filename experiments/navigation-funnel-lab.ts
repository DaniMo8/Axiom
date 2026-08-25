export interface FunnelPath {
    readonly points: Float64Array;
    readonly pointCount: number;
}
function area2(ax: number, ay: number, bx: number, by: number, cx: number, cy: number): number {
    return (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
}
function same(ax: number, ay: number, bx: number, by: number): boolean { return ax === bx && ay === by; }
export function stringPullPortals(portals: Float64Array): FunnelPath {
    if (!(portals instanceof Float64Array) || portals.length < 8 || portals.length % 4 !== 0)
        throw new RangeError("portal buffer");
    for (const value of portals)
        if (!Number.isFinite(value))
            throw new RangeError("portal coordinate");
    const count = portals.length / 4, output = new Float64Array((count + 1) * 2);
    let outputCount = 1, apexX = portals[0]!, apexY
    = portals[1]!, leftX = portals[0]!, leftY = portals[1]!, rightX = portals[2]!, rightY = portals[3]!, apexIndex = 0, leftIndex = 0, rightIndex = 0;
    output[0] = apexX;
    output[1] = apexY;
    for (let index = 1; index < count; index += 1) {
        const leftCandidateX = portals[index * 4]!,
        leftCandidateY = portals[index * 4 + 1]!, rightCandidateX = portals[index * 4 + 2]!, rightCandidateY = portals[index * 4 + 3]!;
        if (area2(apexX, apexY, rightX, rightY, rightCandidateX, rightCandidateY) <= 0) {
            if (same(apexX, apexY, rightX, rightY) || area2(apexX, apexY, leftX, leftY, rightCandidateX, rightCandidateY) > 0) {
                rightX = rightCandidateX;
                rightY = rightCandidateY;
                rightIndex = index;
            }
            else {
                output[outputCount * 2] = leftX;
                output[outputCount * 2 + 1] = leftY;
                outputCount += 1;
                apexX = leftX;
                apexY = leftY;
                apexIndex = leftIndex;
                leftX = apexX;
                leftY = apexY;
                rightX = apexX;
                rightY = apexY;
                leftIndex = apexIndex;
                rightIndex = apexIndex;
                index = apexIndex;
                continue;
            }
        }
        if (area2(apexX, apexY, leftX, leftY, leftCandidateX, leftCandidateY) >= 0) {
            if (same(apexX, apexY, leftX, leftY) || area2(apexX, apexY, rightX, rightY, leftCandidateX, leftCandidateY) < 0) {
                leftX = leftCandidateX;
                leftY = leftCandidateY;
                leftIndex = index;
            }
            else {
                output[outputCount * 2] = rightX;
                output[outputCount * 2 + 1] = rightY;
                outputCount += 1;
                apexX = rightX;
                apexY = rightY;
                apexIndex = rightIndex;
                leftX = apexX;
                leftY = apexY;
                rightX = apexX;
                rightY = apexY;
                leftIndex = apexIndex;
                rightIndex = apexIndex;
                index = apexIndex;
            }
        }
    }
    const endX = portals[(count - 1) * 4]!, endY = portals[(count - 1) * 4 + 1]!;
    if (!same(output[(outputCount - 1) * 2]!, output[(outputCount - 1) * 2 + 1]!, endX, endY)) {
        output[outputCount * 2] = endX;
        output[outputCount * 2 + 1] = endY;
        outputCount += 1;
    }
    return Object.freeze({ points: output.slice(0, outputCount * 2), pointCount: outputCount });
}
export function measureNavigationFunnel(): Readonly<{
    readonly straightExact: boolean;
    readonly cornerExact: boolean;
    readonly reorderedExact: boolean;
    readonly maximumPoints: number;
}> {
    const straight = stringPullPortals(new Float64Array([0, 0, 0, 0, 2, 1, 2, -1, 4, 1, 4, -1, 6, 0, 6, 0])), cornerPortals = new Float64Array([0,
        0, 0, 0, 2, 2, 2, 0, 4, 4, 2, 4, 4, 6, 4, 6]), corner = stringPullPortals(cornerPortals), repeat = stringPullPortals(cornerPortals.slice());
    return Object.freeze({ straightExact: straight.pointCount === 2 && straight.points[2] === 6 && straight.points[3] === 0,
        cornerExact: corner.pointCount >= 3 && corner.points[0] === 0 && corner.points.at(-2) === 4 && corner.points.at(-1) === 6,
        reorderedExact: corner.points.length === repeat.points.length && corner.points.every((value, index) => value === repeat.points[index]),
        maximumPoints: Math.max(straight.pointCount, corner.pointCount) });
}
