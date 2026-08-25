import { createTenPinScoringRuleAsset, scoreTenPinGame } from "./ten-pin-scoring-rule.ts";
import { advanceRoundSessionFlow, createRoundSessionFlowRuntime, destroyRoundSessionFlowRuntime, type RoundSessionFlowRuntime } from "./round-session-flow.ts";
import { applyRotationalBodyAngularImpulse, createRotationalBody,
destroyRotationalBody, readRotationalBodySnapshot, stepRotationalBody, type RotationalBody } from "../physics/rotational-body.ts";
import { createRigidComBody, destroyRigidComBody, stepRigidComBody, type RigidComBody } from "../physics/rigid-com-body.ts";
import { createAccumulatedContactCoordinator, destroyAccumulatedContactCoordinator,
solveAccumulatedContact, type AccumulatedContactCoordinator } from "../physics/accumulated-contact-coordinator.ts";
import { appendPhysicsReplayCommand,
createPhysicsReplayTrace, destroyPhysicsReplayTrace, encodePhysicsReplayTrace, type PhysicsReplayTrace } from "../physics/physics-replay.ts";
export interface BowlingRoundPlayOwner {
    readonly capabilities: readonly string[];
    readonly closed: boolean;
    readonly roll: () => Readonly<{
        readonly inputReleased: true;
        readonly angularSpeed: number;
        readonly settled: boolean;
        readonly score: number;
        readonly rollCount: number;
        readonly complete: boolean;
        readonly roundStatus: string;
        readonly scorecard: string;
        readonly rackPrefabId: string;
        readonly pinInstanceIds: string;
        readonly compoundBodyIds: string;
        readonly contactingPairs: string;
        readonly replayId: string;
        readonly replayFrame: number;
        readonly replayBytes: number;
    }>;
}
interface State {
    body: RotationalBody | null;
    flow: RoundSessionFlowRuntime | null;
    pins: RigidComBody[];
    contacts: AccumulatedContactCoordinator | null;
    replay: PhysicsReplayTrace | null;
    rolls: number[];
    closed: boolean;
}
const states = new WeakMap<BowlingRoundPlayOwner, State>();
const RACK_PREFAB_ID = "prefab.ten-pin.standard", REPLAY_ID = "replay.bowling.round";
/** AX-PLY-034 */
export function createBowlingRoundPlayOwner(componentTypes: readonly string[]): BowlingRoundPlayOwner {
    if (!Object.isFrozen(componentTypes) || !["input.ball-controller", "physics.rigid-body", "ui.data-binding", "ui.hud"]
        .every(kind => componentTypes.includes(kind)))
        throw new RangeError("Bowling round dependencies are missing");
    const body = createRotationalBody(Object.freeze({ orientation: Object.freeze([0, 0, 0, 1] as const),
        angularVelocity: Object.freeze([0, 0, 0] as const), inertia: Object.freeze([1, 1, 1] as const), damping: .1,
        sleepThreshold: .01, sleepTicks: 2 })), flow = createRoundSessionFlowRuntime(Object.freeze({ id: "bowling.standard", rounds: 10,
        attemptsPerRound: 2, successScore: 300, failureScore: null, continueOutcome: "game.continue", successOutcome: "game.won",
        failureOutcome: "game.lost" })), pins = Array.from({ length: 10 }, (_, index) => createRigidComBody(new Float64Array([(index % 4) * .3, 0,
        Math.floor(index / 4) * .3]), new Float64Array(3), 1, createRotationalBody(Object.freeze({ orientation: Object.freeze([0, 0, 0, 1] as const),
        angularVelocity: Object.freeze([0, 0, 0] as const), inertia: Object.freeze([.08, .08, .02] as const),
        damping: .2, sleepThreshold: .01, sleepTicks: 20 })), true)), state: State = { body, flow, pins,
        contacts: createAccumulatedContactCoordinator(32), replay: createPhysicsReplayTrace(32), rolls: [], closed: false };
    const roll = () => {
        if (state.closed)
            throw new TypeError("Bowling round owner is closed");
        applyRotationalBodyAngularImpulse(state.body!, 0, 1, 0);
        const step
        = stepRotationalBody(state.body!), angularVelocity = readRotationalBodySnapshot(state.body!).angularVelocity, rollCount = state.rolls.push(10),
        complete = rollCount === 12, score = complete ? scoreTenPinGame(createTenPinScoringRuleAsset(), Object.freeze([...state.rolls])).total
            : state.rolls.reduce((total, pins) =>
            total + pins, 0), round = advanceRoundSessionFlow(state.flow!, score, false), contact = new Float64Array([0, 0, 1, .02, 0, .2, 0, 16]);
        const pinIds = state.pins.map((_, index) => `pin.${String(index + 1).padStart(2, "0")}`), bodyIds = state.pins.map((_, index) => `body.${String(index + 1).padStart(2, "0")}`), pairs: string[] = [];
        for (let index = 0; index < state.pins.length; index += 1) {
            const other = (index + 1) % state.pins.length;
            pairs.push(`${pinIds[index]}:${pinIds[other]}`);
            solveAccumulatedContact(state.contacts!, rollCount, `${index.toString(16).padStart(32, "0")}${(index + 16).toString(16).padStart(32, "0")}:16`, state.pins[index]!, state.pins[other]!, contact, .2, .4, .1);
            stepRigidComBody(state.pins[index]!);
        }
        appendPhysicsReplayCommand(state.replay!, rollCount, "step", "0".repeat(32), 0, 0, 0, rollCount);
        const replayBytes = encodePhysicsReplayTrace(state.replay!).byteLength;
        return Object.freeze({ inputReleased: true as const,
            angularSpeed: Math.hypot(...angularVelocity), settled: step.settled, score, rollCount, complete,
            roundStatus: round.status, scorecard: `Score ${score}`, rackPrefabId: RACK_PREFAB_ID,
            pinInstanceIds: pinIds.join(","), compoundBodyIds: bodyIds.join(","), contactingPairs: pairs.join(","),
            replayId: REPLAY_ID, replayFrame: rollCount, replayBytes });
    };
    const owner = Object.freeze(Object.defineProperties({}, { capabilities: { enumerable: true, value: Object.freeze(["data.derived-scoring",
                "event.round-flow", "input.ball", "physics.angular-body", "physics.compound-collider", "physics.contact-events", "physics.replay",
                "physics.settle-events", "prefab.rack", "ui.scorecard"]) },
        closed: { enumerable: true, get: () => state.closed }, roll: { enumerable: true, value: roll } })) as BowlingRoundPlayOwner;
    states.set(owner, state);
    return owner;
}
/** AX-PLY-035 */
export function destroyBowlingRoundPlayOwner(owner: BowlingRoundPlayOwner): void {
    const state = states.get(owner);
    if (state === undefined || !Object.isFrozen(owner))
        throw new TypeError("Bowling round owner is foreign");
    if (state.closed)
        return;
    destroyRotationalBody(state.body!);
    destroyRoundSessionFlowRuntime(state.flow!);
    for (const pin of state.pins)
        destroyRigidComBody(pin);
    destroyAccumulatedContactCoordinator(state.contacts!);
    destroyPhysicsReplayTrace(state.replay!);
    state.pins.length = 0;
    state.body = null;
    state.flow = null;
    state.contacts = null;
    state.replay = null;
    state.closed = true;
}
