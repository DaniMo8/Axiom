import { mat4FromTrs, mat4InvertAffine, mat4Multiply } from "../math/mat4.ts";
import type { WorldSceneDocument, WorldSceneEntity } from "./world-scene-document.ts";
export type WorldTransformSpace = "local" | "world";
export type WorldTransformPivot = "individual" | "median";
export interface WorldTranslationPatch {
    readonly entityId: string;
    readonly positionX: number;
    readonly positionY: number;
    readonly positionZ: number;
}
export type WorldArrangementMode = "minimum" | "center" | "maximum" | "distribute";
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/u;
function values(entity: WorldSceneEntity): Record<string, unknown> {
    const payload = entity.components.find(component => component.kind === "world.transform")?.payload;
    if (typeof payload !== "object" || payload === null || Array.isArray(payload))
        throw new RangeError("World transform is unavailable");
    return payload as Record<string, unknown>;
}
function finite(record: Record<string, unknown>, key: string): number {
    const value = record[key];
    if (typeof value !== "number" || !Number.isFinite(value))
        throw new RangeError("World transform value is invalid");
    return value;
}
function localMatrix(entity: WorldSceneEntity): Float32Array {
    const source = values(entity),
    degrees = Math.PI / 180, x = finite(source, "rotationX") * degrees * .5, y = finite(source, "rotationY") * degrees * .5, z = finite(source,
    "rotationZ") * degrees * .5, sx = Math.sin(x), cx = Math.cos(x), sy = Math.sin(y), cy = Math.cos(y), sz = Math.sin(z), cz = Math.cos(z);
    const translation = new Float32Array([finite(source, "positionX"), finite(source, "positionY"), finite(source, "positionZ")]);
    const rotation = new Float32Array([sx * cy * cz + cx * sy * sz, cx * sy * cz - sx * cy * sz,
        cx * cy * sz + sx * sy * cz, cx * cy * cz - sx * sy * sz]);
    const scale = new Float32Array([finite(source, "scaleX"), finite(source, "scaleY"), finite(source, "scaleZ")]);
    return mat4FromTrs(new Float32Array(16), translation, rotation, scale);
}
function transformPoint(matrix: Float32Array, point: readonly number[]): readonly [
    number,
    number,
    number
] {
    const x = point[0]!, y = point[1]!, z = point[2]!;
    return Object.freeze([matrix[0]! * x + matrix[4]! * y + matrix[8]! * z + matrix[12]!,
        matrix[1]! * x + matrix[5]! * y + matrix[9]! * z + matrix[13]!,
        matrix[2]! * x + matrix[6]! * y + matrix[10]! * z + matrix[14]!]);
}
/** AX-WLD-045 */
export function composeWorldSelectionTranslations(documentValue: WorldSceneDocument, entityIds:
readonly string[], axis: 0 | 1 | 2, value: number, space: WorldTransformSpace, pivot: WorldTransformPivot): readonly WorldTranslationPatch[] {
    if (!Object.isFrozen(documentValue) || !Array.isArray(entityIds) || !Object.isFrozen(entityIds)
        || entityIds.length < 1 || entityIds.length > 512 || new Set(entityIds).size !== entityIds.length
        || entityIds.some(id => typeof id !== "string" || !uuid.test(id)) || ![0, 1, 2].includes(axis)
        || !Number.isFinite(value) || !["local", "world"].includes(space) || !["individual", "median"].includes(pivot))
        throw new RangeError("World translation composition is invalid");
    const byId = new Map(documentValue.entities.map(entity => [entity.id, entity])), matrices = new Map<string, Float32Array>();
    const visiting = new Set<string>();
    const world = (entity: WorldSceneEntity): Float32Array => {
        const existing = matrices.get(entity.id);
        if (existing !== undefined)
            return existing;
        if (visiting.has(entity.id))
            throw new RangeError("World transform hierarchy is cyclic");
        visiting.add(entity.id);
        const local = localMatrix(entity), parent = entity.parentId === null ? null : byId.get(entity.parentId);
        if (parent === undefined)
            throw new RangeError("World transform parent is missing");
        const result = parent === null ? local : mat4Multiply(new Float32Array(16), world(parent), local);
        visiting.delete(entity.id);
        matrices.set(entity.id, result);
        return result;
    };
    const selected = entityIds.map(id => {
        const entity = byId.get(id);
        if (entity === undefined || entity.locked)
            throw new RangeError("World transform selection is unavailable");
        return entity;
    });
    const current = selected.map(entity => space === "local"
        ? [finite(values(entity), "positionX"), finite(values(entity), "positionY"), finite(values(entity), "positionZ")] as const
        : transformPoint(world(entity), [0, 0, 0]));
    const delta = pivot === "median" ? value - current.reduce((sum, point) => sum + point[axis]!, 0) / current.length : 0;
    return Object.freeze(selected.map((entity, index) => {
        const target = [...current[index]!] as [
            number,
            number,
            number
        ];
        target[axis] = pivot === "median" ? target[axis] + delta : value;
        let local: readonly [
            number,
            number,
            number
        ] = target;
        if (space === "world" && entity.parentId !== null)
            local = transformPoint(mat4InvertAffine(new Float32Array(16), world(byId.get(entity.parentId)!)), target);
        return Object.freeze({ entityId: entity.id, positionX: local[0], positionY: local[1], positionZ: local[2] });
    }));
}
/** AX-WLD-048 */
export function arrangeWorldSelectionTranslations(documentValue: WorldSceneDocument,
entityIds: readonly string[], axis: 0 | 1 | 2, space: WorldTransformSpace, mode: WorldArrangementMode): readonly WorldTranslationPatch[] {
    if (!Object.isFrozen(documentValue) || !Array.isArray(entityIds) || !Object.isFrozen(entityIds)
        || entityIds.length < 2 || entityIds.length > 512 || new Set(entityIds).size !== entityIds.length
        || entityIds.some(id => typeof id !== "string" || !uuid.test(id)) || ![0, 1, 2].includes(axis)
        || !["local", "world"].includes(space) || !["minimum", "center", "maximum", "distribute"].includes(mode)
        || mode === "distribute" && entityIds.length < 3)
        throw new RangeError("World translation arrangement is invalid");
    const byId = new Map(documentValue.entities.map(entity => [entity.id, entity])), matrices = new Map<string, Float32Array>();
    const visiting = new Set<string>();
    const world = (entity: WorldSceneEntity): Float32Array => {
        const existing = matrices.get(entity.id);
        if (existing !== undefined)
            return existing;
        if (visiting.has(entity.id))
            throw new RangeError("World transform hierarchy is cyclic");
        visiting.add(entity.id);
        const local = localMatrix(entity), parent = entity.parentId === null ? null : byId.get(entity.parentId);
        if (parent === undefined)
            throw new RangeError("World transform parent is missing");
        const result = parent === null ? local : mat4Multiply(new Float32Array(16), world(parent), local);
        visiting.delete(entity.id);
        matrices.set(entity.id, result);
        return result;
    };
    const selected = entityIds.map(id => {
        const entity = byId.get(id);
        if (entity === undefined || entity.locked)
            throw new RangeError("World transform selection is unavailable");
        return entity;
    });
    const records = selected.map(entity => ({ entity, point: space === "local"
            ? [finite(values(entity), "positionX"), finite(values(entity), "positionY"), finite(values(entity), "positionZ")] as [
                number,
                number,
                number
            ]
            : [...transformPoint(world(entity), [0, 0, 0])] as [
                number,
                number,
                number
            ] }));
    const ordered = [...records].sort((left, right) => left.point[axis] - right.point[axis]
        || left.entity.id.localeCompare(right.entity.id)), minimum = ordered[0]!.point[axis], maximum = ordered.at(-1)!.point[axis];
    const aligned = mode === "minimum" ? minimum : mode === "maximum" ? maximum
        : records.reduce((sum, record) => sum + record.point[axis], 0) / records.length;
    return Object.freeze(ordered.map((record, index) => {
        const target = [...record.point] as [
            number,
            number,
            number
        ];
        target[axis] = mode === "distribute" ? minimum + (maximum - minimum) * index / (ordered.length - 1) : aligned;
        let local: readonly [
            number,
            number,
            number
        ] = target;
        if (space === "world" && record.entity.parentId !== null)
            local = transformPoint(mat4InvertAffine(new Float32Array(16), world(byId.get(record.entity.parentId)!)), target);
        return Object.freeze({ entityId: record.entity.id, positionX: local[0], positionY: local[1], positionZ: local[2] });
    }));
}
