import { openVerifiedAssetPackage } from "../assets/asset-export-package.ts";
import { composeAssetPackageImportPlan,
verifyAssetPackageImportPlanCurrent, type AssetPackageIdentityRemap, type AssetPackageImportPlan } from "../assets/asset-package-import-plan.ts";
import { verifyAssetPackageRightsEvidence } from "../assets/asset-package-rights-evidence.ts";
import type { AssetCatalogSnapshot } from "../assets/asset-catalog.ts";
import type { AssetSha256Adapter } from "../assets/asset-source-store.ts";
export type AssetPackageImportCommit = (packageBytes: Uint8Array, rightsEvidenceBytes: Uint8Array, plan: AssetPackageImportPlan) => Promise<void>;
export interface AssetPackageImportReview {
    readonly format: "AXASSETPACKAGEIMPORTREVIEW1";
    readonly plan: AssetPackageImportPlan | null;
    readonly rights: "verified" | "missing" | "rejected";
    readonly rightsMessage: string;
    readonly collisionAssetIds: readonly string[];
    readonly applyEnabled: boolean;
    readonly disabledReasons: readonly string[];
}
export interface AssetPackageImportUi {
    readonly closed: boolean;
    readonly review: AssetPackageImportReview | null;
}
interface State {
    readonly destination: () => AssetCatalogSnapshot;
    readonly digest: AssetSha256Adapter;
    readonly commit: AssetPackageImportCommit | null;
    readonly packageInput: HTMLInputElement;
    readonly rightsInput: HTMLInputElement;
    readonly reviewButton: HTMLButtonElement;
    readonly applyButton: HTMLButtonElement;
    readonly cancelButton: HTMLButtonElement;
    readonly remaps: HTMLDivElement;
    readonly region: HTMLElement;
    readonly summary: HTMLOutputElement;
    readonly details: HTMLUListElement;
    readonly status: HTMLOutputElement;
    readonly listeners: readonly (readonly [
        EventTarget,
        string,
        EventListener
    ])[];
    packageBytes: Uint8Array | null;
    rightsBytes: Uint8Array | null;
    review: AssetPackageImportReview | null;
    operation: number;
    closed: boolean;
}
const states = new WeakMap<AssetPackageImportUi, State>();
const ID = /^[0-9a-f]{32}$/u;
function requireUi(ui: AssetPackageImportUi): State {
    const state = states.get(ui);
    if (!Object.isFrozen(ui) || state === undefined || state.closed)
        throw new TypeError("Asset package import UI is closed or foreign");
    return state;
}
function ownedRemaps(input: readonly AssetPackageIdentityRemap[]): readonly AssetPackageIdentityRemap[] {
    return Object.freeze(input.map(value => Object.freeze({ packageAssetId: value.packageAssetId,
        destinationAssetId: value.destinationAssetId })));
}
function render(state: State): void {
    const review = state.review;
    state.region.hidden = review === null;
    state.details.replaceChildren();
    if (review === null) {
        state.summary.textContent = "Choose a package and review it before importing.";
        state.applyButton.disabled = true;
        return;
    }
    state.summary.textContent = review.plan === null
        ? `${review.rightsMessage} · ${review.collisionAssetIds.length} identity collision(s) need an explicit remap.`
        : `${review.plan.records.length} assets reviewed · ${review.plan.records.filter(value => value.action === "import").length} to import · `
            + `${review.plan.records.filter(value => value.action === "reuse-identical").length} identical assets reused · ${review.rightsMessage}`;
    if (review.plan !== null)
        for (const record of review.plan.records) {
            const item = state.details.ownerDocument.createElement("li");
            const identity = record.packageAssetId === record.destinationAssetId ? "Asset ID preserved"
                : `Remapped to ${record.destinationAssetId}`;
            const dependencies = record.dependencyIds.length === 0 ? "No dependencies"
                : `Dependencies included: ${record.dependencyIds.join(", ")}`;
            item.textContent = `${record.displayName} · Package Asset ID ${record.packageAssetId} · ${identity} · `
                + `${record.action === "import" ? "New import" : "Identical destination asset reused"} · ${dependencies} · Rights ${review.rights}`;
            state.details.append(item);
        }
    for (const assetId of review.collisionAssetIds) {
        const item = state.details.ownerDocument.createElement("li");
        item.textContent = `Blocked collision · Package Asset ID ${assetId} · enter an unused destination Asset ID and review again.`;
        state.details.append(item);
    }
    for (const reason of review.disabledReasons) {
        const item = state.details.ownerDocument.createElement("li");
        item.textContent = `Cannot import · ${reason}`;
        state.details.append(item);
    }
    state.applyButton.disabled = !review.applyEnabled;
    state.applyButton.textContent = review.plan === null ? "Resolve issues before importing"
        : `Import ${review.plan.records.filter(value => value.action === "import").length} reviewed assets`;
}
/** AX-APP-504 */
export async function reviewAssetPackageImport(ui: AssetPackageImportUi,
packageBytes: Uint8Array, rightsEvidenceBytes: Uint8Array | null, remaps: readonly AssetPackageIdentityRemap[]): Promise<AssetPackageImportReview> {
    const state = requireUi(ui), operation = ++state.operation;
    if (!(packageBytes instanceof Uint8Array) || packageBytes.byteLength === 0 || rightsEvidenceBytes !== null
        && !(rightsEvidenceBytes instanceof Uint8Array) || !Array.isArray(remaps))
        throw new RangeError("Asset package review input is invalid");
    state.status.textContent = "Verifying the Asset package, rights evidence, identities, and dependencies…";
    const ownedPackage = packageBytes.slice(), ownedRights = rightsEvidenceBytes?.slice() ?? null;
    const opened = await openVerifiedAssetPackage(ownedPackage, state.digest);
    let rights: AssetPackageImportReview["rights"] = "missing", rightsMessage = "Rights evidence missing";
    if (ownedRights !== null)
        try {
            const receipt = await verifyAssetPackageRightsEvidence(ownedPackage, ownedRights, state.digest);
            rights = "verified";
            rightsMessage = `Rights verified at provenance revision ${receipt.provenanceRevision}`;
        }
        catch (error) {
            rights = "rejected";
            rightsMessage = `Rights evidence rejected: ${error instanceof Error ? error.message : "unknown error"}`;
        }
    const destination = state.destination();
    let plan: AssetPackageImportPlan | null = null, collisionAssetIds: readonly string[] = Object.freeze([]);
    try {
        plan = await composeAssetPackageImportPlan(ownedPackage, destination, Object.freeze({ remaps: ownedRemaps(remaps) }), state.digest);
    }
    catch (error) {
        if (!(error instanceof RangeError) || !error.message.includes("collision"))
            throw error;
        const remapped = new Set(remaps.map(value => value.packageAssetId));
        const destinationIds = new Set(destination.records.map(value => value.assetId));
        collisionAssetIds = Object.freeze(opened.records.map(value => value.assetId)
            .filter(assetId => destinationIds.has(assetId) && !remapped.has(assetId)).sort());
        if (collisionAssetIds.length === 0)
            throw error;
    }
    const disabledReasons: string[] = [];
    if (rights !== "verified")
        disabledReasons.push(rightsMessage);
    if (plan === null)
        disabledReasons.push("Every true Asset ID collision needs an explicit unused remap.");
    if (state.commit === null)
        disabledReasons.push("Transactional package import is not available in this build.");
    const review = Object.freeze({ format: "AXASSETPACKAGEIMPORTREVIEW1" as const, plan, rights, rightsMessage,
        collisionAssetIds, applyEnabled: plan !== null && rights === "verified" && state.commit !== null,
        disabledReasons: Object.freeze(disabledReasons) });
    if (state.closed || operation !== state.operation)
        throw new RangeError("Asset package review was superseded");
    state.packageBytes = ownedPackage;
    state.rightsBytes = ownedRights;
    state.review = review;
    render(state);
    state.status.textContent = review.applyEnabled ? "Review complete. No assets have changed. Apply when ready."
        : `Review complete. Import is unavailable: ${review.disabledReasons.join(" ")}`;
    state.region.focus();
    return review;
}
/** AX-APP-505 */
export async function applyReviewedAssetPackageImport(ui: AssetPackageImportUi): Promise<void> {
    const state = requireUi(ui), review = state.review;
    if (review?.plan === null || review === null || !review.applyEnabled || state.packageBytes === null
        || state.rightsBytes === null || state.commit === null)
        throw new RangeError(`Asset package import cannot apply${review?.disabledReasons.length ? `: ${review.disabledReasons.join(" ")}` : " before review"}`);
    verifyAssetPackageImportPlanCurrent(review.plan, state.destination());
    const operation = ++state.operation;
    state.applyButton.disabled = true;
    state.status.textContent = "Importing the reviewed Asset package…";
    await state.commit(state.packageBytes.slice(), state.rightsBytes.slice(), review.plan);
    if (state.closed || operation !== state.operation)
        return;
    state.status.textContent = `Imported ${review.plan.records.filter(value => value.action === "import").length} assets. `
        + `${review.plan.records.filter(value => value.action === "reuse-identical").length} identical assets reused.`;
    state.review = null;
    state.packageBytes = null;
    state.rightsBytes = null;
    render(state);
}
/** AX-APP-506 */
export function initializeAssetPackageImportUi(documentValue:
Document, destination: () => AssetCatalogSnapshot, digest: AssetSha256Adapter, commit: AssetPackageImportCommit | null = null): AssetPackageImportUi {
    const required = <T extends Element>(selector: string): T => {
        const value = documentValue.querySelector<T>(selector);
        if (value === null)
            throw new TypeError(`Asset package import UI is missing ${selector}`);
        return value;
    };
    if (typeof destination !== "function" || typeof digest !== "function" || commit !== null && typeof commit !== "function")
        throw new TypeError("Asset package import UI callbacks are invalid");
    const packageInput
    = required<HTMLInputElement>("#asset-package-import-file"), rightsInput = required<HTMLInputElement>("#asset-package-rights-file"), reviewButton
    = required<HTMLButtonElement>("#asset-package-import-review"), applyButton = required<HTMLButtonElement>("#asset-package-import-apply"),
    cancelButton = required<HTMLButtonElement>("#asset-package-import-cancel"), remaps = required<HTMLDivElement>("#asset-package-import-remaps"),
    region = required<HTMLElement>("#asset-package-import-review-region"), summary = required<HTMLOutputElement>("#asset-package-import-summary"),
    details = required<HTMLUListElement>("#asset-package-import-details"), status = required<HTMLOutputElement>("#asset-package-import-status");
    const read = async (file: File | undefined): Promise<Uint8Array | null> => file === undefined ? null : new Uint8Array(await file.arrayBuffer());
    let facade: AssetPackageImportUi;
    const parseRemaps = ():
    readonly AssetPackageIdentityRemap[] => Object.freeze(Array.from(remaps.querySelectorAll<HTMLInputElement>("[data-package-asset-id]"), input => {
        const packageAssetId = input.dataset["packageAssetId"] ?? "", destinationAssetId = input.value.trim().toLowerCase();
        if (!ID.test(packageAssetId) || !ID.test(destinationAssetId))
            throw new RangeError(`Remap for ${packageAssetId || "unknown Asset ID"} must be 32 lowercase hexadecimal characters.`);
        return Object.freeze({ packageAssetId, destinationAssetId });
    }));
    const onReview = (() => {
        void (async () => {
            const packageBytes = await read(packageInput.files?.[0]), rightsBytes = await read(rightsInput.files?.[0]);
            if (packageBytes === null)
                throw new RangeError("Choose an .axiom-assets package before review.");
            const review = await reviewAssetPackageImport(facade, packageBytes, rightsBytes, parseRemaps());
            remaps.replaceChildren();
            for (const assetId of review.collisionAssetIds) {
                const label = documentValue.createElement("label");
                label.textContent = `Package Asset ID ${assetId} — new destination Asset ID`;
                const input = documentValue.createElement("input");
                input.type = "text";
                input.maxLength = 32;
                input.pattern = "[0-9a-f]{32}";
                input.dataset["packageAssetId"] = assetId;
                input.setAttribute("aria-label", `New destination Asset ID for ${assetId}`);
                label.append(input);
                remaps.append(label);
            }
        })().catch(error => { status.textContent = `Package review failed: ${error instanceof Error ? error.message : "unknown error"}`; });
    }) as EventListener;
    const onApply = (() => {
        void applyReviewedAssetPackageImport(facade).catch(error => {
            status.textContent = `Import failed without changing assets: ${error instanceof Error ? error.message : "unknown error"}`;
        });
    }) as EventListener;
    const onCancel = (() => {
        const state = requireUi(facade);
        ++state.operation;
        state.packageBytes = null;
        state.rightsBytes = null;
        state.review = null;
        packageInput.value = "";
        rightsInput.value = "";
        remaps.replaceChildren();
        render(state);
        status.textContent = "Asset package import cancelled. No assets changed.";
    }) as EventListener;
    const listeners = Object.freeze([[reviewButton, "click", onReview], [applyButton, "click", onApply],
        [cancelButton, "click", onCancel]] as const);
    for (const [target, type, listener] of listeners)
        target.addEventListener(type, listener);
    const state: State = { destination, digest, commit, packageInput, rightsInput, reviewButton, applyButton, cancelButton,
        remaps, region, summary, details, status, listeners, packageBytes: null, rightsBytes: null,
        review: null, operation: 0, closed: false };
    facade = Object.freeze(Object.defineProperties({}, { closed: { enumerable: true, get: () => state.closed },
        review: { enumerable: true, get: () => state.review } })) as AssetPackageImportUi;
    states.set(facade, state);
    render(state);
    return facade;
}
/** AX-APP-507 */
export function destroyAssetPackageImportUi(ui: AssetPackageImportUi): void {
    const state = requireUi(ui);
    ++state.operation;
    for (const [target, type, listener] of state.listeners)
        target.removeEventListener(type, listener);
    state.packageBytes = null;
    state.rightsBytes = null;
    state.review = null;
    state.closed = true;
    states.delete(ui);
}
