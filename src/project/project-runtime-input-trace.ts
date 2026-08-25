import { canonicalizeProjectValue } from "./project-canonical.ts";
import { sha256ProjectBytes, type ProjectSha256Adapter } from "./project-digest.ts";
import { projectStableIdKey } from "./project-domain-identity.ts";
import type { NormalizedProjectDocument } from "./project-dual-read.ts";
export interface ProjectRuntimeInputTrace {
    readonly format: "AXRUNTIMEINPUTTRACE1";
    readonly projectId: string;
    readonly projectRevision: number;
    readonly launchable: boolean;
    readonly entryGameKey: string | null;
    readonly startSceneKey: string | null;
    readonly gameCount: number;
    readonly sceneCount: number;
    readonly assetCount: number;
    readonly dataCount: number;
    readonly productHashes: readonly string[];
    readonly digest: string;
}
const LIMITS = { maximumDepth: 16, maximumNodes: 400000,
    maximumStringCodeUnits: 1048576, maximumOutputBytes: 16777216 } as const;
/** AX-PRJ-153 */
export async function deriveProjectRuntimeInputTrace(project:
NormalizedProjectDocument, entryGameId: string | null, adapter: ProjectSha256Adapter): Promise<ProjectRuntimeInputTrace> {
    if (!Object.isFrozen(project) || project.format !== "AXNORMALPROJECT1" || !Object.isFrozen(project.documents)
        || typeof adapter !== "function")
        throw new TypeError("runtime input trace project is invalid");
    const games = project.documents.filter(document =>
    document.id.kind === "game-document"), scenes = project.documents.filter(document => document.id.kind === "scene"), assets = project
        .documents.filter(document => document.id.kind === "asset"), data = project.documents.filter(document => document.id.kind === "data-schema");
    if ((games.length === 0) !== (entryGameId === null))
        throw new Error("runtime entry Game configuration is incomplete");
    let entryGameKey: string | null = null, startSceneKey: string | null = null;
    if (entryGameId !== null) {
        const game = games.find(document => document.id.value === entryGameId);
        if (game === undefined || typeof game.payload !== "object" || game.payload === null || Array.isArray(game.payload))
            throw new Error("runtime entry Game is missing or invalid");
        const startSceneId = (game.payload as Record<string, unknown>)["startSceneId"], scene = typeof startSceneId === "string"
            ? scenes.find(document => document.id.value === startSceneId) : undefined;
        if (scene === undefined)
            throw new Error("runtime start Scene is missing");
        entryGameKey = projectStableIdKey(game.id);
        startSceneKey = projectStableIdKey(scene.id);
    }
    const productHashes = Object.freeze(project.documents.map(document => document.payloadHash).sort()), body = Object.freeze({
        format: "AXRUNTIMEINPUTTRACE1" as const, projectId: project.projectId, projectRevision: project.projectRevision,
        launchable: entryGameKey !== null, entryGameKey, startSceneKey, gameCount: games.length, sceneCount: scenes.length,
        assetCount: assets.length, dataCount: data.length, productHashes
    }), digest = await sha256ProjectBytes(new TextEncoder().encode(canonicalizeProjectValue(body, LIMITS)), adapter);
    return Object.freeze({ ...body, digest });
}
