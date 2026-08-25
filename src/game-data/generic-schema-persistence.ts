import { canonicalizeProjectValue, decodeCanonicalProjectValue } from "../project/project-canonical.ts";
import { compileGenericSchema, copyGenericSchemaDefinition, destroyGenericSchema, type GenericSchemaDefinition } from "./generic-schema.ts";
const limits = Object.freeze({ maximumDepth: 64, maximumNodes: 1000000, maximumStringCodeUnits: 1048576, maximumOutputBytes: 16777216 });
function freezeValue<T>(value: T): T {
    if (Array.isArray(value))
        return Object.freeze(value.map(freezeValue)) as T;
    if (typeof value === "object" && value !== null) {
        const output: Record<string, unknown> = {};
        for (const [key, child] of Object.entries(value))
            output[key] = freezeValue(child);
        return Object.freeze(output) as T;
    }
    return value;
}
/** AX-GSP-001 */
export function encodeGenericSchemaDefinition(definition: GenericSchemaDefinition): Uint8Array {
    if (definition.version !== 1 || definition.migrations.length !== 0)
        throw new RangeError("portable schemas require version 1 without callbacks");
    const schema = compileGenericSchema(definition);
    try {
        const owned = copyGenericSchemaDefinition(schema);
        return new TextEncoder().encode(canonicalizeProjectValue({ id: owned.id, version: owned.version,
            root: owned.root, migrations: [] }, limits));
    }
    finally {
        destroyGenericSchema(schema);
    }
}
/** AX-GSP-002 */
export function decodeGenericSchemaDefinition(bytes: Uint8Array): GenericSchemaDefinition {
    if (!(bytes instanceof Uint8Array) || bytes.byteLength < 1 || bytes.byteLength > limits.maximumOutputBytes)
        throw new RangeError("portable schema bytes are invalid");
    const value = freezeValue(decodeCanonicalProjectValue(bytes.slice(), limits));
    const definition = value as GenericSchemaDefinition;
    if (definition.version !== 1 || !Array.isArray(definition.migrations)
        || definition.migrations.length !== 0)
        throw new RangeError("portable schema version is invalid");
    const schema = compileGenericSchema(definition);
    try {
        return copyGenericSchemaDefinition(schema);
    }
    finally {
        destroyGenericSchema(schema);
    }
}
