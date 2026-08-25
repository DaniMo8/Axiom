import { commitWorldComponentField, readWorldSceneSessionDocument, replaceWorldSceneSessionDocument, type WorldSceneSession } from "./world-scene-session.ts";
import type { WorldSceneDocument } from "./world-scene-document.ts";
export interface InteractiveOpenReceipt {
    readonly entityId: string;
    readonly priorOpen: boolean;
    readonly open: boolean;
    readonly revision: number;
}
/** AX-WLD-038 */
export function materializeInteractiveOpenStates(session: WorldSceneSession): WorldSceneDocument {
    const source = readWorldSceneSessionDocument(session), entities = source.entities.map(entity => {
        const metadata = entity.components
            .find(component => component.kind === "template.metadata"), types = (metadata?.payload as Record<string, unknown> | undefined)?.["componentTypes"];
        if (!Array.isArray(types) || !types.includes("interactive.open")
            || entity.components.some(component => component.kind === "interactive.open"))
            return entity;
        return Object.freeze({ ...entity, components: Object.freeze([...entity.components,
                Object.freeze({ kind: "interactive.open", version: 1, payload: Object.freeze({ open: false }) })]) });
    });
    return replaceWorldSceneSessionDocument(session, Object.freeze({ sceneId: source.sceneId, revision: source.revision + 1,
        entities: Object.freeze(entities) }) as WorldSceneDocument);
}
/** AX-WLD-039 */
export function setInteractiveOpenState(session: WorldSceneSession, entityId: string, open: boolean): InteractiveOpenReceipt {
    if (typeof open !== "boolean")
        throw new TypeError("Interactive open state is invalid");
    const source = readWorldSceneSessionDocument(session), entity = source.entities.find(value => value.id === entityId), component = entity?.components
        .find(value => value.kind === "interactive.open"), priorOpen = (component?.payload as Record<string, unknown> | undefined)?.["open"];
    if (typeof priorOpen !== "boolean")
        throw new RangeError("Interactive open-state target is missing");
    const result = commitWorldComponentField(session, source.revision, entityId, "interactive.open", "open", open);
    return Object.freeze({ entityId, priorOpen, open, revision: result.revision });
}
