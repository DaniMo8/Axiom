import { compileAdvancedAssetRecipes, type AdvancedAssetRecipe } from "../assets/advanced-asset-recipes.ts";
import { applyPrefabPropagation, bakeRetargetSamples, compileMaterialVariants, compileVfxRenderPlan, generateDestructionProduct,
generateImpostorAtlas, previewPrefabPropagation, processAudioSamples } from "../assets/advanced-asset-products.ts";
export interface AdvancedAssetRecipesUi { readonly closed: boolean; }
interface State { source: HTMLTextAreaElement; apply: HTMLButtonElement; status: HTMLOutputElement; recipes: readonly AdvancedAssetRecipe[];
    publisher: ((recipes: readonly AdvancedAssetRecipe[]) => Promise<void>) | null; click: () => void; closed: boolean; }
const states = new WeakMap<AdvancedAssetRecipesUi, State>();
const productCapabilities = Object.freeze([generateImpostorAtlas, compileMaterialVariants, bakeRetargetSamples, compileVfxRenderPlan,
    generateDestructionProduct, processAudioSamples, previewPrefabPropagation, applyPrefabPropagation]);
function freeze<T>(value: T): T {
    if (Array.isArray(value)) { value.forEach(freeze); return Object.freeze(value); }
    if (value !== null && typeof value === "object") { Object.values(value).forEach(freeze); return Object.freeze(value); }
    return value;
}
function state(owner: AdvancedAssetRecipesUi): State {
    const value = states.get(owner); if (value === undefined || value.closed || !Object.isFrozen(owner))
        throw new TypeError("Advanced Asset recipe editor is unavailable"); return value;
}
/** AX-APP-597 */
export function initializeAdvancedAssetRecipesUi(root: Document): AdvancedAssetRecipesUi {
    const source = root.querySelector<HTMLTextAreaElement>("#advanced-asset-recipes-source"), apply = root
        .querySelector<HTMLButtonElement>("#advanced-asset-recipes-apply"), status = root
        .querySelector<HTMLOutputElement>("#advanced-asset-recipes-status");
    if (source === null || apply === null || status === null) throw new Error("Advanced Asset recipe controls are missing");
    let value: State;
    const click = () => {
        try {
            const recipes = compileAdvancedAssetRecipes(freeze(JSON.parse(source.value) as AdvancedAssetRecipe[]));
            value.recipes = recipes;
            status.textContent = `${recipes.length} advanced Asset recipe(s) valid · `
                + `${productCapabilities.length} derived operations ready.`;
            if (value.publisher !== null) void value.publisher(recipes).then(() => { status.textContent += " Saved to Project."; })
                .catch(error => { status.textContent = error instanceof Error ? error.message : "Recipe save failed"; });
        }
        catch (error) { status.textContent = error instanceof Error ? error.message : "Advanced Asset recipes are invalid"; }
    };
    value = { source, apply, status, recipes: Object.freeze([]), publisher: null, click, closed: false };
    const owner = Object.freeze(Object.defineProperty({}, "closed", { enumerable: true, get: () => value.closed })) as AdvancedAssetRecipesUi;
    states.set(owner, value); apply.addEventListener("click", click); return owner;
}
/** AX-APP-598 */
export function replaceAdvancedAssetRecipesUi(owner: AdvancedAssetRecipesUi, recipes: readonly AdvancedAssetRecipe[]): void {
    const value = state(owner), compiled = recipes.length === 0 ? Object.freeze([]) : compileAdvancedAssetRecipes(recipes);
    value.recipes = compiled; value.source.value = JSON.stringify(compiled, null, 2);
    value.status.textContent = compiled.length === 0 ? "No advanced recipes." : `${compiled.length} advanced Asset recipe(s) restored.`;
}
/** AX-APP-599 */
export function configureAdvancedAssetRecipesPublisher(owner: AdvancedAssetRecipesUi,
publisher: ((recipes: readonly AdvancedAssetRecipe[]) => Promise<void>) | null): void {
    const value = state(owner); if (publisher !== null && typeof publisher !== "function") throw new TypeError("Recipe publisher is invalid");
    value.publisher = publisher;
}
/** AX-APP-601 */
export function copyAdvancedAssetRecipesUi(owner: AdvancedAssetRecipesUi): readonly AdvancedAssetRecipe[] {
    return Object.freeze([...state(owner).recipes]);
}
/** AX-APP-600 */
export function destroyAdvancedAssetRecipesUi(owner: AdvancedAssetRecipesUi): void {
    const value = states.get(owner); if (value === undefined || !Object.isFrozen(owner)) throw new TypeError("Recipe editor is foreign");
    if (value.closed) return; value.apply.removeEventListener("click", value.click); value.publisher = null;
    value.recipes = Object.freeze([]); value.closed = true;
}
