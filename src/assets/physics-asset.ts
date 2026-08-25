export interface PhysicsAssetDocument {
    readonly name: string;
    readonly shapes: readonly unknown[];
    readonly body: unknown;
    readonly constraints: readonly unknown[];
    readonly ragdoll: readonly unknown[];
}
const CONTROL = /[\u0000-\u001f\u007f-\u009f]/u;
function object(value: unknown, keys: readonly string[]): Record<string, unknown> {
    if (typeof value !== "object" || value === null
        || Array.isArray(value) || JSON.stringify(Object.keys(value)) !== JSON.stringify(keys))
        throw new RangeError("physics object shape is invalid");
    return value as Record<string, unknown>;
}
function number(value: unknown, minimum: number, maximum: number): number {
    if (typeof value !== "number" || !Number.isFinite(value)
        || value < minimum || value > maximum)
        throw new RangeError("physics number is invalid");
    return value === 0 ? 0 : value;
}
function vector(value: unknown, count: number, minimum: number, maximum: number): readonly number[] {
    if (!Array.isArray(value)
        || value.length !== count)
        throw new RangeError("physics vector is invalid");
    return Object.freeze(value.map(item => number(item, minimum, maximum)));
}
/** AX-ADB-078 */
export function compilePhysicsAsset(input: unknown): PhysicsAssetDocument {
    const root = object(input, ["name", "shapes", "body", "constraints", "ragdoll"]), name = root["name"];
    if (typeof name !== "string" || name.trim() !== name || name.length < 1 || Array.from(name).length > 128 || CONTROL.test(name))
        throw new RangeError("physics asset name is invalid");
    if (!Array.isArray(root["shapes"]) || root["shapes"].length < 1 || root["shapes"].length > 256)
        throw new RangeError("physics shapes are invalid");
    const shapes = Object.freeze(root["shapes"].map((candidate, index) => {
        const shape = object(candidate, ["id", "kind", "position", "rotation", "parameters"]), kind = shape["kind"];
        if (shape["id"] !== index || !["box", "sphere", "capsule", "convex"].includes(String(kind)))
            throw new RangeError("physics shape identity is invalid");
        const parameters = kind === "convex" ? vector(shape["parameters"], (shape["parameters"] as unknown[])?.length, -100000, 100000)
            : vector(shape["parameters"], kind === "box" ? 3 : 2, .0001, 100000);
        if (kind === "convex" && (parameters.length < 12 || parameters.length > 196608 || parameters.length % 3 !== 0))
            throw new RangeError("convex vertices are invalid");
        return Object.freeze({ id: index, kind, position: vector(shape["position"], 3, -100000, 100000),
            rotation: vector(shape["rotation"], 4, -1, 1), parameters });
    }));
    const body = object(root["body"], ["mass", "centerOfMass", "inertia", "friction", "restitution"]);
    const compiledBody = Object.freeze({ mass: number(body["mass"], .0001, 1e9), centerOfMass: vector(body["centerOfMass"], 3, -100000, 100000),
        inertia: vector(body["inertia"], 3, .000001, 1e12), friction: number(body["friction"], 0, 10), restitution: number(body["restitution"], 0, 1) });
    if (!Array.isArray(root["constraints"]) || root["constraints"].length > 1024 || !Array.isArray(root["ragdoll"]) || root["ragdoll"].length > 1024)
        throw new RangeError("physics relationships are invalid");
    const constraints = Object.freeze(root["constraints"].map((candidate, index) => {
        const item = object(candidate, ["id", "kind", "bodyA", "bodyB", "minimum", "maximum"]);
        if (item["id"] !== index || !["fixed", "hinge", "ball"].includes(String(item["kind"])))
            throw new RangeError("constraint identity is invalid");
        return Object.freeze({ id: index, kind: item["kind"], bodyA: number(item["bodyA"], 0, 65535),
            bodyB: number(item["bodyB"], 0, 65535), minimum: number(item["minimum"], -180, 180), maximum: number(item["maximum"], -180, 180) });
    }));
    const ragdoll = Object.freeze(root["ragdoll"].map((candidate) => {
        const item = object(candidate, ["joint", "shape", "constraint"]);
        return Object.freeze({ joint: number(item["joint"], 0, 65535), shape: number(item["shape"], 0, shapes.length - 1),
            constraint: number(item["constraint"], -1, constraints.length - 1) });
    }));
    return Object.freeze({ name, shapes, body: compiledBody, constraints, ragdoll });
}
/** AX-ADB-079 */
export function encodePhysicsAsset(input: unknown): Uint8Array {
    return new TextEncoder().encode(JSON.stringify({ format: "AXPHYS1",
        asset: compilePhysicsAsset(input) }));
}
/** AX-ADB-080 */
export function decodePhysicsAsset(bytes: Uint8Array): PhysicsAssetDocument {
    if (!(bytes instanceof Uint8Array) || bytes.length < 2 || bytes.length > 16777216)
        throw new RangeError("physics artifact is invalid");
    let value: unknown;
    try {
        value = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
    }
    catch {
        throw new TypeError("physics artifact JSON is invalid");
    }
    const root = object(value, ["format", "asset"]);
    if (root["format"] !== "AXPHYS1")
        throw new RangeError("physics artifact format is invalid");
    const asset = compilePhysicsAsset(root["asset"]);
    if (new TextDecoder().decode(bytes) !== JSON.stringify({ format: "AXPHYS1", asset }))
        throw new RangeError("physics artifact is not canonical");
    return asset;
}
