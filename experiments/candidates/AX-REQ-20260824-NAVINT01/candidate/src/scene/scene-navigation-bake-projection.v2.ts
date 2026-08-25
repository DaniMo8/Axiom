import { createSceneNavigationBakePlanner, type NavigationPlanDigest,
    type SceneNavigationBakeInput } from "./scene-navigation-bake-plan.ts";

export interface SceneNavigationBakeProjectionV2 {
    readonly format: "AXNAVBAKEPROJ2";
    readonly sceneId: string;
    readonly sceneRevision: number;
    readonly agentProfileId: string;
    readonly areaCostTableId: string | null;
    readonly intentCount: number;
    readonly productKey: string;
}

export interface SceneNavigationProductFreshnessV2 {
    readonly format: "AXNAVFRESH2";
    readonly status: "current" | "stale" | "unbaked";
    readonly activeProductKey: string | null;
    readonly plannedProductKey: string;
    readonly reason: "product-key-match" | "product-key-mismatch" | "no-active-product";
    readonly projection: SceneNavigationBakeProjectionV2;
}

const HASH = /^[0-9a-f]{64}$/u;

/**
 * Candidate-only projection authority. It accepts authored input, never a caller-provided
 * plan, and recomputes full planner validation plus the canonical digest on every operation.
 */
export function createSceneNavigationBakeProjectionAuthority(digest: NavigationPlanDigest): Readonly<{
    project(input: SceneNavigationBakeInput): Promise<SceneNavigationBakeProjectionV2>;
    assess(activeProductKey: string | null, input: SceneNavigationBakeInput): Promise<SceneNavigationProductFreshnessV2>;
}> {
    const planner = createSceneNavigationBakePlanner(digest);
    const project = async (input: SceneNavigationBakeInput): Promise<SceneNavigationBakeProjectionV2> => {
        const plan = await planner.plan(input);
        return Object.freeze({ format: "AXNAVBAKEPROJ2", sceneId: plan.sceneId, sceneRevision: plan.sceneRevision,
            agentProfileId: plan.agentProfile.id, areaCostTableId: plan.areaCosts?.id ?? null,
            intentCount: plan.intentCount, productKey: plan.productKey });
    };
    const assess = async (activeProductKey: string | null,
    input: SceneNavigationBakeInput): Promise<SceneNavigationProductFreshnessV2> => {
        if (activeProductKey !== null && !HASH.test(activeProductKey))
            throw new RangeError("active navigation product key is invalid");
        const projection = await project(input), plannedProductKey = projection.productKey;
        const status = activeProductKey === null ? "unbaked" : activeProductKey === plannedProductKey ? "current" : "stale";
        return Object.freeze({ format: "AXNAVFRESH2", status, activeProductKey, plannedProductKey,
            reason: status === "unbaked" ? "no-active-product" : status === "current" ? "product-key-match" : "product-key-mismatch",
            projection });
    };
    return Object.freeze({ project, assess });
}
