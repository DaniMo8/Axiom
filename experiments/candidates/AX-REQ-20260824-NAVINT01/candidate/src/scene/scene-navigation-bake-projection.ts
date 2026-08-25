import type { SceneNavigationBakePlan } from "./scene-navigation-bake-plan.ts";

export interface SceneNavigationBakeProjection {
    readonly format: "AXNAVBAKEPROJ1";
    readonly sceneId: string;
    readonly sceneRevision: number;
    readonly agentProfileId: string;
    readonly areaCostTableId: string | null;
    readonly intentCount: number;
    readonly productKey: string;
}

export interface SceneNavigationProductFreshness {
    readonly format: "AXNAVFRESH1";
    readonly status: "current" | "stale" | "unbaked";
    readonly activeProductKey: string | null;
    readonly plannedProductKey: string;
    readonly reason: "product-key-match" | "product-key-mismatch" | "no-active-product";
}

const HASH = /^[0-9a-f]{64}$/u;

function requirePlan(value: SceneNavigationBakePlan): SceneNavigationBakePlan {
    if (value === null || typeof value !== "object" || !Object.isFrozen(value)
        || value.format !== "AXNAVBAKEPLAN1" || value.plannerVersion !== 1
        || typeof value.sceneId !== "string" || !Number.isSafeInteger(value.sceneRevision) || value.sceneRevision < 1
        || typeof value.agentProfile?.id !== "string" || !Number.isSafeInteger(value.intentCount) || value.intentCount < 0
        || !HASH.test(value.productKey))
        throw new TypeError("navigation bake plan projection input is invalid");
    return value;
}

/** Candidate-only shared projection; grants no UI, agent, product, or publication authority. */
export function projectSceneNavigationBakePlan(plan: SceneNavigationBakePlan): SceneNavigationBakeProjection {
    const source = requirePlan(plan);
    return Object.freeze({ format: "AXNAVBAKEPROJ1", sceneId: source.sceneId, sceneRevision: source.sceneRevision,
        agentProfileId: source.agentProfile.id, areaCostTableId: source.areaCosts?.id ?? null,
        intentCount: source.intentCount, productKey: source.productKey });
}

/** Candidate-only comparison of an active derived product key with a newly planned key. */
export function assessSceneNavigationProductFreshness(activeProductKey: string | null,
planned: SceneNavigationBakePlan): SceneNavigationProductFreshness {
    const plannedProductKey = requirePlan(planned).productKey;
    if (activeProductKey !== null && !HASH.test(activeProductKey))
        throw new RangeError("active navigation product key is invalid");
    const status = activeProductKey === null ? "unbaked" : activeProductKey === plannedProductKey ? "current" : "stale";
    return Object.freeze({ format: "AXNAVFRESH1", status, activeProductKey, plannedProductKey,
        reason: status === "unbaked" ? "no-active-product" : status === "current" ? "product-key-match" : "product-key-mismatch" });
}
