import { canonicalizeProjectValue, decodeCanonicalProjectValue } from "../project/project-canonical.ts";
import type { DataPresentation } from "./data-presentation.ts";
import type { ReferenceDomain, ReferenceTargetCatalog, TypedReferenceEdge } from "./reference-finder.ts";
export interface LocalizedMessageDefinition {
    readonly key: string;
    readonly placeholders: readonly string[];
    readonly translations: Readonly<Record<string, string>>;
}
export interface LocalizationCatalogDefinition {
    readonly defaultLocale: string;
    readonly locales: readonly string[];
    readonly messages: readonly LocalizedMessageDefinition[];
}
export interface LocalizationCatalog {
    readonly localeCount: number;
    readonly messageCount: number;
    readonly closed: boolean;
}
export interface LocalizationMessageUse {
    readonly sourceDomain: Exclude<ReferenceDomain, "localization">;
    readonly sourceId: string;
    readonly field: string;
    readonly messageKey: string;
}
interface State {
    definition: LocalizationCatalogDefinition;
    messages: Map<string, LocalizedMessageDefinition>;
    closed: boolean;
}
const states = new WeakMap<LocalizationCatalog, State>(), keyPattern = /^[a-z][a-z0-9]*(?:[.-][a-z0-9]+)*$/u,
localePattern = /^[a-z]{2,3}(?:-[A-Z][a-z]{3})?(?:-[A-Z]{2}|-[0-9]{3})?$/u, placeholderPattern = /^[a-z][a-zA-Z0-9]*$/u;
const limits = Object.freeze({ maximumDepth: 16, maximumNodes: 1000000, maximumStringCodeUnits: 1048576, maximumOutputBytes: 33554432 });
function freeze<T>(value: T): T {
    if (Array.isArray(value))
        return Object.freeze(value.map(freeze)) as T;
    if (typeof value === "object" && value !== null) {
        const output: Record<string, unknown> = {};
        for (const [key, child] of Object.entries(value))
            output[key] = freeze(child);
        return Object.freeze(output) as T;
    }
    return value;
}
function requireCatalog(owner: LocalizationCatalog): State {
    const state = states.get(owner);
    if (state === undefined || state.closed || !Object.isFrozen(owner))
        throw new TypeError("localization catalog is closed or foreign");
    return state;
}
function templatePlaceholders(template: string): readonly string[] {
    const names: string[] = [];
    for (const match of template.matchAll(/\{([a-z][a-zA-Z0-9]*)\}/gu))
        names.push(match[1]!);
    return Object.freeze([...new Set(names)].sort());
}
/** AX-LCT-001 */
export function compileLocalizationCatalog(definition: LocalizationCatalogDefinition): LocalizationCatalog {
    if (!Object.isFrozen(definition) || !localePattern.test(definition.defaultLocale) || !Object.isFrozen(definition.locales)
        || definition.locales.length < 1 || definition.locales.length > 64 || new Set(definition.locales).size !== definition.locales.length
        || !definition.locales.includes(definition.defaultLocale) || definition.locales.some(locale => !localePattern.test(locale))
        || !Object.isFrozen(definition.messages) || definition.messages.length < 1 || definition.messages.length > 65536)
        throw new RangeError("localization definition is invalid");
    const messages = new Map<string, LocalizedMessageDefinition>();
    for (const message of definition.messages) {
        if (!Object.isFrozen(message) || !keyPattern.test(message.key) || messages.has(message.key)
            || !Object.isFrozen(message.placeholders) || new Set(message.placeholders).size !== message.placeholders.length
            || message.placeholders.some(name => !placeholderPattern.test(name)) || !Object.isFrozen(message.translations))
            throw new TypeError("localized message is invalid");
        const translationKeys = Object.keys(message.translations);
        if (!translationKeys.includes(definition.defaultLocale) || translationKeys.some(locale => !definition.locales.includes(locale)))
            throw new RangeError("localized translation locale is invalid");
        for (const template of Object.values(message.translations)) {
            if (typeof template !== "string" || template.length > 16384
                || JSON.stringify(templatePlaceholders(template)) !== JSON.stringify([...message.placeholders].sort()))
                throw new RangeError("localized template placeholders are invalid");
        }
        messages.set(message.key, freeze(message));
    }
    const owned = freeze({
        ...definition,
        locales: [...definition.locales].sort(),
        messages: [...messages.values()].sort((a, b) => a.key.localeCompare(b.key)),
    });
    const state: State = { definition: owned, messages, closed: false }, facade = Object.freeze(Object.defineProperties({}, {
        localeCount: { enumerable: true, value: owned.locales.length }, messageCount: { enumerable: true, value: owned.messages.length },
        closed: { enumerable: true, get: () => state.closed }
    })) as LocalizationCatalog;
    states.set(facade, state);
    return facade;
}
/** AX-LCT-002 */
export function formatCatalogMessage(owner:
LocalizationCatalog, locale: string, key: string, argumentsValue: Readonly<Record<string, boolean | number | string>>): string {
    const state = requireCatalog(owner), message = state.messages.get(key);
    if (!state.definition.locales.includes(locale) || message === undefined
        || !Object.isFrozen(argumentsValue)) {
        throw new RangeError("localization format input is invalid");
    }
    const names = Object.keys(argumentsValue).sort();
    if (JSON.stringify(names) !== JSON.stringify([...message.placeholders].sort()))
        throw new TypeError("localization arguments are not exact");
    for (const value of Object.values(argumentsValue))
        if (typeof value === "number" && !Number.isFinite(value))
            throw new RangeError("localization argument is invalid");
    const template = message.translations[locale] ?? message.translations[state.definition.defaultLocale]!;
    return template.replace(/\{([a-z][a-zA-Z0-9]*)\}/gu, (_match, name: string) => String(argumentsValue[name]));
}
/** AX-LCT-003 */
export function copyLocalizationCatalog(owner: LocalizationCatalog): LocalizationCatalogDefinition { return freeze(requireCatalog(owner).definition); }
/** AX-LCT-004 */
export function encodeLocalizationCatalog(owner: LocalizationCatalog): Uint8Array {
    return new TextEncoder().encode(canonicalizeProjectValue(copyLocalizationCatalog(owner), limits));
}
/** AX-LCT-005 */
export function decodeLocalizationCatalog(bytes: Uint8Array): LocalizationCatalog {
    if (!(bytes instanceof Uint8Array)
        || bytes.byteLength < 1 || bytes.byteLength > limits.maximumOutputBytes)
        throw new RangeError("localization bytes are invalid");
    return compileLocalizationCatalog(freeze(decodeCanonicalProjectValue(bytes.slice(), limits)) as LocalizationCatalogDefinition);
}
/** AX-LCT-006 */
export function destroyLocalizationCatalog(owner: LocalizationCatalog): void {
    const state = states.get(owner);
    if (state === undefined || !Object.isFrozen(owner))
        throw new TypeError("localization catalog is foreign");
    if (state.closed)
        return;
    state.messages.clear();
    state.closed = true;
}
/** AX-LCT-007 */
export function localizeDataPresentation(owner: LocalizationCatalog,
locale: string, key: string, argumentsValue: Readonly<Record<string, boolean | number | string>>, presentation: DataPresentation): DataPresentation {
    if (!Object.isFrozen(presentation))
        throw new TypeError("data presentation is mutable");
    return Object.freeze({ ...presentation, text: formatCatalogMessage(owner, locale, key, argumentsValue) });
}
/** AX-LCT-008 */
export function composeLocalizationReferenceEdges(owner: LocalizationCatalog, uses: readonly LocalizationMessageUse[]): Readonly<{
    edges: readonly TypedReferenceEdge[];
    catalog: ReferenceTargetCatalog;
}> {
    const state = requireCatalog(owner);
    if (!Object.isFrozen(uses) || uses.length > 1000000)
        throw new RangeError("localization message uses are invalid");
    const edges = uses.map(use => {
        if (!Object.isFrozen(use))
            throw new TypeError("localization message use is invalid");
        return Object.freeze({ sourceDomain: use.sourceDomain, sourceId: use.sourceId, field: use.field,
            targetDomain: "localization" as const, targetId: use.messageKey });
    });
    return Object.freeze({ edges: Object.freeze(edges), catalog: Object.freeze({ domain: "localization" as const,
            ids: Object.freeze([...state.messages.keys()].sort()) }) });
}
