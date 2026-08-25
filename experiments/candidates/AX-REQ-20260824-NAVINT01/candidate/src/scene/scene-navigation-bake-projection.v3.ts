import { createSceneNavigationBakePlannerV2 } from "./scene-navigation-bake-plan.v2.ts";
import type { NavigationPlanDigest, SceneNavigationBakeInput } from "./scene-navigation-bake-plan.ts";

export interface SceneNavigationBakeProjectionV3 {
    readonly format: "AXNAVBAKEPROJ3"; readonly status: "unbaked"; readonly reason: "derived-product-authority-unavailable";
    readonly sceneId: string; readonly sceneRevision: number; readonly agentProfileId: string;
    readonly areaCostTableId: string | null; readonly intentCount: number; readonly plannedProductKey: string;
    readonly limitations: readonly ["NO_AUTHENTICATED_DERIVED_PRODUCT", "NO_CURRENT_FRESHNESS_CLAIM"];
}

/** Attempt 0004 never accepts a caller-provided active key and cannot claim current. */
export function createSceneNavigationBakeProjectionAuthorityV3(digest: NavigationPlanDigest): Readonly<{
    project(input: SceneNavigationBakeInput): Promise<SceneNavigationBakeProjectionV3>;
}> {
    const planner = createSceneNavigationBakePlannerV2(digest);
    return Object.freeze({ async project(input: SceneNavigationBakeInput): Promise<SceneNavigationBakeProjectionV3> {
        const plan = await planner.plan(input);
        return Object.freeze({ format: "AXNAVBAKEPROJ3", status: "unbaked", reason: "derived-product-authority-unavailable",
            sceneId: plan.sceneId, sceneRevision: plan.sceneRevision, agentProfileId: plan.agentProfile.id,
            areaCostTableId: plan.areaCosts?.id ?? null, intentCount: plan.intentCount, plannedProductKey: plan.productKey,
            limitations: Object.freeze(["NO_AUTHENTICATED_DERIVED_PRODUCT", "NO_CURRENT_FRESHNESS_CLAIM"] as const) });
    } });
}
