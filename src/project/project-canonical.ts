export interface ProjectCanonicalLimits {
    readonly maximumDepth: number;
    readonly maximumNodes: number;
    readonly maximumStringCodeUnits: number;
    readonly maximumOutputBytes: number;
}
const MAXIMUM_MANIFEST_BYTES = 67108864;
const encoder = new TextEncoder();
function canonicalLimits(value: ProjectCanonicalLimits): Readonly<ProjectCanonicalLimits> {
    if (typeof value !== "object" || value === null)
        throw new TypeError("canonical limits must be an object");
    const result = { maximumDepth: value.maximumDepth, maximumNodes: value.maximumNodes,
        maximumStringCodeUnits: value.maximumStringCodeUnits, maximumOutputBytes: value.maximumOutputBytes };
    if (!Number.isSafeInteger(result.maximumDepth) || result.maximumDepth < 1 || result.maximumDepth > 128
        || !Number.isSafeInteger(result.maximumNodes) || result.maximumNodes < 1 || result.maximumNodes > 4000000
        || !Number.isSafeInteger(result.maximumStringCodeUnits) || result.maximumStringCodeUnits < 1
        || result.maximumStringCodeUnits > 1048576 || !Number.isSafeInteger(result.maximumOutputBytes)
        || result.maximumOutputBytes < 2 || result.maximumOutputBytes > MAXIMUM_MANIFEST_BYTES)
        throw new RangeError("canonical limits are invalid");
    return Object.freeze(result);
}
function validUnicodeScalarString(value: string): boolean {
    for (let index = 0; index < value.length; index += 1) {
        const unit = value.charCodeAt(index);
        if (unit >= 0xd800 && unit <= 0xdbff) {
            const low = value.charCodeAt(index + 1);
            if (!(low >= 0xdc00 && low <= 0xdfff))
                return false;
            index += 1;
        }
        else if (unit >= 0xdc00 && unit <= 0xdfff)
            return false;
    }
    return true;
}
/** AX-PRJ-003 */
export function canonicalizeProjectValue(value: unknown, inputLimits: ProjectCanonicalLimits): string {
    const limits = canonicalLimits(inputLimits), active = new Set<object>();
    let nodes = 0;
    const encodeCanonicalValue = (entry: unknown, depth: number): string => {
        nodes += 1;
        if (nodes > limits.maximumNodes || depth > limits.maximumDepth)
            throw new RangeError("canonical structure limit exceeded");
        if (entry === null)
            return "null";
        if (typeof entry === "boolean")
            return entry ? "true" : "false";
        if (typeof entry === "string") {
            if (entry.length > limits.maximumStringCodeUnits || !validUnicodeScalarString(entry))
                throw new RangeError("canonical string is invalid");
            return JSON.stringify(entry);
        }
        if (typeof entry === "number") {
            if (!Number.isFinite(entry))
                throw new RangeError("canonical number must be finite");
            return Object.is(entry, -0) ? "0" : JSON.stringify(entry);
        }
        if (typeof entry !== "object" || entry === undefined)
            throw new TypeError("unsupported canonical value");
        if (active.has(entry))
            throw new TypeError("canonical value is cyclic");
        const symbols = Object.getOwnPropertySymbols(entry);
        if (symbols.length !== 0)
            throw new TypeError("canonical value has symbol properties");
        active.add(entry);
        let result: string;
        if (Array.isArray(entry)) {
            const descriptors = Object.getOwnPropertyDescriptors(entry);
            const keys = Object.keys(entry);
            if (keys.length !== entry.length || keys.some((key, index) => key !== String(index)))
                throw new TypeError("canonical array must be dense and unadorned");
            const ownKeys = Reflect.ownKeys(descriptors);
            if (ownKeys.length !== keys.length + 1 || !ownKeys.includes("length"))
                throw new TypeError("canonical array has custom properties");
            for (const key of keys) {
                const descriptor = descriptors[key]!;
                if (!("value" in descriptor) || !descriptor.enumerable)
                    throw new TypeError("canonical array property must be enumerable data");
            }
            result = `[${keys.map(key => encodeCanonicalValue(descriptors[key]!.value, depth + 1)).join(",")}]`;
        }
        else {
            const prototype = Object.getPrototypeOf(entry);
            if (prototype !== Object.prototype && prototype !== null)
                throw new TypeError("canonical object must be plain");
            const descriptors = Object.getOwnPropertyDescriptors(entry), keys = Object.keys(entry).sort();
            if (Reflect.ownKeys(descriptors).length !== keys.length)
                throw new TypeError("canonical object properties must be enumerable strings");
            const fields = keys.map(key => {
                if (!validUnicodeScalarString(key) || key.length > limits.maximumStringCodeUnits)
                    throw new RangeError("canonical key is invalid");
                const descriptor = descriptors[key]!;
                if (!("value" in descriptor) || !descriptor.enumerable)
                    throw new TypeError("canonical object property must be enumerable data");
                return `${JSON.stringify(key)}:${encodeCanonicalValue(descriptor.value, depth + 1)}`;
            });
            result = `{${fields.join(",")}}`;
        }
        active.delete(entry);
        return result;
    };
    const result = encodeCanonicalValue(value, 1);
    if (encoder.encode(result).byteLength > limits.maximumOutputBytes)
        throw new RangeError("canonical byte limit exceeded");
    return result;
}
function strictUtf8Decode(bytes: Uint8Array): string {
    if (!(bytes instanceof Uint8Array) || bytes.byteLength < 2 || bytes.byteLength > MAXIMUM_MANIFEST_BYTES)
        throw new RangeError("canonical project bytes are invalid");
    const text = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(bytes);
    if (text.charCodeAt(0) === 0xfeff)
        throw new SyntaxError("canonical project must not contain a BOM");
    return text;
}
/** AX-PRJ-004 */
export function decodeCanonicalProjectValue(bytes: Uint8Array, limits: ProjectCanonicalLimits): unknown {
    const text = strictUtf8Decode(bytes);
    let value: unknown;
    try {
        value = JSON.parse(text);
    }
    catch (error) {
        throw new SyntaxError(`canonical project JSON is invalid: ${String(error)}`);
    }
    if (canonicalizeProjectValue(value, limits) !== text)
        throw new SyntaxError("project JSON is not canonical");
    return value;
}
