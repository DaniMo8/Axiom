export type CandidateAssetProjectEvidence = "not-published" | "published" | "unknown";
export interface CandidateAssetSourceEvidence { readonly sourceEvidenceDigest: string; readonly byteLength: number; }
export interface CandidateAssetProjectCommitProof {
    readonly projectResultRevision: number; readonly checkpointReceiptId: string; readonly blobDigest: string;
}
export interface CandidateAssetManagerCommitProof {
    readonly managerResultGeneration: number; readonly sourceKeyAssetId: string; readonly sourceHash: string;
    readonly artifactKey: string; readonly replaced: boolean;
}
export interface CandidateAssetActivationProof { readonly productCount: number; }
export interface CandidateAssetImportPrivateAdapter {
    readonly readSource: () => Promise<CandidateAssetSourceEvidence>;
    readonly checkDuplicate: (sourceEvidenceDigest: string) => Promise<void>;
    readonly prepareManager: () => Promise<void>;
    readonly awaitProjectCommitPermission: () => Promise<void>;
    readonly abortPrepared: () => boolean;
    readonly commitProject: (signal: AbortSignal) => Promise<CandidateAssetProjectCommitProof>;
    readonly observeProject: () => CandidateAssetProjectEvidence;
    readonly commitManager: () => CandidateAssetManagerCommitProof;
    readonly activate: () => Promise<CandidateAssetActivationProof>;
}
export interface CandidateAssetImportTaskBroker { readonly closed: boolean; }

interface BrokerState { readonly adapters: Map<string, CandidateAssetImportPrivateAdapter>; closed: boolean; }
const brokers = new WeakMap<CandidateAssetImportTaskBroker, BrokerState>();
const TASK = /^[a-z][a-z0-9]*(?:[.:-][a-z0-9]+){0,15}$/u;

function requireBroker(owner: CandidateAssetImportTaskBroker): BrokerState {
    const state = brokers.get(owner);
    if (state === undefined || state.closed || !Object.isFrozen(owner)) throw new TypeError("Asset import broker is closed or foreign");
    return state;
}

/** Engine-private experiment wiring. Public commands never receive this registration. */
export function candidateCreateAssetImportTaskBroker(
registrations: readonly Readonly<{ readonly taskId: string; readonly adapter: CandidateAssetImportPrivateAdapter }>[]
): CandidateAssetImportTaskBroker {
    if (!Array.isArray(registrations) || !Object.isFrozen(registrations) || registrations.length > 4096)
        throw new TypeError("Asset import broker registrations are invalid");
    const adapters = new Map<string, CandidateAssetImportPrivateAdapter>();
    for (const registration of registrations) {
        if (typeof registration !== "object" || registration === null || !Object.isFrozen(registration)
            || Object.getPrototypeOf(registration) !== Object.prototype || Object.keys(registration).sort().join("|") !== "adapter|taskId")
            throw new TypeError("Asset import broker registration is invalid");
        const descriptors = Object.getOwnPropertyDescriptors(registration), taskId = descriptors["taskId"]?.value,
            adapter = descriptors["adapter"]?.value as CandidateAssetImportPrivateAdapter;
        if (typeof taskId !== "string" || !TASK.test(taskId) || adapters.has(taskId)
            || typeof adapter !== "object" || adapter === null || !Object.isFrozen(adapter)
            || ["readSource", "checkDuplicate", "prepareManager", "awaitProjectCommitPermission", "abortPrepared", "commitProject", "observeProject",
                "commitManager", "activate"].some(key => typeof Object.getOwnPropertyDescriptor(adapter, key)?.value !== "function"))
            throw new TypeError("Asset import broker registration is invalid");
        adapters.set(taskId, adapter);
    }
    const state: BrokerState = { adapters, closed: false }, owner = Object.freeze(Object.defineProperties({}, {
        closed: { enumerable: true, get: () => state.closed }
    })) as CandidateAssetImportTaskBroker;
    brokers.set(owner, state); return owner;
}

export function candidateAssetImportBrokerAdapter(owner: CandidateAssetImportTaskBroker,
taskId: string): CandidateAssetImportPrivateAdapter {
    const adapter = requireBroker(owner).adapters.get(taskId);
    if (adapter === undefined) throw new TypeError("Asset import task adapter is unavailable");
    return adapter;
}
export function candidateDestroyAssetImportTaskBroker(owner: CandidateAssetImportTaskBroker): void {
    const state = brokers.get(owner);
    if (state === undefined || !Object.isFrozen(owner)) throw new TypeError("Asset import broker is foreign");
    if (state.closed) return;
    state.adapters.clear(); state.closed = true;
}
