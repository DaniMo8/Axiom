import type { EngineCapabilityRegistry } from "../gameplay/engine-capability-registry.ts";
import { composeProjectTemplateCandidate, type ProjectTemplateDescriptor } from "../project/project-template-composer.ts";
export interface ProjectTemplateConformanceReport {
    readonly templateId: string;
    readonly structurallyCreatable: boolean;
    readonly playable: boolean;
    readonly entityCount: number;
    readonly componentTypeCount: number;
    readonly inputActionCount: number;
    readonly navigationCapabilityCount: number;
    readonly actionCapabilityCount: number;
    readonly flowNodeCount: number;
    readonly missingCapabilities: readonly string[];
    readonly workflow: readonly string[];
}
/** AX-DMO-003 */
export function assessAuthoredProjectConformance(registry: EngineCapabilityRegistry, template: ProjectTemplateDescriptor): ProjectTemplateConformanceReport {
    const candidate = composeProjectTemplateCandidate(registry, template), providers = template.manifest.providers;
    const missing = Object.freeze(candidate.capabilities.findings.map(finding => finding.capability).sort());
    return Object.freeze({
        templateId: template.id,
        structurallyCreatable: candidate.readiness.ready,
        playable: candidate.ready,
        entityCount: candidate.preview.entityCount,
        componentTypeCount: candidate.preview.componentTypeCount,
        inputActionCount: candidate.preview.inputActionCount,
        navigationCapabilityCount: providers.filter(value => value.capability.startsWith("navigation.")).length,
        actionCapabilityCount: providers.filter(value => /^(combat|event|flow|strategy)\./u.test(value.capability)).length,
        flowNodeCount: candidate.preview.flowNodeCount,
        missingCapabilities: missing,
        workflow: Object.freeze(["select-template", "create-project", "resolve-problems", "save-project",
            "open-project", "start-play", "complete-success-or-failure"])
    });
}
