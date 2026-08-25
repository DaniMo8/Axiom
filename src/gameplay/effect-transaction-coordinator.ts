export type EffectLane = "data" | "spawn" | "scene" | "ui" | "event";
export interface EffectLaneCommand {
    readonly lane: EffectLane;
    readonly typeId: string;
    readonly payload: unknown;
}
export interface PreparedEffectLane {
    readonly commit: () => void;
    readonly rollback: () => void;
}
export type EffectLanePreparer = (commands: readonly EffectLaneCommand[]) => PreparedEffectLane;
export interface EffectTransactionReceipt {
    readonly commandCount: number;
    readonly laneCount: number;
}
const typeId = /^[a-z][a-z0-9]*(?:\.[a-z][a-z0-9]*)*$/u, order = Object.freeze<EffectLane[]>(["data", "spawn", "scene", "ui", "event"]);
/** AX-EVT-016 */
export function executeEffectTransaction(commands:
readonly EffectLaneCommand[], preparers: Readonly<Record<EffectLane, EffectLanePreparer>>): EffectTransactionReceipt {
    if (!Array.isArray(commands) || !Object.isFrozen(commands) || commands.length < 1 || commands.length > 4096 || !Object.isFrozen(preparers))
        throw new RangeError("effect transaction input is invalid");
    const partitions = new Map<EffectLane, EffectLaneCommand[]>();
    for (const command of commands) {
        if (!Object.isFrozen(command) || !order.includes(command.lane) || !typeId.test(command.typeId))
            throw new RangeError("effect command is invalid");
        const lane = partitions.get(command.lane) ?? [];
        lane.push(command);
        partitions.set(command.lane, lane);
    }
    const prepared: PreparedEffectLane[] = [];
    try {
        for (const lane of order) {
            const laneCommands = partitions.get(lane);
            if (laneCommands === undefined)
                continue;
            const prepare = preparers[lane];
            if (typeof prepare !== "function")
                throw new TypeError(`effect lane ${lane} is unavailable`);
            const candidate = prepare(Object.freeze([...laneCommands]));
            if (!Object.isFrozen(candidate) || typeof candidate.commit !== "function" || typeof candidate.rollback !== "function")
                throw new TypeError("prepared effect lane is invalid");
            prepared.push(candidate);
        }
    }
    catch (error) {
        for (let index = prepared.length - 1; index >= 0; index -= 1)
            prepared[index]!.rollback();
        throw error;
    }
    let committed = 0;
    try {
        for (; committed < prepared.length; committed += 1)
            prepared[committed]!.commit();
    }
    catch (error) {
        for (let index = committed - 1; index >= 0; index -= 1)
            prepared[index]!.rollback();
        throw error;
    }
    return Object.freeze({ commandCount: commands.length, laneCount: prepared.length });
}
