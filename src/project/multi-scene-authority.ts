import { validateProjectEnvelope, type ProjectEnvelopeV1, type ProjectSectionEntry } from "./project-envelope.ts";
export type MultiSceneProjectRequest = Readonly<{
    kind: "create";
    sceneId: string;
    name: string;
}> | Readonly<{
    kind: "rename";
    sceneId: string;
    name: string;
}> | Readonly<{
    kind: "duplicate";
    sceneId: string;
    newSceneId: string;
    name: string;
}> | Readonly<{
    kind: "reorder";
    sceneIds: readonly string[];
}> | Readonly<{
    kind: "delete";
    sceneId: string;
}> | Readonly<{
    kind: "set-start";
    sceneId: string;
}>;
const uuidV7 = /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/u;
function validName(name: unknown): name is string {
    return typeof name === "string" && name.length >= 1 && name.length <= 256 && name === name.normalize("NFC")
        && !/[\u0000-\u001f\u007f]/u.test(name);
}
function ownedPayload(payload: unknown): unknown {
    return JSON.parse(JSON.stringify(payload)) as unknown;
}
/** AX-PRJ-067 */
export function composeMultiSceneProjectCandidate(project: ProjectEnvelopeV1, request: MultiSceneProjectRequest): ProjectEnvelopeV1 {
    const source = validateProjectEnvelope(project);
    if (typeof request !== "object" || request === null || !Object.isFrozen(request) || source.revision === Number.MAX_SAFE_INTEGER)
        throw new RangeError("multi-scene project request is invalid");
    const allIds = new Set([...source.worlds, ...source.assets, ...source.scenes, ...source.gameplay, ...source.data].map(entry => entry.id));
    let scenes: ProjectSectionEntry[] = source.scenes.map(scene => scene), extensions = source.extensions;
    if (request.kind === "create") {
        if (!uuidV7.test(request.sceneId) || allIds.has(request.sceneId) || !validName(request.name) || scenes.length >= 65535)
            throw new RangeError("scene creation is invalid");
        scenes.push(Object.freeze({ id: request.sceneId, name: request.name, kind: "axiom.scene-document",
            payload: Object.freeze({ sceneId: request.sceneId, revision: 0, entities: Object.freeze([]) }) }));
    }
    else if (request.kind === "rename") {
        if (!uuidV7.test(request.sceneId) || !validName(request.name) || !scenes.some(scene => scene.id === request.sceneId))
            throw new RangeError("scene rename is invalid");
        scenes = scenes.map(scene => scene.id === request.sceneId ? Object.freeze({ ...scene, name: request.name }) : scene);
    }
    else if (request.kind === "duplicate") {
        const sourceScene = scenes.find(scene => scene.id === request.sceneId);
        if (sourceScene === undefined || !uuidV7.test(request.newSceneId) || allIds.has(request.newSceneId) || !validName(request.name)
            || scenes.length >= 65535)
            throw new RangeError("scene duplication is invalid");
        const payload = ownedPayload(sourceScene.payload);
        if (sourceScene.kind === "axiom.scene-document" && typeof payload === "object" && payload !== null && !Array.isArray(payload))
            (payload as Record<string, unknown>)["sceneId"] = request.newSceneId;
        scenes.push(Object.freeze({ id: request.newSceneId, name: request.name, kind: sourceScene.kind, payload }));
    }
    else if (request.kind === "reorder") {
        if (!Array.isArray(request.sceneIds) || !Object.isFrozen(request.sceneIds) || request.sceneIds.length !== scenes.length
            || new Set(request.sceneIds).size !== scenes.length || request.sceneIds.some(id => !uuidV7.test(id)))
            throw new RangeError("scene reorder is invalid");
        const byId = new Map(scenes.map(scene => [scene.id, scene]));
        if (request.sceneIds.some(id => !byId.has(id)))
            throw new RangeError("scene reorder is incomplete");
        scenes = request.sceneIds.map(id => byId.get(id)!);
    }
    else if (request.kind === "delete") {
        if (!uuidV7.test(request.sceneId) || scenes.length <= 1 || !scenes.some(scene => scene.id === request.sceneId))
            throw new RangeError("scene deletion is invalid");
        scenes = scenes.filter(scene => scene.id !== request.sceneId);
        const flow = source.extensions["axiom.scene-flow"];
        if (typeof flow === "object" && flow !== null && !Array.isArray(flow)
            && (flow as Record<string, unknown>)["startSceneId"] === request.sceneId)
            extensions = Object.freeze({ ...source.extensions,
                "axiom.scene-flow": Object.freeze({ startSceneId: scenes[0]!.id }) });
    }
    else if (request.kind === "set-start") {
        if (!uuidV7.test(request.sceneId) || !scenes.some(scene => scene.id === request.sceneId))
            throw new RangeError("start scene is invalid");
        extensions = Object.freeze({ ...source.extensions,
            "axiom.scene-flow": Object.freeze({ startSceneId: request.sceneId }) });
    }
    else
        throw new RangeError("multi-scene operation is unsupported");
    return validateProjectEnvelope({ ...source, revision: source.revision + 1, scenes, extensions });
}
