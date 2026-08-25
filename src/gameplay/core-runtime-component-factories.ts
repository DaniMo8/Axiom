import type { TemplateComponentFactoryDefinition } from "../project/template-component-materializer.ts";
const record = (kind: string, payload: Readonly<Record<string, boolean | number | string>>) => Object.freeze({ kind, version: 1, payload });
/** AX-TPL-004 */
export function createCoreRuntimeComponentFactories(): readonly TemplateComponentFactoryDefinition[] {
    const definitions: Array<readonly [
        string,
        Readonly<Record<string, boolean | number | string>>
    ]> = [
        ["ai.navigation-agent", Object.freeze({ speed: 4, radius: 0.4 })],
        ["camera.first-person", Object.freeze({ fieldOfViewDegrees: 70, near: 0.05, far: 2000 })],
        ["combat.damageable", Object.freeze({ health: 100, maximumHealth: 100 })],
        ["combat.weapon", Object.freeze({ damage: 10, range: 100, cooldownSeconds: 0.2 })],
        ["event.area-trigger", Object.freeze({ enabled: true, radius: 2 })],
        ["event.objective-gate", Object.freeze({ objectiveId: "objective.primary", required: true })],
        ["input.semantic-controller", Object.freeze({ context: "gameplay", enabled: true })],
        ["navigation.surface", Object.freeze({ enabled: true, agentRadius: 0.4,
                nodes: "[[\"71000000000000000000000000000001\",-10,0,-10],"
                    + "[\"71000000000000000000000000000002\",10,0,-10],[\"71000000000000000000000000000003\",10,0,10],"
                    + "[\"71000000000000000000000000000004\",-10,0,10]]",
                edges: "[[0,1],[1,2],[2,3],[3,0],[1,0],[2,1],[3,2],[0,3]]" })],
        ["physics.character-controller", Object.freeze({ radius: 0.4, height: 1.8, moveSpeed: 6 })],
        ["ui.data-binding", Object.freeze({ source: "objective.primary", format: "status" })],
        ["ui.hud", Object.freeze({ enabled: true, layout: "gameplay" })]
    ];
    return Object.freeze(definitions.map(([componentType, payload]) => Object.freeze({ componentType,
        factory: Object.freeze((_sourceEntityId: string) => record(componentType, payload)) })));
}
