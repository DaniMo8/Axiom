import { createTenPinScoringRuleAsset, type TenPinScoringRuleAsset } from "../gameplay/ten-pin-scoring-rule.ts";
import { bowlingAcceptanceManifest,
bowlingAcceptanceRequirements, rpgAcceptanceManifest, rpgAcceptanceRequirements } from "../conformance/rpg-bowling-project-fixtures.ts";
import { assessDemoProjectReadiness,
type DemoProjectManifest, type DemoReadinessReport, type DemoReadinessRequirements } from "../gameplay/project-readiness.ts";
import type { NarrativeNode } from "../gameplay/narrative-graph.ts";
export interface RpgProjectTemplateComposition {
    readonly manifest: DemoProjectManifest;
    readonly requirements: DemoReadinessRequirements;
    readonly readiness: DemoReadinessReport;
    readonly narrativeNodes: readonly NarrativeNode[];
}
export interface BowlingProjectTemplateComposition {
    readonly manifest: DemoProjectManifest;
    readonly requirements: DemoReadinessRequirements;
    readonly readiness: DemoReadinessReport;
    readonly scoringRule: TenPinScoringRuleAsset;
    readonly physicsAuthorities: readonly string[];
}
const node = (id: string, kind: NarrativeNode["kind"], text: string, nextIds: readonly string[]): NarrativeNode => Object.freeze({
    id, kind, text, nextIds: Object.freeze([...nextIds]), eventNodeId: null, dataDefinitionId: null, dataOwnerId: null,
});
/** AX-DMO-001 */
export function composeRpgProjectTemplate(): RpgProjectTemplateComposition {
    const ids = ["61000000000000000000000000000001", "61000000000000000000000000000002",
        "61000000000000000000000000000003", "61000000000000000000000000000004"];
    const narrativeNodes = Object.freeze([
        node(ids[0]!, "dialogue", "The village gate is sealed.", Object.freeze([ids[1]!])),
        node(ids[1]!, "choice", "Will you recover the gate key?", Object.freeze([ids[2]!])),
        node(ids[2]!, "objective", "Recover the key and return.", Object.freeze([ids[3]!])),
        node(ids[3]!, "outcome", "The road to the dungeon is open.", Object.freeze([])),
    ]);
    return Object.freeze({ manifest: rpgAcceptanceManifest, requirements: rpgAcceptanceRequirements,
        readiness: assessDemoProjectReadiness(rpgAcceptanceManifest, rpgAcceptanceRequirements), narrativeNodes });
}
/** AX-DMO-002 */
export function composeBowlingProjectTemplate(): BowlingProjectTemplateComposition {
    return Object.freeze({ manifest: bowlingAcceptanceManifest, requirements: bowlingAcceptanceRequirements,
        readiness: assessDemoProjectReadiness(bowlingAcceptanceManifest, bowlingAcceptanceRequirements),
        scoringRule: createTenPinScoringRuleAsset(), physicsAuthorities: Object.freeze([
            "physics.compound-manifold", "physics.accumulated-contact", "physics.rigid-com", "physics.event-stream",
        ]) });
}
