import type { ProjectEnvelopeV1 } from "../project/project-envelope.ts";
import { validateGameAuthoringDocument } from "../project/game-document-authoring.ts";
import { analyzeSceneDependencies } from "../project/scene-dependency-analysis.ts";
import type { WorkbenchProblemRecord } from "./workbench-problems.ts";

const problem = (code: string, domain: "project" | "world" | "game", message: string, help: string,
objectId?: string): WorkbenchProblemRecord => Object.freeze({ code, severity: "error" as const, domain, message, help,
    ...(objectId === undefined ? {} : { objectId }) });

/** AX-APP-584 */
export function composeNativePlayReadinessProblems(project: ProjectEnvelopeV1): readonly WorkbenchProblemRecord[] {
    const records: WorkbenchProblemRecord[] = [], games = project.gameplay.filter(entry => entry.kind === "axiom.game-document"),
    scenes = new Set(project.scenes.map(scene => scene.id));
    if (games.length === 0)
        return Object.freeze([]);
    for (const [index, entry] of games.entries()) {
        try {
            const game = validateGameAuthoringDocument(entry.payload);
            if (!scenes.has(game.startSceneId)) records.push(problem(`AXP-GAME-${100 + index}`, "game",
                `Game ${entry.name} cannot start because its Start Scene is missing.`, "Choose an existing Start Scene in Game setup.", entry.id));
            for (const transition of game.sceneTransitions ?? [])
                if (!scenes.has(transition.fromSceneId) || !scenes.has(transition.toSceneId)) records.push(problem(
                    `AXP-GAME-${300 + records.length}`, "game", `Scene transition ${transition.id} points to a missing Scene.`,
                    "Choose existing From and To Scenes in Game setup.", entry.id));
        }
        catch (error) {
            records.push(problem(`AXP-GAME-${200 + index}`, "game", `Game ${entry.name} is not ready for Play.`,
            error instanceof Error ? error.message : "Open Game setup and repair the document.", entry.id));
        }
    }
    for (const [index, issue] of analyzeSceneDependencies(project).entries()) records.push(problem(`AXP-WORLD-${100 + index}`, "world",
        `Scene dependency is missing at ${issue.path}.`, `Replace the missing ${issue.kind} reference ${issue.targetId}.`, issue.sceneId));
    return Object.freeze(records);
}
