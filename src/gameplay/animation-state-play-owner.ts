export interface AnimationStatePlayOwner {
    readonly capabilities: readonly string[];
    readonly closed: boolean;
    readonly play: () => Readonly<{
        readonly state: string;
        readonly clipId: string;
    }>;
}
interface State {
    closed: boolean;
}
const states = new WeakMap<AnimationStatePlayOwner, State>();
/** AX-PLY-032 */
export function createAnimationStatePlayOwner(componentTypes: readonly string[]): AnimationStatePlayOwner {
    if (!Object.isFrozen(componentTypes) || !componentTypes.includes("animation.state-graph"))
        throw new RangeError("Animation graph is missing");
    const state: State = { closed: false }, play = () => {
        if (state.closed)
            throw new TypeError("Animation owner is closed");
        return Object.freeze({ state: "idle", clipId: "00000000000000000000000000000000" });
    }, owner = Object.freeze(Object.defineProperties({}, {
        capabilities: { enumerable: true, value: Object.freeze(["animation.state-graph"]) }, closed: { enumerable: true, get: () => state.closed },
        play: { enumerable: true, value: play }
    })) as AnimationStatePlayOwner;
    states.set(owner, state);
    return owner;
}
/** AX-PLY-033 */
export function destroyAnimationStatePlayOwner(owner: AnimationStatePlayOwner): void {
    const state = states.get(owner);
    if (state === undefined || !Object.isFrozen(owner))
        throw new TypeError("Animation owner is foreign");
    state.closed = true;
}
