export type CourseStatus = "ready" | "running" | "won" | "failed";
export interface TimedScoreCourseSettings {
    readonly timeLimitSeconds: number;
    readonly finishDistance: number;
    readonly minimumFinishScore: number;
}
export interface TimedScoreCourse {
    readonly closed: boolean;
    readonly status: CourseStatus;
    readonly generation: number;
}
export interface CourseSnapshot {
    readonly status: CourseStatus;
    readonly elapsedSeconds: number;
    readonly distance: number;
    readonly score: number;
    readonly combo: number;
    readonly bestCombo: number;
    readonly generation: number;
}
interface State {
    settings: TimedScoreCourseSettings;
    status: CourseStatus;
    elapsedSeconds: number;
    distance: number;
    score: number;
    combo: number;
    bestCombo: number;
    generation: number;
    closed: boolean;
}
const states = new WeakMap<TimedScoreCourse, State>();
function requireOwner(owner: TimedScoreCourse): State {
    const state = states.get(owner);
    if (state === undefined || state.closed
        || !Object.isFrozen(owner))
        throw new TypeError("timed score course is closed or foreign");
    return state;
}
/** AX-CRS-001 */
export function createTimedScoreCourse(settings: TimedScoreCourseSettings): TimedScoreCourse {
    if (!Object.isFrozen(settings) || !Number.isFinite(settings.timeLimitSeconds) || settings.timeLimitSeconds <= 0
        || !Number.isFinite(settings.finishDistance) || settings.finishDistance <= 0 || !Number.isFinite(settings.minimumFinishScore)
        || settings.minimumFinishScore < 0)
        throw new RangeError("timed score course settings are invalid");
    const state: State = { settings: Object.freeze({ ...settings }), status: "ready", elapsedSeconds: 0, distance: 0, score: 0,
        combo: 0, bestCombo: 0, generation: 0, closed: false };
    const owner = Object.freeze(Object.defineProperties({}, {
        closed: { enumerable: true, get: () => state.closed }, status: { enumerable: true, get: () => state.status }, generation: {
            enumerable: true, get: () => state.generation
        }
    })) as TimedScoreCourse;
    states.set(owner, state);
    return owner;
}
/** AX-CRS-002 */
export function startTimedScoreCourse(owner: TimedScoreCourse): CourseSnapshot {
    const state = requireOwner(owner);
    if (state.status !== "ready")
        throw new RangeError("course is not ready");
    state.status = "running";
    state.generation += 1;
    return readTimedScoreCourse(owner);
}
/** AX-CRS-003 */
export function advanceTimedScoreCourse(owner: TimedScoreCourse, deltaSeconds: number, distance: number): CourseSnapshot {
    const state = requireOwner(owner);
    if (state.status !== "running" || !Number.isFinite(deltaSeconds) || deltaSeconds <= 0 || deltaSeconds > 10
        || !Number.isFinite(distance) || distance < 0)
        throw new RangeError("course advance is invalid");
    state.elapsedSeconds += deltaSeconds;
    state.distance = Math.min(state.settings.finishDistance, state.distance + distance);
    if (state.elapsedSeconds >= state.settings.timeLimitSeconds)
        state.status = "failed";
    else if (state.distance >= state.settings.finishDistance)
        state.status = state.score >= state.settings.minimumFinishScore ? "won" : "failed";
    state.generation += 1;
    return readTimedScoreCourse(owner);
}
/** AX-CRS-004 */
export function awardCourseTrick(owner:
TimedScoreCourse, basePoints: number, rotationDegrees: number, landed: boolean, feature: "air" | "rail" | "surface"): CourseSnapshot {
    const state = requireOwner(owner);
    if (state.status !== "running"
        || !Number.isSafeInteger(basePoints) || basePoints < 0 || basePoints > 1000000 || !Number.isFinite(rotationDegrees)
        || Math.abs(rotationDegrees) > 100000)
        throw new RangeError("course trick is invalid");
    if (!landed)
        state.combo = 0;
    else {
        state.combo += 1;
        state.bestCombo = Math.max(state.bestCombo, state.combo);
        const featureMultiplier = feature === "rail" ? 1.5
            : feature === "air" ? 1.25 : 1;
        state.score += Math.round((basePoints + Math.abs(rotationDegrees)) * featureMultiplier * state.combo);
    }
    state.generation += 1;
    return readTimedScoreCourse(owner);
}
/** AX-CRS-005 */
export function restartTimedScoreCourse(owner: TimedScoreCourse): CourseSnapshot {
    const state = requireOwner(owner);
    state.status = "ready";
    state.elapsedSeconds = 0;
    state.distance = 0;
    state.score = 0;
    state.combo = 0;
    state.bestCombo = 0;
    state.generation += 1;
    return readTimedScoreCourse(owner);
}
/** AX-CRS-006 */
export function readTimedScoreCourse(owner: TimedScoreCourse): CourseSnapshot {
    const state = requireOwner(owner);
    return Object.freeze({
        status: state.status, elapsedSeconds: state.elapsedSeconds, distance: state.distance, score: state.score, combo: state.combo,
        bestCombo: state.bestCombo, generation: state.generation
    });
}
/** AX-CRS-007 */
export function destroyTimedScoreCourse(owner: TimedScoreCourse): void {
    const state = states.get(owner);
    if (state === undefined
        || !Object.isFrozen(owner))
        throw new TypeError("timed score course is foreign");
    state.closed = true;
}
