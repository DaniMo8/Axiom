export type Domain = "game" | "scene" | "asset" | "data";
export interface SourceOwner {}
export interface Preparation {}
export interface CompositionOwner {}
type Status = "live" | "reserved" | "consumed";
interface SourceState { status: Status; projectId: string; domain: Domain | "blob"; }
interface PreparedState {
    status: "prepared" | "released" | "committed";
    game: SourceState; scene: SourceState; asset: SourceState;
    data: SourceState; blob: SourceState; composition: CompositionState;
    owner: CompositionOwner;
}
interface CompositionState { active: boolean; projectId: string; }
const sources = new WeakMap<SourceOwner, SourceState>();
const preparedStates = new WeakMap<Preparation, PreparedState>();
const composedStates = new WeakMap<CompositionOwner, CompositionState>();
const domains: readonly Domain[] = ["game", "scene", "asset", "data"];
let preparing = false;

function snapshot(value: unknown): Record<string, unknown> {
    if (typeof value !== "object" || value === null || Array.isArray(value))
        throw new TypeError("request must be a record");
    const descriptors = Object.getOwnPropertyDescriptors(value);
    const keys = ["projectId", "game", "scene", "asset", "data", "blob", "failpoints"];
    const result: Record<string, unknown> = {};
    for (const key of keys) {
        const descriptor = descriptors[key];
        if (descriptor === undefined || !("value" in descriptor))
            throw new TypeError("request accessors are forbidden");
        result[key] = descriptor.value;
    }
    const fail = result["failpoints"];
    if (fail === undefined) return result;
    if (typeof fail !== "object" || fail === null || Array.isArray(fail))
        throw new TypeError("failpoints must be a record");
    const failDescriptors = Object.getOwnPropertyDescriptors(fail);
    for (const key of ["afterSnapshot", "afterValidation", "afterRegistration"]) {
        const descriptor = failDescriptors[key];
        if (descriptor !== undefined && !("value" in descriptor))
            throw new TypeError("failpoint accessors are forbidden");
        result[key] = descriptor?.value === true;
    }
    return result;
}
export function issueSource(projectId: string, domain: Domain | "blob"): SourceOwner {
    if (typeof projectId !== "string" || (!domains.includes(domain as Domain) && domain !== "blob"))
        throw new TypeError("source identity is invalid");
    const owner = Object.freeze({}) as SourceOwner;
    sources.set(owner, { status: "live", projectId, domain });
    return owner;
}
function requireSource(raw: unknown, projectId: string, domain: Domain | "blob"): SourceState {
    if (typeof raw !== "object" || raw === null) throw new TypeError("source is foreign");
    const state = sources.get(raw as SourceOwner);
    if (state === undefined || state.status !== "live") throw new Error("source is not live");
    if (state.projectId !== projectId || state.domain !== domain)
        throw new RangeError("source relationship is invalid");
    return state;
}
interface TerminalReservation {
    game: SourceState; scene: SourceState; asset: SourceState;
    data: SourceState; blob: SourceState; preparation: Preparation;
}
function prepareBeforeReservation(value: unknown): TerminalReservation {
    const request = snapshot(value);
    if (request["afterSnapshot"] === true) throw new Error("failpoint:afterSnapshot");
    const projectId = request["projectId"];
    if (typeof projectId !== "string") throw new TypeError("Project ID is invalid");
    const game = requireSource(request["game"], projectId, "game");
    const scene = requireSource(request["scene"], projectId, "scene");
    const asset = requireSource(request["asset"], projectId, "asset");
    const data = requireSource(request["data"], projectId, "data");
    const blob = requireSource(request["blob"], projectId, "blob");
    if (request["afterValidation"] === true) throw new Error("failpoint:afterValidation");
    const owner = Object.freeze({}) as CompositionOwner;
    const composition = { active: false, projectId };
    const preparation = Object.freeze({}) as Preparation;
    const state: PreparedState = {
        status: "prepared", game, scene, asset, data, blob, composition, owner
    };
    composedStates.set(owner, composition);
    preparedStates.set(preparation, state);
    if (request["afterRegistration"] === true) throw new Error("failpoint:afterRegistration");
    return { game, scene, asset, data, blob, preparation };
}
export function prepareComposition(value: unknown): Preparation {
    if (preparing) throw new Error("composition preparation is reentrant");
    preparing = true;
    let terminal: TerminalReservation;
    try {
        terminal = prepareBeforeReservation(value);
    } catch (error) {
        preparing = false;
        throw error;
    }
    preparing = false;
    const { game, scene, asset, data, blob, preparation } = terminal;
    game.status = "reserved";
    scene.status = "reserved";
    asset.status = "reserved";
    data.status = "reserved";
    blob.status = "reserved";
    return preparation;
}
function requirePrepared(value: Preparation): PreparedState {
    const state = preparedStates.get(value);
    if (state === undefined || state.status !== "prepared") throw new Error("preparation is unavailable");
    return state;
}
export function releaseComposition(value: Preparation): void {
    const state = requirePrepared(value);
    state.game.status = "live"; state.scene.status = "live";
    state.asset.status = "live"; state.data.status = "live";
    state.blob.status = "live"; state.status = "released";
}
export function commitComposition(value: Preparation): CompositionOwner {
    const state = requirePrepared(value), owner = state.owner;
    state.game.status = "consumed"; state.scene.status = "consumed";
    state.asset.status = "consumed"; state.data.status = "consumed";
    state.blob.status = "consumed"; state.composition.active = true;
    state.status = "committed"; return owner;
}
export function sourceStatus(owner: SourceOwner): Status { return sources.get(owner)!.status; }
export function destroyComposition(owner: CompositionOwner): void {
    const state = composedStates.get(owner);
    if (state === undefined) throw new TypeError("composition is foreign");
    state.active = false;
}
