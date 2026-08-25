import type { EffectLaneCommand, PreparedEffectLane } from "./effect-transaction-coordinator.ts";
import { createWorldEntities, deleteWorldEntity,
previewDeleteWorldEntity, readWorldSceneSessionDocument, type NewWorldSceneEntity, type WorldSceneSession } from "../world/world-scene-session.ts";
/** AX-EVT-023 */
export function prepareWorldSpawnEffectLane(session: WorldSceneSession, commands: readonly EffectLaneCommand[]): PreparedEffectLane {
    if (session.closed || !Array.isArray(commands) || !Object.isFrozen(commands) || commands.length < 1 || commands.length > 4096)
        throw new TypeError("World spawn lane input is invalid");
    const additions: NewWorldSceneEntity[] = [], removals: Readonly<{
        rootId: string;
        entities: readonly NewWorldSceneEntity[];
    }>[] = [];
    const document = readWorldSceneSessionDocument(session);
    for (const command of commands) {
        if (!Object.isFrozen(command) || command.lane !== "spawn"
            || typeof command.payload !== "object" || command.payload === null || !Object.isFrozen(command.payload))
            throw new RangeError("World spawn command is invalid");
        if (command.typeId === "spawn.add")
            additions.push(command.payload as NewWorldSceneEntity);
        else if (command.typeId === "despawn.remove") {
            const rootId = (command.payload as {
                readonly entityId?: unknown;
            }).entityId;
            if (typeof rootId !== "string")
                throw new RangeError("World despawn identity is invalid");
            const descendants = new Set([rootId]);
            let changed = true;
            while (changed) {
                changed = false;
                for (const entity of document.entities)
                    if (entity.parentId !== null && descendants.has(entity.parentId) && !descendants.has(entity.id)) {
                        descendants.add(entity.id);
                        changed = true;
                    }
            }
            const entities = document.entities.filter(entity => descendants.has(entity.id));
            if (entities.length === 0)
                throw new RangeError("World despawn target is unavailable");
            removals.push(Object.freeze({ rootId, entities: Object.freeze(entities) }));
        }
        else
            throw new RangeError("World spawn command type is invalid");
    }
    const expectedRevision = session.revision;
    let committed = false, closed = false;
    return Object.freeze({ commit: () => {
            if (closed || committed || session.revision !== expectedRevision)
                throw new RangeError("World spawn candidate is stale");
            if (additions.length > 0)
                createWorldEntities(session, session.revision, Object.freeze(additions));
            for (const removal of removals)
                deleteWorldEntity(session, session.revision, previewDeleteWorldEntity(session, removal.rootId));
            committed = true;
        }, rollback: () => {
            if (closed)
                return;
            if (committed) {
                for (let index = additions.length - 1; index >= 0; index -= 1) {
                    const preview = previewDeleteWorldEntity(session, additions[index]!.id);
                    deleteWorldEntity(session, session.revision, preview);
                }
                for (let index = removals.length - 1; index >= 0; index -= 1)
                    createWorldEntities(session, session.revision, removals[index]!.entities);
            }
            committed = false;
            closed = true;
        } });
}
