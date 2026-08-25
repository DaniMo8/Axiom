export interface PreparedReimportParticipant<Token> {
    readonly name: "catalog" | "project";
    readonly commit: () => Promise<Token>;
    readonly rollback: (token: Token) => Promise<void>;
    readonly abort: () => void;
}
export interface AssetProjectReimportTransaction {
    readonly state: "prepared" | "committing" | "committed" | "rolled-back" | "aborted";
}
export interface AssetProjectReimportReceipt<CatalogToken, ProjectToken> {
    readonly catalogToken: CatalogToken;
    readonly projectToken: ProjectToken;
    readonly rolledBack: false;
}
interface TransactionState<C, P> {
    state: AssetProjectReimportTransaction["state"];
    catalog: PreparedReimportParticipant<C>;
    project: PreparedReimportParticipant<P>;
}
const transactions = new WeakMap<AssetProjectReimportTransaction, TransactionState<unknown, unknown>>();
function participant<T>(value: PreparedReimportParticipant<T>, expected: "catalog" | "project"): void {
    if (typeof value !== "object" || value === null || !Object.isFrozen(value) || value.name !== expected
        || typeof value.commit !== "function" || typeof value.rollback !== "function" || typeof value.abort !== "function"
        || JSON.stringify(Object.keys(value)) !== '["name","commit","rollback","abort"]')
        throw new TypeError(`prepared ${expected} reimport participant is invalid`);
}
function requireTransaction(transaction: AssetProjectReimportTransaction): TransactionState<unknown, unknown> {
    const state = transactions.get(transaction);
    if (state === undefined || !Object.isFrozen(transaction))
        throw new TypeError("asset/project reimport transaction is foreign");
    return state;
}
/** AX-APP-493 */
export function prepareAssetProjectReimportTransaction<C,
P>(catalog: PreparedReimportParticipant<C>, project: PreparedReimportParticipant<P>): AssetProjectReimportTransaction {
    participant(catalog, "catalog");
    participant(project, "project");
    const state: TransactionState<C, P> = { state: "prepared", catalog, project }, facade = Object.freeze(Object.defineProperties({}, {
        state: { enumerable: true, get: () => state.state }
    })) as AssetProjectReimportTransaction;
    transactions.set(facade, state as TransactionState<unknown, unknown>);
    return facade;
}
/** AX-APP-494 */
export async function commitAssetProjectReimportTransaction<C, P>(transaction: AssetProjectReimportTransaction): Promise<AssetProjectReimportReceipt<C, P>> {
    const state = requireTransaction(transaction) as TransactionState<C, P>;
    if (state.state !== "prepared")
        throw new Error("asset/project reimport transaction is not prepared");
    state.state = "committing";
    let catalogToken: C;
    try {
        catalogToken = await state.catalog.commit();
    }
    catch (error) {
        state.project.abort();
        state.catalog.abort();
        state.state = "aborted";
        throw error;
    }
    try {
        const projectToken = await state.project.commit();
        state.state = "committed";
        return Object.freeze({ catalogToken, projectToken, rolledBack: false });
    }
    catch (error) {
        let rollbackError: unknown = null;
        try {
            await state.catalog.rollback(catalogToken);
        }
        catch (failure) {
            rollbackError = failure;
        }
        state.project.abort();
        state.state = "rolled-back";
        if (rollbackError !== null)
            throw new AggregateError([error, rollbackError], "project commit failed and catalog rollback failed");
        throw error;
    }
}
/** AX-APP-495 */
export function abortAssetProjectReimportTransaction(transaction: AssetProjectReimportTransaction): void {
    const state = requireTransaction(transaction);
    if (state.state === "aborted")
        return;
    if (state.state !== "prepared")
        throw new Error("asset/project reimport transaction cannot be aborted");
    state.project.abort();
    state.catalog.abort();
    state.state = "aborted";
}
