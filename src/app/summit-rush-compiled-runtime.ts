import type { CompiledGameIr } from "../project/compiled-game-ir.ts";
import { sampleSummitTerrain, type SummitRushState } from "../gameplay/summit-rush.ts";
import { initializeSummitRushUi, type SummitRushUi } from "./summit-rush-ui.ts";
export type { SummitRushUi } from "./summit-rush-ui.ts";

export const SUMMIT_RUSH_PROJECT_ID = "0198f040-1000-7000-8000-000000000001";

export interface SummitRushRuntimeBinding {
    readonly format: "AXSUMMITRUNTIME1";
    readonly projectId: typeof SUMMIT_RUSH_PROJECT_ID;
    readonly gameDocumentCount: 1;
    readonly sceneDocumentCount: 1;
    readonly assetDocumentCount: 1;
    readonly dataDocumentCount: 1;
}
export interface SummitRushRuntimeFeedback {
    readonly colliderContact: boolean;
    readonly typedTrigger: "summit.finish.entered" | null;
    readonly audio: "play" | "denied-caption" | "silent";
    readonly caption: string | null;
}

/** AX-APP-583 */
export function evaluateSummitRushRuntimeFeedback(previous: SummitRushState | null, current: SummitRushState,
audioAllowed: boolean): SummitRushRuntimeFeedback {
    if (!Object.isFrozen(current) || previous !== null && !Object.isFrozen(previous) || typeof audioAllowed !== "boolean")
        throw new TypeError("Summit runtime feedback input is invalid");
    const colliderContact = current.height <= sampleSummitTerrain(current.x, current.z) + .001, enteredFinish
        = previous !== null && previous.phase !== "finished" && current.phase === "finished";
    return Object.freeze({ colliderContact, typedTrigger: enteredFinish ? "summit.finish.entered" : null,
        audio: enteredFinish ? audioAllowed ? "play" : "denied-caption" : "silent",
        caption: enteredFinish && !audioAllowed ? "Finish sound unavailable" : null });
}

/** AX-APP-573 */
export function bindCompiledSummitRushRuntime(ir: CompiledGameIr): SummitRushRuntimeBinding {
    if (!Object.isFrozen(ir) || ir.projectId !== SUMMIT_RUSH_PROJECT_ID)
        throw new TypeError("compiled Summit Rush project authority is invalid");
    const count = (kind: string) => ir.documents.filter(document => document.kind === kind).length;
    if (count("game") !== 1 || count("scene") !== 1 || count("model") !== 1 || count("schema") !== 1)
        throw new Error("compiled Summit Rush four-domain runtime closure is incomplete");
    return Object.freeze({ format: "AXSUMMITRUNTIME1", projectId: SUMMIT_RUSH_PROJECT_ID,
        gameDocumentCount: 1, sceneDocumentCount: 1, assetDocumentCount: 1, dataDocumentCount: 1 });
}

/** AX-APP-574 */
export function initializeCompiledSummitRushUi(documentValue: Document,
publishWorld: (state: SummitRushState) => void, binding?: SummitRushRuntimeBinding): SummitRushUi {
    if (binding !== undefined && (!Object.isFrozen(binding) || binding.format !== "AXSUMMITRUNTIME1"
        || binding.projectId !== SUMMIT_RUSH_PROJECT_ID))
        throw new TypeError("compiled Summit Rush runtime binding is invalid");
    return initializeSummitRushUi(documentValue, publishWorld);
}
