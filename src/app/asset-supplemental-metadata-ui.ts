import { createAssetSupplementalMetadata, type AssetColliderRecipe, type AssetSupplementalMetadata,
type BlockoutPrimitiveRecipe } from "../assets/asset-supplemental-metadata.ts";
import { setAssetLibrarySupplementalMetadata, type AssetLibraryUi } from "./asset-library-ui.ts";
export interface AssetSupplementalMetadataUi { readonly closed: boolean; }
interface State { readonly save: HTMLButtonElement; readonly click: () => void; closed: boolean; }
const states = new WeakMap<AssetSupplementalMetadataUi, State>();
function need<T extends Element>(root: Document, selector: string): T {
    const value = root.querySelector<T>(selector); if (value === null) throw new Error(`Missing Asset details control ${selector}`); return value;
}
function numbers(value: string, count: number): readonly number[] {
    const result = value.trim().split(/\s+/u).map(Number);
    if (result.length !== count || result.some(item => !Number.isFinite(item) || item <= 0))
        throw new RangeError(`Enter ${count} positive numbers.`);
    return Object.freeze(result);
}
/** AX-APP-593 */
export function initializeAssetSupplementalMetadataUi(root: Document, library: AssetLibraryUi): AssetSupplementalMetadataUi {
    const origin = need<HTMLSelectElement>(root, "#asset-supplemental-origin"), creator = need<HTMLInputElement>(root,
        "#asset-supplemental-creator"), sourceUri = need<HTMLInputElement>(root, "#asset-supplemental-source-uri"),
        license = need<HTMLInputElement>(root, "#asset-supplemental-license"), attribution = need<HTMLInputElement>(root,
            "#asset-supplemental-attribution"), primitiveKind = need<HTMLSelectElement>(root, "#asset-supplemental-primitive"),
        size = need<HTMLInputElement>(root, "#asset-supplemental-size"), colliderMode = need<HTMLSelectElement>(root,
            "#asset-supplemental-collider-mode"), colliderKind = need<HTMLSelectElement>(root,
            "#asset-supplemental-collider-kind"), colliderParameters = need<HTMLInputElement>(root,
            "#asset-supplemental-collider-parameters"), save = need<HTMLButtonElement>(root, "#asset-supplemental-save"),
        status = need<HTMLOutputElement>(root, "#asset-supplemental-status");
    let state: State;
    const click = () => {
        try {
            if (library.selectedAssetId === "") throw new Error("Select an Asset first.");
            const primitive = primitiveKind.value === "none" ? null : Object.freeze({ kind: primitiveKind.value,
                size: numbers(size.value, 3) as readonly [number, number, number] }) as BlockoutPrimitiveRecipe;
            let collider: AssetColliderRecipe | null = null;
            if (colliderMode.value === "automatic" && primitive === null)
                throw new Error("Automatic collider needs a primitive recipe; use manual values for imported models.");
            if (colliderMode.value === "manual") {
                const kind = colliderKind.value as AssetColliderRecipe["kind"], count = kind === "box" ? 3 : 2;
                collider = Object.freeze({ mode: "manual", kind, parameters: numbers(colliderParameters.value, count) });
            }
            const record = createAssetSupplementalMetadata(Object.freeze({ assetId: library.selectedAssetId,
                origin: origin.value, creator: creator.value, sourceUri: sourceUri.value.trim() || null, license: license.value,
                attribution: attribution.value.trim() || null, primitive, collider }) as AssetSupplementalMetadata);
            setAssetLibrarySupplementalMetadata(library, record);
            status.textContent = `Saved Asset details for ${record.assetId}.`;
        }
        catch (error) { status.textContent = error instanceof Error ? error.message : "Asset details are invalid."; }
    };
    state = { save, click, closed: false }; save.addEventListener("click", click);
    const owner = Object.freeze(Object.defineProperty({}, "closed", { enumerable: true, get: () => state.closed })) as AssetSupplementalMetadataUi;
    states.set(owner, state); return owner;
}
/** AX-APP-594 */
export function destroyAssetSupplementalMetadataUi(owner: AssetSupplementalMetadataUi): void {
    const state = states.get(owner); if (state === undefined || !Object.isFrozen(owner)) throw new TypeError("Asset details UI is foreign");
    if (state.closed) return; state.save.removeEventListener("click", state.click); state.closed = true;
}
