import { createPrefabTemplate, readPrefabTemplateSnapshot, type PrefabTemplate } from "./prefab-template.ts";
const limits = Object.freeze({ maximumBytes: 16777216, maximumEntities: 10000 });
/** AX-ENT-023 */
export function encodePrefabTemplate(template: PrefabTemplate): Uint8Array {
    if (!Object.isFrozen(template) || template.closed)
        throw new TypeError("Prefab template is unavailable");
    const snapshot = readPrefabTemplateSnapshot(template), descriptors = snapshot.map(value => Object.freeze({
        componentMask: value.componentMask, localId: value.localId, parentLocalId: value.parentLocalId,
        translation: value.translation
    })), text = JSON.stringify({
        descriptors, format: "AXPFB1", prefabId: template.prefabId
    });
    const bytes = new TextEncoder().encode(text);
    if (descriptors.length > limits.maximumEntities || bytes.byteLength > limits.maximumBytes)
        throw new RangeError("Prefab document exceeds persistence limits");
    return bytes;
}
/** AX-ENT-024 */
export function decodePrefabTemplate(bytes: Uint8Array): PrefabTemplate {
    if (!(bytes instanceof Uint8Array) || bytes.byteLength < 1 || bytes.byteLength > limits.maximumBytes)
        throw new RangeError("Prefab document bytes are invalid");
    const text = new TextDecoder("utf-8", { fatal: true }).decode(bytes), value: unknown = JSON.parse(text);
    if (typeof value !== "object" || value === null || Array.isArray(value) || JSON.stringify(value) !== text)
        throw new TypeError("Prefab document is not canonical");
    const record = value as Record<string, unknown>, descriptors = record["descriptors"];
    if (Object.keys(record).join("\0") !== "descriptors\0format\0prefabId" || record["format"] !== "AXPFB1"
        || typeof record["prefabId"] !== "string" || !Array.isArray(descriptors)
        || descriptors.length < 1 || descriptors.length > limits.maximumEntities)
        throw new TypeError("Prefab document fields are invalid");
    const owned = Object.freeze(descriptors.map(descriptor => {
        if (typeof descriptor !== "object" || descriptor === null || Array.isArray(descriptor))
            throw new TypeError("Prefab descriptor is invalid");
        const source = descriptor as Record<string, unknown>, translation = source["translation"];
        if (Object.keys(source).join("\0") !== "componentMask\0localId\0parentLocalId\0translation"
            || !Array.isArray(translation) || translation.length !== 3)
            throw new TypeError("Prefab descriptor fields are invalid");
        return Object.freeze({ localId: source["localId"], parentLocalId: source["parentLocalId"],
            componentMask: source["componentMask"], translation: Object.freeze([...translation]) });
    }));
    return createPrefabTemplate(record["prefabId"], owned as never);
}
