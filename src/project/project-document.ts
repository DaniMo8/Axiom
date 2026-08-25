import { canonicalizeProjectValue, decodeCanonicalProjectValue } from "./project-canonical.ts";
import { validateProjectEnvelope, type ProjectEnvelopeV1 } from "./project-envelope.ts";
const uuidV7 = /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/u;
const limits = { maximumDepth: 128, maximumNodes: 4000000,
    maximumStringCodeUnits: 1048576, maximumOutputBytes: 67108864 } as const;
const encoder = new TextEncoder();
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
    return validateProjectEnvelope({ magic: "AXIOM_PROJECT", schemaVersion: 1, projectId, revision: 0,
        worlds: [], assets: [], scenes: [{ id: initialSceneId, name, kind: "scene", payload: { roots: [] } }],
        gameplay: [], data: [], extensions: { "axiom.project": { name, createdWith: "0.1.0" } }, blobs: [] });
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
