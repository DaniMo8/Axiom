export type DomainName = "game" | "scene" | "asset" | "data";
export interface DomainOwnerCandidate {}
export interface BlobOwnerCandidate {}
export interface CompositionPreparationCandidate {}
export interface CompositionOwnerCandidate {}

type OwnerStatus = "live" | "reserved" | "consumed" | "destroyed";
interface DomainState {
    status: OwnerStatus;
    projectId: string;
    domain: DomainName;
    revision: number;
    generation: number;
    digest: string;
    bytes: Uint8Array;
}
interface BlobState {
    status: OwnerStatus;
    projectId: string;
    generation: number;
    digest: string;
    bytes: Uint8Array;
}
interface CompositionState {
    active: boolean;
    projectId: string;
    revision: number;
    generation: number;
    game: DomainState;
    scene: DomainState;
    asset: DomainState;
    data: DomainState;
    blob: BlobState;
}
interface PreparationState {
    status: "prepared" | "committed" | "released";
    game: DomainState;
    scene: DomainState;
    asset: DomainState;
    data: DomainState;
    blob: BlobState;
    composition: CompositionState;
    owner: CompositionOwnerCandidate;
}

const domainStates = new WeakMap<DomainOwnerCandidate, DomainState>();
const blobStates = new WeakMap<BlobOwnerCandidate, BlobState>();
const preparations = new WeakMap<CompositionPreparationCandidate, PreparationState>();
const compositions = new WeakMap<CompositionOwnerCandidate, CompositionState>();
const SHA = /^[0-9a-f]{64}$/u;
const DOMAIN_NAMES: readonly DomainName[] = ["game", "scene", "asset", "data"];

function plain(
    value: unknown,
    keys: readonly string[],
    label: string
): Record<string, unknown> {
    if (typeof value !== "object" || value === null || Array.isArray(value)
        || Object.getPrototypeOf(value) !== Object.prototype)
        throw new TypeError(`${label} must be a plain record`);
    const descriptors = Object.getOwnPropertyDescriptors(value);
    const names = Reflect.ownKeys(descriptors);
    if (names.some(key => typeof key === "symbol" || !keys.includes(key))
        || keys.some(key => {
            const descriptor = descriptors[key];
            return descriptor === undefined || !("value" in descriptor)
                || !descriptor.enumerable;
        }))
        throw new TypeError(`${label} fields are invalid`);
    return Object.fromEntries(keys.map(key => [key, descriptors[key]!.value]));
}

function natural(value: unknown, label: string): number {
    if (typeof value !== "number" || !Number.isSafeInteger(value) || value < 0)
        throw new RangeError(`${label} is invalid`);
    return value;
}
function copyBytes(value: unknown, label: string): Uint8Array {
    if (!(value instanceof Uint8Array)) throw new TypeError(`${label} is invalid`);
    return value.slice();
}
function digest(value: unknown, label: string): string {
    if (typeof value !== "string" || !SHA.test(value))
        throw new RangeError(`${label} is invalid`);
    return value;
}

export function issueCoLocatedDomainOwner(value: unknown): DomainOwnerCandidate {
    const input = plain(value,
        ["projectId", "domain", "revision", "generation", "digest", "bytes"],
        "domain owner input");
    const domain = input["domain"] as DomainName;
    if (typeof input["projectId"] !== "string" || !DOMAIN_NAMES.includes(domain))
        throw new RangeError("domain identity is invalid");
    const revision = natural(input["revision"], "revision");
    const generation = natural(input["generation"], "generation");
    if (generation > revision) throw new RangeError("generation exceeds revision");
    const owner = Object.freeze({}) as DomainOwnerCandidate;
    domainStates.set(owner, {
        status: "live",
        projectId: input["projectId"],
        domain,
        revision,
        generation,
        digest: digest(input["digest"], "domain digest"),
        bytes: copyBytes(input["bytes"], "domain bytes")
    });
    return owner;
}

export function issueCoLocatedBlobOwner(value: unknown): BlobOwnerCandidate {
    const input = plain(value,
        ["projectId", "generation", "digest", "bytes"], "blob owner input");
    if (typeof input["projectId"] !== "string")
        throw new RangeError("blob Project ID is invalid");
    const owner = Object.freeze({}) as BlobOwnerCandidate;
    blobStates.set(owner, {
        status: "live",
        projectId: input["projectId"],
        generation: natural(input["generation"], "blob generation"),
        digest: digest(input["digest"], "blob digest"),
        bytes: copyBytes(input["bytes"], "blob bytes")
    });
    return owner;
}

export class CompositionCleanupError extends Error {
    readonly codes: readonly string[];
    constructor(codes: readonly string[]) {
        super(`composition cleanup reported: ${codes.join(",")}`);
        this.codes = codes;
    }
}
export interface PrepareFailpoints {
    readonly afterInactiveRegistration?: boolean;
    readonly cleanupDomains?: boolean;
    readonly cleanupBlob?: boolean;
    readonly cleanupComposition?: boolean;
}
export interface CompositionRequest {
    readonly projectId: string;
    readonly revision: number;
    readonly generation: number;
    readonly game: DomainOwnerCandidate;
    readonly scene: DomainOwnerCandidate;
    readonly asset: DomainOwnerCandidate;
    readonly data: DomainOwnerCandidate;
    readonly blob: BlobOwnerCandidate;
    readonly failpoints?: PrepareFailpoints;
}

function liveDomain(
    owner: DomainOwnerCandidate,
    projectId: string,
    domain: DomainName,
    revision: number,
    generation: number
): DomainState {
    if (typeof owner !== "object" || owner === null)
        throw new TypeError("domain owner is foreign");
    const state = domainStates.get(owner);
    if (state === undefined) throw new TypeError("domain owner is foreign");
    if (state.status !== "live") throw new Error(`domain owner is ${state.status}`);
    if (state.projectId !== projectId || state.domain !== domain
        || state.revision > revision || state.generation > generation)
        throw new RangeError("domain relationship is invalid");
    return state;
}

export function prepareCoLocatedComposition(
    request: CompositionRequest
): CompositionPreparationCandidate {
    const projectId = request.projectId;
    const revision = natural(request.revision, "Project revision");
    const generation = natural(request.generation, "Project generation");
    if (generation > revision) throw new RangeError("Project generation exceeds revision");
    const game = liveDomain(request.game, projectId, "game", revision, generation);
    const scene = liveDomain(request.scene, projectId, "scene", revision, generation);
    const asset = liveDomain(request.asset, projectId, "asset", revision, generation);
    const data = liveDomain(request.data, projectId, "data", revision, generation);
    const blob = blobStates.get(request.blob);
    if (blob === undefined || blob.status !== "live")
        throw new Error("blob owner is foreign or not live");
    if (blob.projectId !== projectId || blob.generation !== generation)
        throw new RangeError("blob relationship is invalid");
    game.status = "reserved";
    scene.status = "reserved";
    asset.status = "reserved";
    data.status = "reserved";
    blob.status = "reserved";
    const owner = Object.freeze({}) as CompositionOwnerCandidate;
    const composition: CompositionState = {
        active: false, projectId, revision, generation,
        game, scene, asset, data, blob
    };
    compositions.set(owner, composition);
    const preparation = Object.freeze({}) as CompositionPreparationCandidate;
    const state: PreparationState = {
        status: "prepared", game, scene, asset, data, blob, composition, owner
    };
    preparations.set(preparation, state);
    if (request.failpoints?.afterInactiveRegistration === true) {
        const codes: string[] = [];
        game.status = "live";
        scene.status = "live";
        asset.status = "live";
        data.status = "live";
        if (request.failpoints.cleanupDomains === true) codes.push("cleanup-domains");
        blob.status = "live";
        if (request.failpoints.cleanupBlob === true) codes.push("cleanup-blob");
        composition.active = false;
        if (request.failpoints.cleanupComposition === true)
            codes.push("cleanup-composition");
        state.status = "released";
        if (codes.length > 0)
            throw new CompositionCleanupError(Object.freeze(codes));
        throw new Error("injected failure after inactive registration");
    }
    return preparation;
}

function prepared(value: CompositionPreparationCandidate): PreparationState {
    if (typeof value !== "object" || value === null)
        throw new TypeError("preparation is foreign");
    const state = preparations.get(value);
    if (state === undefined) throw new TypeError("preparation is foreign");
    if (state.status !== "prepared") throw new Error(`preparation is ${state.status}`);
    return state;
}

export function releaseCoLocatedComposition(
    value: CompositionPreparationCandidate
): void {
    const state = prepared(value);
    state.game.status = "live";
    state.scene.status = "live";
    state.asset.status = "live";
    state.data.status = "live";
    state.blob.status = "live";
    state.status = "released";
}

/** After the first status assignment this is fixed assignment plus return only. */
export function commitCoLocatedComposition(
    value: CompositionPreparationCandidate
): CompositionOwnerCandidate {
    const state = prepared(value);
    const game = state.game, scene = state.scene, asset = state.asset;
    const data = state.data, blob = state.blob, composition = state.composition;
    const owner = state.owner;
    if (game.status !== "reserved" || scene.status !== "reserved"
        || asset.status !== "reserved" || data.status !== "reserved"
        || blob.status !== "reserved" || composition.active)
        throw new Error("prepared composition state is invalid");
    game.status = "consumed";
    scene.status = "consumed";
    asset.status = "consumed";
    data.status = "consumed";
    blob.status = "consumed";
    composition.active = true;
    state.status = "committed";
    return owner;
}

function active(owner: CompositionOwnerCandidate): CompositionState {
    if (typeof owner !== "object" || owner === null)
        throw new TypeError("composition owner is foreign");
    const state = compositions.get(owner);
    if (state === undefined) throw new TypeError("composition owner is foreign");
    if (!state.active) throw new Error("composition owner is inactive");
    return state;
}

export function inspectCoLocatedComposition(owner: CompositionOwnerCandidate) {
    const state = active(owner);
    return Object.freeze({
        projectId: state.projectId,
        revision: state.revision,
        generation: state.generation,
        domainDigests: Object.freeze({
            game: state.game.digest,
            scene: state.scene.digest,
            asset: state.asset.digest,
            data: state.data.digest
        }),
        blobDigest: state.blob.digest
    });
}

export function copyCoLocatedBytes(
    owner: CompositionOwnerCandidate,
    kind: DomainName | "blob"
): Uint8Array {
    const state = active(owner);
    return (kind === "blob" ? state.blob.bytes : state[kind].bytes).slice();
}

export function destroyCoLocatedComposition(owner: CompositionOwnerCandidate): void {
    if (typeof owner !== "object" || owner === null)
        throw new TypeError("composition owner is foreign");
    const state = compositions.get(owner);
    if (state === undefined) throw new TypeError("composition owner is foreign");
    state.active = false;
}

export function inspectCoLocatedDomainOwner(owner: DomainOwnerCandidate): string {
    const state = domainStates.get(owner);
    if (state === undefined) throw new TypeError("domain owner is foreign");
    return state.status;
}

export function inspectCoLocatedBlobOwner(owner: BlobOwnerCandidate): string {
    const state = blobStates.get(owner);
    if (state === undefined) throw new TypeError("blob owner is foreign");
    return state.status;
}
