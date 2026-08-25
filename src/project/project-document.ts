import { canonicalizeProjectValue, decodeCanonicalProjectValue } from "./project-canonical.ts";
import { validateProjectEnvelope, type ProjectEnvelopeV1 } from "./project-envelope.ts";
const uuidV7 = /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/u;
const limits = { maximumDepth: 128, maximumNodes: 4000000,
    maximumStringCodeUnits: 1048576, maximumOutputBytes: 67108864 } as const;
const encoder = new TextEncoder();
function derivedRootId(sceneId: string, discriminator: number): string {
    const final = Number.parseInt(sceneId.at(-1)!, 16), replacement = (final ^ discriminator).toString(16);
    return `${sceneId.slice(0, -1)}${replacement}`;
}
function derivedRootIds(projectId: string, sceneId: string): readonly [string, string, string] {
    const used = new Set([projectId, sceneId]), values: string[] = [];
    for (let discriminator = 1; discriminator < 16 && values.length < 3; discriminator += 1) {
        const candidate = derivedRootId(sceneId, discriminator);
        if (!used.has(candidate)) { used.add(candidate); values.push(candidate); }
    }
    if (values.length !== 3) throw new TypeError("new project root IDs are invalid");
    return values as unknown as readonly [string, string, string];
}
function projectDocumentName(value: unknown): string {
    if (typeof value !== "string" || value.length < 1 || value.length > 256)
        throw new RangeError("project name is invalid");
    for (let index = 0; index < value.length; index += 1) {
        const unit = value.charCodeAt(index);
        if (unit >= 0xd800 && unit <= 0xdbff) {
            const low = value.charCodeAt(index + 1);
            if (low < 0xdc00 || low > 0xdfff)
                throw new RangeError("project name Unicode is invalid");
            index += 1;
        }
        else if (unit >= 0xdc00 && unit <= 0xdfff)
            throw new RangeError("project name Unicode is invalid");
    }
    return value;
}
/** AX-PRJ-018 */
export function createNewProjectEnvelope(projectId: string, initialSceneId: string, projectName: string): ProjectEnvelopeV1 {
    if (!uuidV7.test(projectId) || !uuidV7.test(initialSceneId) || projectId === initialSceneId)
        throw new TypeError("new project IDs are invalid");
    const name = projectDocumentName(projectName);
    const [gameId, assetId, dataId] = derivedRootIds(projectId, initialSceneId);
    return validateProjectEnvelope({ magic: "AXIOM_PROJECT", schemaVersion: 1, projectId, revision: 0,
        worlds: [],
        assets: [{ id: assetId, name: "Asset Library", kind: "axiom.asset-library", payload: { assets: [] } }],
        scenes: [{ id: initialSceneId, name, kind: "scene", payload: { roots: [] } }],
        gameplay: [{ id: gameId, name, kind: "axiom.game-document", payload: { startSceneId: initialSceneId } }],
        data: [{ id: dataId, name: "Game Data", kind: "axiom.data-root", payload: { schemas: [] } }],
        extensions: { "axiom.project": { name, createdWith: "0.1.0" } }, blobs: [] });
}
/** AX-PRJ-019 */
export function encodeProjectFile(envelope: ProjectEnvelopeV1): Uint8Array {
    const validated = validateProjectEnvelope(envelope);
    return encoder.encode(canonicalizeProjectValue(validated, limits));
}
/** AX-PRJ-020 */
export function decodeProjectFile(bytes: Uint8Array): ProjectEnvelopeV1 {
    return validateProjectEnvelope(decodeCanonicalProjectValue(bytes, limits));
}
