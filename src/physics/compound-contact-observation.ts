import { createPhysicsConvexWorkspace, destroyPhysicsConvexWorkspace, testPhysicsConvexDistance } from "./convex-distance.ts";
import { updatePhysicsEventStream, type PhysicsEventStream } from "./physics-event-stream.ts";
export type CompoundChild = Readonly<{
    kind: "sphere";
    offset: readonly [
        number,
        number,
        number
    ];
    radius: number;
}> | Readonly<{
    kind: "box";
    offset: readonly [
        number,
        number,
        number
    ];
    halfExtents: readonly [
        number,
        number,
        number
    ];
}>;
export interface CompoundBodyObservation {
    readonly id: string;
    readonly position: readonly [
        number,
        number,
        number
    ];
    readonly orientation: readonly [
        number,
        number,
        number,
        number
    ];
    readonly sleeping: boolean;
    readonly children: readonly CompoundChild[];
}
const idPattern = /^[0-9a-f]{32}$/u, LIMIT = 10000;
function tuple(value: unknown, count: number, positive = false): value is readonly number[] {
    return Array.isArray(value) && Object.isFrozen(value) && value.length === count && Reflect.ownKeys(value).length === count + 1
        && value.every(item => typeof item === "number" && Number.isFinite(item) && Math.abs(item) <= LIMIT && (!positive || item >= 1e-4));
}
function rotate(q: readonly number[], x: number, y: number, z: number): readonly [
    number,
    number,
    number
] {
    const [qx, qy, qz, qw] = q, tx = 2 * (qy! * z - qz! * y), ty = 2 * (qz! * x - qx! * z), tz = 2 * (qx! * y - qy! * x);
    return [x + qw! * tx + qy! * tz - qz! * ty, y + qw! * ty + qz! * tx - qx! * tz,
        z + qw! * tz + qx! * ty - qy! * tx];
}
function center(body: CompoundBodyObservation, child: CompoundChild): readonly [
    number,
    number,
    number
] {
    const offset = rotate(body.orientation, ...child.offset);
    return [body.position[0] + offset[0], body.position[1] + offset[1], body.position[2] + offset[2]];
}
function boxVertices(body: CompoundBodyObservation, child: Extract<CompoundChild, {
    readonly kind: "box";
}>): Float64Array {
    const output = new Float64Array(24), origin = center(body, child);
    let write = 0;
    for (const x of [-child.halfExtents[0], child.halfExtents[0]])
        for (const y of [-child.halfExtents[1], child.halfExtents[1]])
            for (const z of [-child.halfExtents[2], child.halfExtents[2]]) {
                const point = rotate(body.orientation, x, y, z);
                output[write++] = origin[0] + point[0];
                output[write++] = origin[1] + point[1];
                output[write++] = origin[2] + point[2];
            }
    return output;
}
function sphereBox(sphereBody: CompoundBodyObservation, sphere: Extract<CompoundChild, {
    readonly kind: "sphere";
}>, boxBody: CompoundBodyObservation, box: Extract<CompoundChild, {
    readonly kind: "box";
}>): boolean {
    const sphereCenter = center(sphereBody, sphere),
    boxCenter = center(boxBody, box), dx = sphereCenter[0] - boxCenter[0], dy = sphereCenter[1] - boxCenter[1], dz = sphereCenter[2] - boxCenter[2];
    const local = rotate([-boxBody.orientation[0], -boxBody.orientation[1], -boxBody.orientation[2], boxBody.orientation[3]], dx, dy, dz);
    let distance = 0;
    for (let axis = 0; axis < 3; axis += 1) {
        const excess = Math.max(0, Math.abs(local[axis]!) - box.halfExtents[axis]!);
        distance += excess * excess;
    }
    return distance <= sphere.radius * sphere.radius;
}
function overlap(aBody: CompoundBodyObservation, a: CompoundChild, bBody: CompoundBodyObservation, b: CompoundChild): boolean {
    if (a.kind === "sphere" && b.kind === "sphere") {
        const ac = center(aBody, a), bc = center(bBody, b);
        return Math.hypot(ac[0] - bc[0], ac[1] - bc[1], ac[2] - bc[2]) <= a.radius + b.radius;
    }
    if (a.kind === "sphere" && b.kind === "box")
        return sphereBox(aBody, a, bBody, b);
    if (a.kind === "box" && b.kind === "sphere")
        return sphereBox(bBody, b, aBody, a);
    if (a.kind !== "box" || b.kind !== "box")
        throw new TypeError("compound child shape is unsupported");
    const workspace = createPhysicsConvexWorkspace(8, 32), result = new Float64Array(10);
    try {
        return testPhysicsConvexDistance(workspace, boxVertices(aBody, a), 8, boxVertices(bBody, b), 8, result) === 1;
    }
    finally {
        destroyPhysicsConvexWorkspace(workspace);
    }
}
function validateBody(body: CompoundBodyObservation): void {
    if (typeof body !== "object" || body === null || !Object.isFrozen(body) || Reflect.ownKeys(body).length !== 5 || !idPattern.test(body.id)
        || !tuple(body.position, 3) || !tuple(body.orientation, 4) || Math.abs(Math.hypot(...body.orientation) - 1) > 1e-12
        || typeof body.sleeping !== "boolean" || !Array.isArray(body.children) || !Object.isFrozen(body.children)
        || body.children.length < 1 || body.children.length > 16)
        throw new TypeError("compound body observation is invalid");
    for (const child of body.children) {
        if (typeof child !== "object" || child === null || !Object.isFrozen(child) || !tuple(child.offset, 3))
            throw new TypeError("compound child is invalid");
        if (child.kind === "sphere" ? Reflect.ownKeys(child).length !== 3 || !Number.isFinite(child.radius) || child.radius < 1e-4 || child.radius > LIMIT
            : child.kind === "box" ? Reflect.ownKeys(child).length !== 3 || !tuple(child.halfExtents, 3, true) : true)
            throw new TypeError("compound child shape is invalid");
    }
}
/** AX-PHY-079 */
export function publishCompoundContactObservations(stream: PhysicsEventStream, tick: number, bodies: readonly CompoundBodyObservation[]): number {
    if (!Array.isArray(bodies) || !Object.isFrozen(bodies) || bodies.length < 1 || bodies.length > 256
        || Reflect.ownKeys(bodies).length !== bodies.length + 1)
        throw new RangeError("compound body collection is invalid");
    const ordered: CompoundBodyObservation[] = [...bodies].sort((left, right) => left.id.localeCompare(right.id));
    ordered.forEach(validateBody);
    for (let index = 1; index < ordered.length; index += 1)
        if (ordered[index - 1]!.id === ordered[index]!.id)
            throw new Error("duplicate compound body ID");
    const contacts: {
        readonly bodyA: string;
        readonly bodyB: string;
    }[] = [];
    for (let ai = 0; ai < ordered.length; ai += 1)
        for (let bi = ai + 1; bi < ordered.length; bi += 1) {
            const a = ordered[ai]!, b = ordered[bi]!;
            if (a.children.some((ac: CompoundChild) => b.children.some((bc: CompoundChild) => overlap(a, ac, b, bc))))
                contacts.push(Object.freeze({ bodyA: a.id, bodyB: b.id }));
        }
    const sleep = ordered.map(body => Object.freeze({ bodyId: body.id, sleeping: body.sleeping }));
    return updatePhysicsEventStream(stream, tick, Object.freeze(contacts), Object.freeze(sleep));
}
