import { fpsAcceptanceManifest, fpsAcceptanceRequirements } from "../conformance/fps-project-fixture.ts";
import { rtsAcceptanceManifest, rtsAcceptanceRequirements } from "../conformance/rts-project-fixture.ts";
import { bowlingAcceptanceManifest,
bowlingAcceptanceRequirements, rpgAcceptanceManifest, rpgAcceptanceRequirements } from "../conformance/rpg-bowling-project-fixtures.ts";
import type { ProjectTemplateDescriptor } from "./project-template-composer.ts";
export const fpsProjectTemplate = Object.freeze({
    id: "template.acceptance-fps", title: "First-Person Action", summary: "A complete combat, patrol, objective and scene-flow starting point.",
    manifest: fpsAcceptanceManifest, requirements: fpsAcceptanceRequirements,
    play: Object.freeze({ startFlowNodeId: "51000000000000000000000000000001" }),
}) satisfies ProjectTemplateDescriptor;
export const rtsProjectTemplate = Object.freeze({
    id: "template.acceptance-rts", title: "Real-Time Strategy", summary: "A complete selection, production, formation, fog and win-flow starting point.",
    manifest: rtsAcceptanceManifest, requirements: rtsAcceptanceRequirements,
    play: Object.freeze({ startFlowNodeId: "52000000000000000000000000000001" }),
}) satisfies ProjectTemplateDescriptor;
export const rpgProjectTemplate = Object.freeze({
    id: "template.acceptance-rpg", title: "Role-Playing Adventure",
    summary: "A dialogue, quest, inventory and outcome starting point.",
    manifest: rpgAcceptanceManifest, requirements: rpgAcceptanceRequirements,
    play: Object.freeze({ startFlowNodeId: "53000000000000000000000000000001" }),
}) satisfies ProjectTemplateDescriptor;
export const bowlingProjectTemplate = Object.freeze({
    id: "template.acceptance-bowling", title: "Ten-Pin Bowling",
    summary: "A physical ball, rack, scoring and round-flow starting point.",
    manifest: bowlingAcceptanceManifest, requirements: bowlingAcceptanceRequirements,
    play: Object.freeze({ startFlowNodeId: "54000000000000000000000000000001" }),
}) satisfies ProjectTemplateDescriptor;
export const acceptanceProjectTemplates = Object.freeze([
    fpsProjectTemplate, rtsProjectTemplate, rpgProjectTemplate, bowlingProjectTemplate,
]);
