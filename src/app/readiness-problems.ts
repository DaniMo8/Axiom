import type { CapabilityResolutionReport } from "../gameplay/engine-capability-registry.ts";
import type { WorkbenchProblemRecord } from "./workbench-problems.ts";
/** AX-APP-284 */
export function composeCapabilityReadinessProblems(report: CapabilityResolutionReport, templateId: string): readonly WorkbenchProblemRecord[] {
    if (typeof report !== "object" || report === null || !Object.isFrozen(report)
        || !Array.isArray(report.findings) || !Object.isFrozen(report.findings)
        || typeof templateId !== "string" || !/^[a-z][a-z0-9.-]{0,63}$/u.test(templateId)) {
        throw new TypeError("Capability readiness input is invalid");
    }
    return Object.freeze(report.findings.map((finding, index) => Object.freeze({
        code: `AXP-ASSET-${String(index + 1).padStart(3, "0")}`,
        severity: "error" as const,
        domain: "assets" as const,
        message: finding.message,
        help: `Configure ${finding.authority} to provide ${finding.capability} for template ${templateId}.`,
        objectId: finding.providerId,
        focusActionId: "workspace.assets",
        fixActionId: "workspace.assets",
    })));
}
