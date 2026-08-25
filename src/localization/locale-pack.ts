export type TextDirection = "ltr" | "rtl";
export interface LocalePluralMessage {
    readonly countKey: string;
    readonly one: string;
    readonly other: string;
}
export interface LocaleMessageDefinition {
    readonly id: string;
    readonly value: string | LocalePluralMessage;
}
export interface LocalePack {
    readonly locale: string;
    readonly direction: TextDirection;
    readonly closed: boolean;
    readonly byteLength: number;
}
export interface LocalePackSnapshot {
    readonly locale: string;
    readonly direction: TextDirection;
    readonly messageCount: number;
    readonly templateUnits: number;
    readonly missingFormatCount: number;
    readonly generation: number;
    readonly byteLength: number;
}
interface StoredMessage {
    readonly one: string | null;
    readonly other: string;
    readonly countKey: string | null;
    readonly variables: readonly string[];
}
interface State {
    messages: Map<string, StoredMessage> | null;
    numberFormat: Intl.NumberFormat | null;
    pluralRules: Intl.PluralRules | null;
    templateUnits: number;
    missingFormatCount: number;
    generation: number;
    closed: boolean;
}
const states = new WeakMap<LocalePack, State>(), tokenPattern = /\{([A-Za-z][A-Za-z0-9_.-]{0,63})\}/gu;
function requirePack(owner: LocalePack): State {
    const state = states.get(owner);
    if (state === undefined || state.closed || state.messages === null
        || !Object.isFrozen(owner))
        throw new TypeError("locale pack is closed or foreign");
    return state;
}
function validUnicode(value: string, maximum: number): boolean {
    if (typeof value !== "string" || value.length > maximum
        || /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/u.test(value))
        return false;
    for (let index = 0; index < value.length; index += 1) {
        const code = value.charCodeAt(index);
        if (code >= 0xd800 && code <= 0xdbff) {
            if (++index >= value.length || value.charCodeAt(index) < 0xdc00 || value.charCodeAt(index) > 0xdfff)
                return false;
        }
        else if (code >= 0xdc00 && code <= 0xdfff)
            return false;
    }
    return true;
}
function parseTemplate(value: string): readonly string[] {
    if (!validUnicode(value, 8192))
        throw new RangeError("locale template is invalid");
    const stripped = value.replace(tokenPattern, "");
    if (stripped.includes("{") || stripped.includes("}"))
        throw new RangeError("locale token is invalid");
    const names = new Set<string>();
    for (const match of value.matchAll(tokenPattern))
        names.add(match[1]!);
    return Object.freeze([...names].sort());
}
function exactVariables(value: Readonly<Record<string, string | number | boolean>>, names: readonly string[]): void {
    if (value === null || typeof value !== "object" || !Object.isFrozen(value)
        || Object.getPrototypeOf(value) !== Object.prototype && Object.getPrototypeOf(value) !== null)
        throw new TypeError("locale variables must be frozen plain data");
    const keys = Object.keys(value).sort();
    if (keys.length > 32 || keys.length !== names.length || keys.some((key, index) => key !== names[index]))
        throw new RangeError("locale variables do not match template");
    for (const key of keys) {
        const descriptor = Object.getOwnPropertyDescriptor(value, key), item = value[key];
        if (descriptor === undefined || descriptor.get !== undefined || descriptor.set !== undefined || !(typeof item === "string" && validUnicode(item, 8192)
            || typeof item === "number" && Number.isFinite(item) || typeof item === "boolean"))
            throw new RangeError("locale variable is invalid");
    }
}
/** AX-LOC-001 */
export function createLocalePack(locale: string, direction: TextDirection, messages: readonly LocaleMessageDefinition[]): LocalePack {
    let canonical: string;
    try {
        canonical = Intl.getCanonicalLocales(locale)[0] ?? "";
    }
    catch {
        throw new RangeError("locale tag is invalid");
    }
    if (canonical.length < 2 || canonical.length > 64 || direction !== "ltr" && direction !== "rtl" || !Array.isArray(messages)
        || !Object.isFrozen(messages) || messages.length < 1 || messages.length > 4096)
        throw new RangeError("locale pack definition is invalid");
    const stored = new Map<string, StoredMessage>();
    let templateUnits = 0;
    for (const definition of messages) {
        if (!Object.isFrozen(definition) || typeof definition.id !== "string" || !/^[a-z][a-z0-9_.-]{0,63}$/u.test(definition.id)
            || stored.has(definition.id))
            throw new RangeError("locale message definition is invalid");
        let message: StoredMessage;
        if (typeof definition.value === "string") {
            const variables = parseTemplate(definition.value);
            templateUnits += definition.value.length;
            message = { one: null, other: definition.value, countKey: null, variables };
        }
        else {
            const plural = definition.value;
            if (plural === null || !Object.isFrozen(plural) || typeof plural.countKey !== "string"
                || !/^[A-Za-z][A-Za-z0-9_.-]{0,63}$/u.test(plural.countKey))
                throw new RangeError("locale plural definition is invalid");
            const oneVariables = parseTemplate(plural.one), otherVariables = parseTemplate(plural.other), variables = new Set([...oneVariables,
                ...otherVariables, plural.countKey]);
            templateUnits += plural.one.length + plural.other.length;
            message = { one: plural.one, other: plural.other, countKey: plural.countKey, variables: Object.freeze([...variables].sort()) };
        }
        stored.set(definition.id, message);
    }
    let numberFormat: Intl.NumberFormat | null = null, pluralRules: Intl.PluralRules | null = null;
    try {
        numberFormat = new Intl.NumberFormat(canonical);
        pluralRules = new Intl.PluralRules(canonical);
    }
    catch { /* deterministic fallback below */ }
    let state: State;
    const bytes = templateUnits * 2 + stored.size * 96, owner = Object.freeze(Object.defineProperties({}, {
        locale: { enumerable: true, value: canonical }, direction: { enumerable: true, value: direction },
        closed: { enumerable: true, get: () => state.closed }, byteLength: { enumerable: true, get: () => state.closed ? 0 : bytes }
    })) as LocalePack;
    state = { messages: stored, numberFormat, pluralRules, templateUnits, missingFormatCount: 0, generation: 0, closed: false };
    states.set(owner, state);
    return owner;
}
/** AX-LOC-002 */
export function formatLocalizedMessage(owner: LocalePack, id: string, variables: Readonly<Record<string, string | number | boolean>>): string {
    const state = requirePack(owner), message = state.messages!.get(id);
    if (message === undefined) {
        state.missingFormatCount += 1;
        throw new RangeError("locale message is missing");
    }
    exactVariables(variables, message.variables);
    let template = message.other;
    if (message.countKey !== null) {
        const count = variables[message.countKey];
        if (typeof count !== "number")
            throw new RangeError("locale plural count is invalid");
        const category = state.pluralRules?.select(count) ?? (count === 1 ? "one" : "other");
        if (category === "one" && message.one !== null)
            template = message.one;
    }
    const result = template.replace(tokenPattern, (_token, name: string) => {
        const value = variables[name]!;
        return typeof value === "number" ? state.numberFormat?.format(value) ?? String(value) : String(value);
    });
    if (result.length > 16384)
        throw new RangeError("formatted locale message is too long");
    state.generation += 1;
    return result;
}
/** AX-LOC-003 */
export function pseudoLocalizeText(text: string, direction: TextDirection): string {
    if (!validUnicode(text, 8192)
        || direction !== "ltr" && direction !== "rtl")
        throw new RangeError("pseudo-localization input is invalid");
    const accents: Readonly<Record<string, string>> = Object.freeze({ a: "á", e: "ë", i: "ï", o: "ô", u: "ü", A: "Á", E: "Ë", I: "Ï", O: "Ô", U: "Ü" });
    let output = "", cursor = 0;
    for (const match of text.matchAll(tokenPattern)) {
        const segment = text.slice(cursor, match.index), transformed = segment.replace(/[aeiouAEIOU]/gu, letter => accents[letter] ?? letter)
            .replace(/([A-Za-zÀ-ž]{3,})/gu, "$1~");
        output += transformed + match[0];
        cursor = match.index! + match[0].length;
    }
    output += text.slice(cursor).replace(/[aeiouAEIOU]/gu, letter => accents[letter] ?? letter).replace(/([A-Za-zÀ-ž]{3,})/gu, "$1~");
    output = `⟦${output}⟧`;
    if (direction === "rtl")
        output = `\u2067${output}\u2069`;
    if (output.length > 16384)
        throw new RangeError("pseudo-localized text is too long");
    return output;
}
/** AX-LOC-004 */
export function readLocalePackSnapshot(owner: LocalePack): LocalePackSnapshot {
    const state = requirePack(owner);
    return Object.freeze({ locale: owner.locale,
        direction: owner.direction, messageCount: state.messages!.size, templateUnits: state.templateUnits,
        missingFormatCount: state.missingFormatCount, generation: state.generation, byteLength: owner.byteLength });
}
/** AX-LOC-005 */
export function destroyLocalePack(owner: LocalePack): void {
    const state = states.get(owner);
    if (state === undefined || !Object.isFrozen(owner))
        throw new TypeError("locale pack is foreign");
    if (state.closed)
        return;
    state.messages = null;
    state.numberFormat = null;
    state.pluralRules = null;
    state.closed = true;
}
