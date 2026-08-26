import type { BlenderAuthoringCandidate, BlenderAuthoringProblem } from "./blender-authoring-workflow.ts";
export interface BlenderCandidateImpact { readonly assets: readonly string[]; readonly prefabs: readonly string[];
    readonly scenes: readonly string[]; readonly games: readonly string[]; readonly data: readonly string[];
    readonly playReady: boolean; readonly buildReady: boolean; readonly standaloneReachable: boolean; }
export interface BlenderPerformanceDelta { readonly triangles: number; readonly textureBytes: number; readonly joints: number;
    readonly animationKeys: number; readonly outputBytes: number; readonly renderMilliseconds: number; }
export interface BlenderCandidateReview { readonly schema: "AXBLENDREVIEW1"; readonly candidate: BlenderAuthoringCandidate;
    readonly impact: BlenderCandidateImpact; readonly performance: BlenderPerformanceDelta;
    readonly previewUrls: readonly string[]; readonly problems: readonly BlenderAuthoringProblem[]; readonly decision: "pending"; }
export interface BlenderAssetPublicationAdapter<T> { readonly prepare: (assetId: string, expectedGeneration: number,
    bytes: Uint8Array) => T; readonly commit: (prepared: T) => Readonly<{ assetId: string; generation: number; receiptId: string }>;
    readonly abort: (prepared: T) => void; }
function ownStrings(values: readonly string[], maximum: number): readonly string[] {
    if (!Object.isFrozen(values) || values.length > maximum || values.some(value => typeof value !== "string"
        || value.length < 1 || value.length > 512)) throw new RangeError("Blender review reference list is invalid");
    return Object.freeze([...values]);
}
/** AX-AST-182 */
export function createBlenderCandidateReview(candidate: BlenderAuthoringCandidate, impact: BlenderCandidateImpact,
performance: BlenderPerformanceDelta, previewUrls: readonly string[]): BlenderCandidateReview {
    if (!Object.isFrozen(candidate) || !Object.isFrozen(impact) || !Object.isFrozen(performance) || !Object.isFrozen(previewUrls)
        || !candidate.publishable || candidate.files.length < 1) throw new RangeError("Blender candidate is not reviewable");
    const ownedImpact = Object.freeze({ assets: ownStrings(impact.assets, 10_000), prefabs: ownStrings(impact.prefabs, 10_000),
        scenes: ownStrings(impact.scenes, 10_000), games: ownStrings(impact.games, 10_000), data: ownStrings(impact.data, 10_000),
        playReady: impact.playReady, buildReady: impact.buildReady, standaloneReachable: impact.standaloneReachable });
    if (![ownedImpact.playReady, ownedImpact.buildReady, ownedImpact.standaloneReachable].every(value => typeof value === "boolean")
        || !Object.values(performance).every(value => Number.isSafeInteger(value) && Math.abs(value) <= 1_073_741_824))
        throw new RangeError("Blender candidate impact or performance is invalid");
    return Object.freeze({ schema: "AXBLENDREVIEW1", candidate, impact: ownedImpact, performance: Object.freeze({ ...performance }),
        previewUrls: ownStrings(previewUrls, 32), problems: Object.freeze([...candidate.problems]), decision: "pending" });
}
/** AX-AST-183 */
export function publishBlenderCandidate<T>(review: BlenderCandidateReview, adapter: BlenderAssetPublicationAdapter<T>) {
    if (!Object.isFrozen(review) || review.schema !== "AXBLENDREVIEW1" || !Object.isFrozen(adapter)
        || !review.impact.playReady || !review.impact.buildReady) throw new RangeError("Blender review is not publishable");
    const product = review.candidate.files.find(value => value.name.toLowerCase().endsWith(".glb"));
    if (product === undefined) throw new RangeError("Blender review has no GLB product");
    const prepared = adapter.prepare(review.candidate.assetId, review.candidate.expectedGeneration, new Uint8Array(product.bytes));
    try { return Object.freeze({ ...adapter.commit(prepared), candidateTaskId: review.candidate.taskId, decision: "published" as const }); }
    catch (error) { adapter.abort(prepared); throw error; }
}
/** AX-AST-184 */
export function rejectBlenderCandidate(review: BlenderCandidateReview, reason: string) {
    if (!Object.isFrozen(review) || review.schema !== "AXBLENDREVIEW1" || typeof reason !== "string"
        || reason.length < 1 || reason.length > 1024) throw new RangeError("Blender rejection is invalid");
    return Object.freeze({ candidateTaskId: review.candidate.taskId, assetId: review.candidate.assetId,
        generation: review.candidate.expectedGeneration, decision: "rejected" as const, reason });
}
