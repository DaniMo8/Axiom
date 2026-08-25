import { createProjectDomainMutationCommand } from "../project/project-domain-command.ts";
import type { ProjectSha256Adapter } from "../project/project-digest.ts";
import type { ProjectWorkspace } from "../project/project-workspace.ts";
import { upsertWorkspaceGameDocumentV2 } from "../project/project-workspace.ts";
import type { GameAuthoringDocument, GameInputActionDraft, GameLoseConditionDraft, GameObjectiveDraft,
    GameSceneTransitionDraft } from "../project/game-document-authoring.ts";
export interface GameDocumentAuthoringUi {
    readonly refresh: () => void;
    readonly destroy: () => void;
}
const parts = (line: string, count: number) => {
    const values = line.split("|").map(value => value.trim());
    if (values.length !== count || values.some(value => !value))
        throw new Error(`Use ${count} values separated by | on each line.`);
    return values;
};
/** AX-APP-575 */
export function parseGameInputActionRows(value: string): readonly GameInputActionDraft[] {
    return Object.freeze(value.split(/\r?\n/u).map(value => value.trim()).filter(Boolean)
        .map(line => {
        const [id, label, raw] = parts(line, 3), bindings = raw!.split(",").map(value => value.trim()).filter(Boolean);
        if (!bindings.length)
            throw new Error("Each input action needs a binding.");
        return Object.freeze({ id: id!, label: label!, bindings: Object.freeze(bindings) });
    }));
}
/** AX-APP-576 */
export function parseGameObjectiveRows(value: string): readonly GameObjectiveDraft[] {
    return Object.freeze(value.split(/\r?\n/u).map(value => value.trim()).filter(Boolean)
        .map(line => { const [id, label] = parts(line, 2); return Object.freeze({ id: id!, label: label!, winWhen: "completed" as const }); }));
}
/** AX-APP-579 */
export function parseGameLoseConditionRows(value: string): readonly GameLoseConditionDraft[] {
    return Object.freeze(value.split(/\r?\n/u).map(value => value.trim()).filter(Boolean)
        .map(line => { const [id, label] = parts(line, 2); return Object.freeze({ id: id!, label: label!, loseWhen: "failed" as const }); }));
}
/** AX-APP-580 */
export function parseGameSceneTransitionRows(value: string): readonly GameSceneTransitionDraft[] {
    return Object.freeze(value.split(/\r?\n/u).map(value => value.trim()).filter(Boolean).map(line => {
        const [id, fromSceneId, eventId, toSceneId] = parts(line, 4);
        return Object.freeze({ id: id!, fromSceneId: fromSceneId!, eventId: eventId!, toSceneId: toSceneId! });
    }));
}
function need<T extends Element>(root: ParentNode, selector: string): T {
    const value = root.querySelector<T>(selector);
    if (!value)
        throw new Error(`Game editor control ${selector} is missing`);
    return value;
}
/** AX-APP-577 */
export function initializeGameDocumentAuthoringUi(root:
ParentNode, workspace: ProjectWorkspace, idFactory: () => string, adapter: ProjectSha256Adapter): GameDocumentAuthoringUi {
    const gameSelect = need<HTMLSelectElement>(root,
    "#game-document-select"), gameId = need<HTMLInputElement>(root, "#game-document-id"), name = need<HTMLInputElement>(root, "#game-document-name"),
    start = need<HTMLSelectElement>(root, "#game-start-scene"), actions = need<HTMLTextAreaElement>(root, "#game-input-actions"), objectives
    = need<HTMLTextAreaElement>(root, "#game-objectives"), lose = need<HTMLTextAreaElement>(root, "#game-lose-conditions"), transitions
    = need<HTMLTextAreaElement>(root, "#game-scene-transitions"), hud = need<HTMLInputElement>(root, "#game-hud-text"), hudData = need<HTMLInputElement>(root,
    "#game-hud-binding"), music = need<HTMLInputElement>(root, "#game-music-asset"), captions = need<HTMLInputElement>(root, "#game-captions-enabled"),
    captionData = need<HTMLInputElement>(root, "#game-caption-data"), add = need<HTMLButtonElement>(root, "#game-document-add"),
    save = need<HTMLButtonElement>(root, "#game-document-save"), status = need<HTMLOutputElement>(root, "#game-document-status");
    let draftId: string | null = null, busy = false;
    const load = () => {
        const entry = workspace.project.gameplay.find(value => value.id === gameSelect.value);
        const payload = entry?.payload as Partial<GameAuthoringDocument> | undefined;
        gameId.value = draftId ?? entry?.id ?? "";
        name.value = entry?.name ?? "New Game";
        start.value = payload?.startSceneId ?? workspace.project.scenes[0]?.id ?? "";
        actions.value = payload?.format === "AXGAME1"
            ? payload.inputActions?.map(row => `${row.id} | ${row.label} | ${row.bindings.join(", ")}`).join("\n") ?? ""
            : "move | Move | KeyW";
        objectives.value = payload?.format === "AXGAME1"
            ? payload.objectives?.map(row => `${row.id} | ${row.label}`).join("\n") ?? ""
            : "finish | Reach the finish";
        lose.value = payload?.format === "AXGAME1"
            ? payload.loseConditions?.map(row => `${row.id} | ${row.label}`).join("\n") ?? "" : "fall | Fell off the course";
        transitions.value = payload?.format === "AXGAME1"
            ? payload.sceneTransitions?.map(row => `${row.id} | ${row.fromSceneId} | ${row.eventId} | ${row.toSceneId}`).join("\n") ?? "" : "";
        hud.value = payload?.hud?.text ?? "Reach the finish";
        hudData.value = payload?.hud?.bindingDataId ?? "";
        music.value = payload?.audio?.musicAssetId ?? "";
        captions.checked = payload?.audio?.captionsEnabled ?? true;
        captionData.value = payload?.audio?.captionDataId ?? "";
    };
    const refresh = () => {
        const prior = draftId ?? gameSelect.value;
        gameSelect.replaceChildren(...workspace.project
            .gameplay.filter(value => value.kind === "axiom.game-document").map(value => new Option(value.name, value.id)));
        start.replaceChildren(...workspace
            .project.scenes.map(value => new Option(value.name, value.id)));
        if ([...gameSelect.options].some(value => value.value === prior))
            gameSelect.value = prior;
        load();
    };
    const select = () => {
        draftId
            = null;
        load();
    }, create = () => { draftId = idFactory(); gameSelect.value = ""; load(); name.focus(); status.value = "New Game draft ready."; };
    const submit = async () => {
        if (busy)
            return;
        busy = true;
        save.disabled = true;
        status.value = "Saving Game…";
        try {
            const targetId = draftId ?? gameSelect.value;
            if (!targetId)
                throw new Error("Choose or create a Game first.");
            const document: GameAuthoringDocument = Object.freeze({ format:
            "AXGAME1", startSceneId: start.value, inputActions: parseGameInputActionRows(actions.value), objectives: parseGameObjectiveRows(objectives
                    .value), loseConditions: parseGameLoseConditionRows(lose.value), sceneTransitions: parseGameSceneTransitionRows(transitions.value), hud:
                    Object.freeze({ text: hud.value.trim(), bindingDataId: hudData.value.trim() || null }), audio: Object.freeze({ musicAssetId: music
                        .value.trim() || null, captionsEnabled: captions.checked, captionDataId: captionData.value.trim() || null }) }), payload = Object
                .freeze({ gameDocumentId:
                targetId, name: name.value.trim(), document }), target = Object.freeze({ kind: "game-document" as const, value: targetId }),
                command = await createProjectDomainMutationCommand("game", Object.freeze({ kind: "receipt", value: idFactory() }), workspace
                .project
                .revision, "game.document.upsert", Object.freeze([target]), payload, adapter), receipt = await upsertWorkspaceGameDocumentV2(workspace,
                command, Object.freeze({ kind: "receipt", value: idFactory() }), targetId, name.value.trim(), document);
            draftId = null;
            refresh();
            gameSelect.value = targetId;
            load();
            status.value = `Saved revision ${receipt.resultingRevision}. Game ID ${targetId}`;
        }
        catch (error) {
            status.value = error instanceof Error ? error.message : "Game could not be saved.";
        }
        finally {
            busy = false;
            save.disabled = false;
        }
    };
    gameSelect.addEventListener("change", select);
    add.addEventListener("click", create);
    save.addEventListener("click", submit);
    refresh();
    return Object.freeze({ refresh, destroy: () =>
    { gameSelect.removeEventListener("change", select); add.removeEventListener("click", create); save.removeEventListener("click", submit); } });
}
