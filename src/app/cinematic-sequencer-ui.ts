import { compileCinematicSequence,
destroyCinematicSequence, sampleCinematicSequence, type CinematicSequence, type CinematicTrackKind } from "../gameplay/cinematic-sequence.ts";
export interface CinematicSequencerUi {
    readonly closed: boolean;
}
interface State {
    sequence: CinematicSequence | null;
    button: HTMLButtonElement;
    status: HTMLOutputElement;
    timeline: HTMLElement;
    outliner: HTMLElement;
    click: () => void;
    closed: boolean;
}
const states = new WeakMap<CinematicSequencerUi, State>();
/** AX-APP-358 */
export function initializeCinematicSequencerUi(root: Document): CinematicSequencerUi {
    const duration = root.getElementById("cinematic-duration"), time = root
        .getElementById("cinematic-key-time"),
        kind = root.getElementById("cinematic-track-kind"), payload = root.getElementById("cinematic-key-payload"),
        curve = root.getElementById("cinematic-key-curve"), timeline = root.getElementById("cinematic-timeline"), outliner
        = root.getElementById("cinematic-outliner"), button = root.getElementById("cinematic-apply"), status = root.getElementById("cinematic-status");
    if (!(duration instanceof HTMLInputElement) || !(time instanceof HTMLInputElement) || !(kind instanceof HTMLSelectElement)
        || !(payload instanceof HTMLInputElement) || !(curve instanceof HTMLSelectElement) || !(timeline instanceof HTMLElement)
        || !(outliner instanceof HTMLElement) || !(button instanceof HTMLButtonElement) || !(status instanceof HTMLOutputElement))
        throw new TypeError("Cinematic sequencer ports are invalid");
    let state: State;
    const owner = Object.freeze(Object.defineProperty({}, "closed", { enumerable: true,
        get: () => state.closed })) as CinematicSequencerUi, click = () => {
        let candidate: CinematicSequence | null = null;
        try {
            candidate = compileCinematicSequence(duration.valueAsNumber, Object.freeze([Object.freeze({ trackId: "a".repeat(32),
                    bindingId: "b".repeat(32), kind: kind.value as CinematicTrackKind, time: time.valueAsNumber, payload: payload.value,
                    curve: curve.value as "cut" | "linear" | "smooth" })]));
            const preview = sampleCinematicSequence(candidate, time.valueAsNumber), prior = state.sequence;
            state.sequence = candidate;
            candidate = null;
            if (prior !== null)
                destroyCinematicSequence(prior);
            const marker = document.createElement("button");
            marker.type = "button";
            marker.textContent = payload.value;
            marker.style.marginInlineStart = `${time.valueAsNumber / duration.valueAsNumber * 100}%`;
            marker.dataset["curve"] = curve.value;
            timeline.replaceChildren(marker);
            const binding = document.createElement("div");
            binding.textContent = `${kind.value} · ${"b".repeat(32)}`;
            binding.dataset["bindingId"] = "b".repeat(32);
            outliner.replaceChildren(binding);
            state.status.textContent = `Sequence valid · ${preview[0]!.kind} at ${preview[0]!.time.toFixed(2)}s`;
        }
        catch (error) {
            if (candidate !== null)
                destroyCinematicSequence(candidate);
            state.status.textContent = `Sequence rejected: ${error instanceof Error ? error.message : "unknown error"}`;
        }
    };
    state = { sequence: null, button, status, timeline, outliner, click, closed: false };
    states.set(owner, state);
    button.addEventListener("click", click);
    return owner;
}
/** AX-APP-359 */
export function destroyCinematicSequencerUi(owner: CinematicSequencerUi): void {
    const state = states.get(owner);
    if (state === undefined || !Object.isFrozen(owner))
        throw new TypeError("Cinematic sequencer UI is foreign");
    if (!state.closed) {
        state.button.removeEventListener("click", state.click);
        if (state.sequence !== null)
            destroyCinematicSequence(state.sequence);
        state.sequence = null;
        state.closed = true;
    }
}
