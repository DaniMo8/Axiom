import { canonicalizeProjectValue, decodeCanonicalProjectValue } from "../project/project-canonical.ts";
export interface ItemDefinition {
    readonly id: string;
    readonly key: string;
    readonly nameMessageKey: string;
    readonly descriptionMessageKey: string | null;
    readonly category: string;
    readonly tags: readonly string[];
    readonly stackLimit: number;
    readonly assetId: string | null;
    readonly data: Readonly<Record<string, boolean | number | string>>;
}
export interface ItemCatalog {
    readonly itemCount: number;
    readonly closed: boolean;
}
interface State {
    definitions: readonly ItemDefinition[];
    byId: Map<string, ItemDefinition>;
    byKey: Map<string, ItemDefinition>;
    closed: boolean;
}
const states = new WeakMap<ItemCatalog, State>(), idPattern = /^[0-9a-f]{32}$/u, keyPattern = /^[a-z][a-z0-9]*(?:[.-][a-z0-9]+)*$/u;
function requireCatalog(owner: ItemCatalog): State {
    const state = states.get(owner);
    if (state === undefined || state.closed || !Object.isFrozen(owner))
        throw new TypeError("item catalog is closed or foreign");
    return state;
}
function own(definition: ItemDefinition): ItemDefinition {
    return Object.freeze({ ...definition,
        tags: Object.freeze([...definition.tags].sort()), data: Object.freeze({ ...definition.data }) });
}
/** AX-ITM-001 */
export function compileItemCatalog(definitions: readonly ItemDefinition[]): ItemCatalog {
    if (!Object.isFrozen(definitions) || definitions.length > 65536)
        throw new RangeError("item definitions are invalid");
    const byId = new Map<string, ItemDefinition>(), byKey = new Map<string, ItemDefinition>(), owned: ItemDefinition[] = [];
    for (const value of definitions) {
        if (!Object.isFrozen(value) || !idPattern.test(value.id) || !keyPattern.test(value.key)
            || !keyPattern.test(value.nameMessageKey) || value.descriptionMessageKey !== null && !keyPattern.test(value.descriptionMessageKey)
            || !keyPattern.test(value.category) || !Object.isFrozen(value.tags) || value.tags.length > 128
            || new Set(value.tags).size !== value.tags.length || value.tags.some(tag => !keyPattern.test(tag))
            || !Number.isSafeInteger(value.stackLimit) || value.stackLimit < 1 || value.stackLimit > 2147483647
            || value.assetId !== null && !idPattern.test(value.assetId) || !Object.isFrozen(value.data)
            || Object.keys(value.data).length > 256 || Object.entries(value.data).some(([key, child]) => !keyPattern.test(key)
            || typeof child === "number" && !Number.isFinite(child)))
            throw new TypeError("item definition is invalid");
        if (byId.has(value.id) || byKey.has(value.key))
            throw new Error("item identity is duplicated");
        const copy = own(value);
        byId.set(copy.id, copy);
        byKey.set(copy.key, copy);
        owned.push(copy);
    }
    owned.sort((a, b) => a.key.localeCompare(b.key));
    const state: State = {
        definitions: Object.freeze(owned), byId, byKey, closed: false
    };
    const facade = Object.freeze(Object.defineProperties({}, { itemCount: { enumerable: true, value: owned.length },
        closed: { enumerable: true, get: () => state.closed } })) as ItemCatalog;
    states.set(facade, state);
    return facade;
}
/** AX-ITM-002 */
export function queryItemDefinition(owner: ItemCatalog, identity: string): ItemDefinition | null {
    const state = requireCatalog(owner), value = state.byId.get(identity) ?? state.byKey.get(identity);
    return value === undefined ? null : own(value);
}
/** AX-ITM-003 */
export function copyItemDefinitions(owner: ItemCatalog): readonly ItemDefinition[] {
    return Object.freeze(requireCatalog(owner).definitions.map(own));
}
/** AX-ITM-004 */
export function encodeItemCatalog(owner: ItemCatalog): Uint8Array {
    return new TextEncoder().encode(canonicalizeProjectValue(copyItemDefinitions(owner),
    { maximumDepth: 8, maximumNodes: 1000000, maximumStringCodeUnits: 1048576, maximumOutputBytes: 33554432 }));
}
/** AX-ITM-005 */
export function decodeItemCatalog(bytes: Uint8Array): ItemCatalog {
    if (!(bytes instanceof Uint8Array)
        || bytes.byteLength < 2 || bytes.byteLength > 33554432)
        throw new RangeError("item catalog bytes are invalid");
    const value = decodeCanonicalProjectValue(bytes.slice(), { maximumDepth: 8, maximumNodes: 1000000,
        maximumStringCodeUnits: 1048576, maximumOutputBytes: 33554432 });
    if (!Array.isArray(value))
        throw new TypeError("item catalog payload is invalid");
    const definitions = value.map(item => {
        if (typeof item !== "object" || item === null || Array.isArray(item))
            throw new TypeError("item catalog payload is invalid");
        const definition = item as unknown as ItemDefinition;
        if (!Array.isArray(definition.tags) || typeof definition.data !== "object" || definition.data === null)
            throw new TypeError("item catalog payload is invalid");
        return Object.freeze({ ...definition, tags: Object.freeze([...definition.tags]), data: Object.freeze({ ...definition.data }) });
    });
    return compileItemCatalog(Object.freeze(definitions));
}
/** AX-ITM-006 */
export function destroyItemCatalog(owner: ItemCatalog): void {
    const state = states.get(owner);
    if (state === undefined || !Object.isFrozen(owner))
        throw new TypeError("item catalog is foreign");
    if (state.closed)
        return;
    state.byId.clear();
    state.byKey.clear();
    state.closed = true;
}
