export type CandidateResourceKind = "game" | "scene" | "asset" | "data";
export type CandidateValidation = "valid" | "warning" | "invalid" | "pending";
export interface CandidateResourceTarget { readonly kind: CandidateResourceKind; readonly value: string; }
export interface CandidatePrimaryAction { readonly label: string; readonly commandId: string | null; readonly disabledReason: string | null; }
export interface CandidateResourceHeaderInput {
    readonly id: CandidateResourceTarget;
    readonly name: string;
    readonly validation: CandidateValidation;
    readonly usageCount: number | null;
    readonly locateTarget: CandidateResourceTarget | null;
    readonly primary: CandidatePrimaryAction;
}
export interface CandidateHeaderAction {
    readonly kind: "copy-id" | "find-usages" | "locate" | "primary";
    readonly label: string;
    readonly accessibleName: string;
    readonly enabled: boolean;
    readonly disabledReason: string | null;
    readonly commandId: string | null;
    readonly target: CandidateResourceTarget | null;
}
export interface CandidateResourceHeader {
    readonly id: CandidateResourceTarget;
    readonly canonicalId: string;
    readonly copyText: string;
    readonly name: string;
    readonly validation: CandidateValidation;
    readonly usageCount: number | null;
    readonly actions: readonly CandidateHeaderAction[];
}

const kinds = new Set<CandidateResourceKind>(["game", "scene", "asset", "data"]);
const validations = new Set<CandidateValidation>(["valid", "warning", "invalid", "pending"]);
const UUID_V7 = /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/u;
const RFC_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/u;
const HEX_128 = /^[0-9a-f]{32}$/u;
const DATA_SEMANTIC = /^[a-z][a-z0-9]*(?:[._-][a-z0-9]+){0,15}$/u;
const exactKeys = (value: object, keys: readonly string[]): boolean => {
    const actual = Object.keys(value).sort(), expected = [...keys].sort();
    return actual.length === expected.length && actual.every((key, index) => key === expected[index]);
};
function plainFrozenData(value: unknown, keys: readonly string[], label: string): Readonly<Record<string, unknown>> {
    if (typeof value !== "object" || value === null || !Object.isFrozen(value)) throw new TypeError(`${label} is invalid`);
    const prototype = Object.getPrototypeOf(value);
    if (prototype !== Object.prototype && prototype !== null) throw new TypeError(`${label} is foreign`);
    const descriptors = Object.getOwnPropertyDescriptors(value);
    if (!exactKeys(descriptors, keys)) throw new TypeError(`${label} is invalid`);
    const fields: Record<string, unknown> = Object.create(null) as Record<string, unknown>;
    for (const key of keys) {
        const descriptor = descriptors[key];
        if (descriptor === undefined || !("value" in descriptor) || descriptor.get !== undefined || descriptor.set !== undefined
            || descriptor.enumerable !== true || descriptor.configurable !== false || descriptor.writable !== false)
            throw new TypeError(`${label} contains an accessor`);
        fields[key] = descriptor.value;
    }
    return Object.freeze(fields);
}
function text(value: unknown, label: string, maximum: number): string {
    if (typeof value !== "string" || value.length < 1 || value.length > maximum || value.trim() !== value
        || /[\u0000-\u001f\u007f\u2028\u2029\u202a-\u202e\u2066-\u2069]/u.test(value)
        || /[\ud800-\udfff]/u.test(value.normalize("NFC").replace(/[\ud800-\udbff][\udc00-\udfff]/gu, "")))
        throw new TypeError(`${label} is invalid`);
    return value.normalize("NFC");
}
function target(value: unknown, label: string): CandidateResourceTarget {
    const fields = plainFrozenData(value, ["kind", "value"], label), kind = fields["kind"], idValue = fields["value"];
    if (typeof kind !== "string" || !kinds.has(kind as CandidateResourceKind) || typeof idValue !== "string")
        throw new TypeError(`${label} is invalid`);
    const valid = kind === "game" ? UUID_V7.test(idValue)
        : kind === "scene" ? RFC_UUID.test(idValue)
            : kind === "asset" ? HEX_128.test(idValue) || UUID_V7.test(idValue)
                : HEX_128.test(idValue) || UUID_V7.test(idValue) || DATA_SEMANTIC.test(idValue);
    if (!valid)
        throw new TypeError(`${label} is invalid`);
    return Object.freeze({ kind: kind as CandidateResourceKind, value: idValue });
}
const action = (kind: CandidateHeaderAction["kind"], label: string, accessibleName: string, enabled: boolean,
    disabledReason: string | null, commandId: string | null, actionTarget: CandidateResourceTarget | null): CandidateHeaderAction =>
    Object.freeze({ kind, label, accessibleName, enabled, disabledReason, commandId, target: actionTarget });

/** Isolated R3 candidate. It is not production-importable or approved. */
export function candidateProjectResourceHeader(input: CandidateResourceHeaderInput): CandidateResourceHeader {
    const fields = plainFrozenData(input, ["id", "name", "validation", "usageCount", "locateTarget", "primary"], "resource header input");
    const id = target(fields["id"], "resource ID"), name = text(fields["name"], "resource name", 256);
    const validation = fields["validation"], usageCount = fields["usageCount"], locateTarget = fields["locateTarget"];
    if (typeof validation !== "string" || !validations.has(validation as CandidateValidation)) throw new TypeError("validation is invalid");
    if (usageCount !== null && (!Number.isSafeInteger(usageCount) || (usageCount as number) < 0 || (usageCount as number) > 1_000_000))
        throw new RangeError("usage count is invalid");
    const locate = locateTarget === null ? null : target(locateTarget, "locate target");
    const primary = plainFrozenData(fields["primary"], ["label", "commandId", "disabledReason"], "primary action");
    const primaryLabel = text(primary["label"], "primary label", 80), commandId = primary["commandId"], disabledReason = primary["disabledReason"];
    if (commandId !== null && (typeof commandId !== "string" || !/^[a-z][a-z0-9]*(?:[.-][a-z0-9]+){1,15}$/u.test(commandId)))
        throw new TypeError("command ID is invalid");
    if (disabledReason !== null) text(disabledReason, "disabled reason", 256);
    if ((commandId === null) === (disabledReason === null))
        throw new TypeError("primary action must be enabled or explain why disabled");
    if (["copy id", "find usages", "locate"].includes(primaryLabel.toLocaleLowerCase("en-US")))
        throw new RangeError("primary label is duplicated");
    const canonicalId = `${id.kind}:${id.value}`, usageEnabled = usageCount !== null, locateEnabled = locate !== null;
    const actions = Object.freeze([
        action("copy-id", "Copy ID", `Copy ID for ${name}`, true, null, "shell.copy-resource-id", id),
        action("find-usages", "Find Usages", `Find usages of ${name}`, usageEnabled,
            usageEnabled ? null : "Usage information is unavailable.", usageEnabled ? "shell.find-resource-usages" : null, usageEnabled ? id : null),
        action("locate", "Locate", `Locate ${name}`, locateEnabled,
            locateEnabled ? null : "This resource has no locatable source.", locateEnabled ? "shell.locate-resource" : null, locate),
        action("primary", primaryLabel, `${primaryLabel} ${name}`, commandId !== null,
            disabledReason as string | null, commandId as string | null, commandId === null ? null : id)
    ]);
    return Object.freeze({ id, canonicalId, copyText: canonicalId, name, validation: validation as CandidateValidation,
        usageCount: usageCount as number | null, actions });
}
