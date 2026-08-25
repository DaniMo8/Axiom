export type NumericKind = "i32" | "u32" | "f32" | "f64";
export type RoundingMode = "floor" | "ceil" | "nearest-even" | "truncate";
export type DataScope = "entity" | "scene" | "campaign" | "profile" | "transient";
export interface ScopedValue {
    readonly id: number;
    readonly scope: DataScope;
    readonly value: number;
}
function roundNearestEven(value: number): number {
    const floor = Math.floor(value);
    const fraction = value - floor;
    if (fraction < 0.5)
        return floor;
    if (fraction > 0.5)
        return floor + 1;
    return floor % 2 === 0 ? floor : floor + 1;
}
export function canonicalNumericValue(kind: NumericKind, value: number, minimum: number, maximum: number, rounding: RoundingMode = "truncate"): number {
    if (!Number.isFinite(value) || !Number.isFinite(minimum) || !Number.isFinite(maximum) || minimum > maximum) {
        throw new RangeError("numeric range");
    }
    const intrinsicMinimum = kind === "i32" ? -2147483648 : kind === "u32" ? 0 : -Number.MAX_VALUE;
    const intrinsicMaximum = kind === "i32" ? 2147483647 : kind === "u32" ? 4294967295 : Number.MAX_VALUE;
    if (!(kind === "i32" || kind === "u32" || kind === "f32" || kind === "f64"))
        throw new TypeError("kind");
    if (minimum < intrinsicMinimum || maximum > intrinsicMaximum)
        throw new RangeError("kind range");
    let result = Math.min(maximum, Math.max(minimum, value));
    if (kind === "i32" || kind === "u32") {
        if (rounding === "floor")
            result = Math.floor(result);
        else if (rounding === "ceil")
            result = Math.ceil(result);
        else if (rounding === "nearest-even")
            result = roundNearestEven(result);
        else if (rounding === "truncate")
            result = Math.trunc(result);
        else
            throw new TypeError("rounding");
        result = Math.min(maximum, Math.max(minimum, result));
    }
    else if (kind === "f32")
        result = Math.fround(result);
    return Object.is(result, -0) ? 0 : result;
}
function compareScoped(left: ScopedValue, right: ScopedValue): number {
    return left.id - right.id || left.scope.localeCompare(right.scope);
}
export function encodePersistentScopes(values: readonly ScopedValue[]): Uint8Array {
    const seen = new Set<string>();
    const persistent = values.filter(value => value.scope === "campaign" || value.scope === "profile").slice();
    for (const value of values) {
        if (!Number.isSafeInteger(value.id) || value.id < 0 || !Number.isFinite(value.value))
            throw new RangeError("scoped value");
        if (!(value.scope === "entity" || value.scope === "scene" || value.scope === "campaign"
            || value.scope === "profile" || value.scope === "transient"))
            throw new TypeError("scope");
        const key = `${value.scope}:${value.id}`;
        if (seen.has(key))
            throw new Error("duplicate scoped value");
        seen.add(key);
    }
    persistent.sort(compareScoped);
    const text = JSON.stringify(persistent.map(value => [value.id, value.scope, Object.is(value.value, -0) ? 0 : value.value]));
    return new TextEncoder().encode(text);
}
export function decodePersistentScopes(bytes: Uint8Array): readonly ScopedValue[] {
    const text = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
    const parsed: unknown = JSON.parse(text);
    if (!Array.isArray(parsed))
        throw new TypeError("scope document");
    const values = parsed.map(record => {
        if (!Array.isArray(record) || record.length !== 3)
            throw new TypeError("scope record");
        return Object.freeze({ id: record[0], scope: record[1], value: record[2] }) as ScopedValue;
    });
    const canonical = encodePersistentScopes(values);
    if (canonical.length !== bytes.length || !canonical.every((byte, index) => byte === bytes[index])) {
        throw new Error("noncanonical scope document");
    }
    return Object.freeze(values);
}
export interface NumericScopeResult {
    readonly boundaryCases: number;
    readonly boundaryExact: boolean;
    readonly negativeZeroCanonical: boolean;
    readonly scopeRoundTripExact: boolean;
    readonly excludedScopes: number;
    readonly randomizedCases: number;
    readonly randomizedExact: boolean;
}
export function measureNumericScopeOracle(): NumericScopeResult {
    const cases: readonly [
        NumericKind,
        number,
        number,
        number,
        RoundingMode,
        number
    ][] = [
        ["i32", -3e9, -2147483648, 2147483647, "truncate", -2147483648],
        ["i32", 2.5, -10, 10, "nearest-even", 2], ["i32", 3.5, -10, 10, "nearest-even", 4],
        ["i32", -1.2, -10, 10, "floor", -2], ["i32", -1.2, -10, 10, "ceil", -1],
        ["u32", -1, 0, 4294967295, "truncate", 0],
        ["u32", 5e9, 0, 4294967295, "truncate", 4294967295],
        ["f32", 1 / 3, -1, 1, "truncate", Math.fround(1 / 3)],
        ["f64", Number.MAX_VALUE, -Number.MAX_VALUE, Number.MAX_VALUE, "truncate", Number.MAX_VALUE]
    ];
    const boundaryExact = cases.every(testCase => Object.is(canonicalNumericValue(...testCase.slice(0, 5) as [
        NumericKind,
        number,
        number,
        number,
        RoundingMode
    ]), testCase[5]));
    const negativeZeroCanonical = Object.is(canonicalNumericValue("f64", -0, -1, 1), 0);
    const source: ScopedValue[] = [
        { id: 4, scope: "scene", value: 1 }, { id: 2, scope: "profile", value: 7 },
        { id: 1, scope: "campaign", value: -0 }, { id: 5, scope: "transient", value: 9 },
        { id: 3, scope: "entity", value: 2 }
    ];
    const encoded = encodePersistentScopes(source);
    const decoded = decodePersistentScopes(encoded);
    const reencoded = encodePersistentScopes(decoded);
    let random = 0x6d2b79f5, randomizedExact = true;
    const next = (): number => {
        random = Math.imul(random ^ random >>> 15, 1 | random);
        random ^= random + Math.imul(random ^ random >>> 7, 61 | random);
        return (random ^ random >>> 14) >>> 0;
    };
    const randomizedCases = 100000;
    for (let index = 0; index < randomizedCases; index += 1) {
        const kind: NumericKind = index % 3 === 0 ? "i32" : index % 3 === 1 ? "u32" : "f32";
        const value = (next() - 0x80000000) * (index % 17 + 1);
        const minimum = kind === "i32" ? -2147483648 : kind === "u32" ? 0 : -1e20;
        const maximum = kind === "i32" ? 2147483647 : kind === "u32" ? 4294967295 : 1e20;
        const actual = canonicalNumericValue(kind, value, minimum, maximum);
        const again = canonicalNumericValue(kind, actual, minimum, maximum);
        randomizedExact &&= Object.is(actual, again) && !Object.is(actual, -0) && actual >= minimum && actual <= maximum;
    }
    return Object.freeze({ boundaryCases: cases.length, boundaryExact, negativeZeroCanonical,
        scopeRoundTripExact: encoded.every((byte, index) => byte === reencoded[index]),
        excludedScopes: source.length - decoded.length, randomizedCases, randomizedExact });
}
