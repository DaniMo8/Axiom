import { canonicalizeProjectValue, decodeCanonicalProjectValue } from "./project-canonical.ts";
export interface ProjectMigration {
    readonly fromVersion: number;
    readonly toVersion: number;
    readonly migrate: (value: unknown) => unknown;
}
export type ProjectEnvelopeValidator = (value: unknown, version: number) => unknown;
const limits = { maximumDepth: 128, maximumNodes: 4000000,
    maximumStringCodeUnits: 1048576, maximumOutputBytes: 67108864 } as const;
function cloneMigrationValue(value: unknown): unknown {
    const canonical = canonicalizeProjectValue(value, limits);
    return decodeCanonicalProjectValue(new TextEncoder().encode(canonical), limits);
}
function migrationVersion(value: unknown, label: string): number {
    if (typeof value !== "object" || value === null || Array.isArray(value))
        throw new TypeError(`${label} must be an object`);
    const descriptor = Object.getOwnPropertyDescriptor(value, "schemaVersion");
    if (descriptor === undefined || !("value" in descriptor) || !Number.isInteger(descriptor.value)
        || descriptor.value < 1 || descriptor.value > 256)
        throw new RangeError(`${label} schema version is invalid`);
    return descriptor.value as number;
}
/** AX-PRJ-007 */
export function migrateProjectEnvelope(value:
unknown, targetVersion: number, migrations: readonly ProjectMigration[], validator: ProjectEnvelopeValidator): unknown {
    if (!Number.isInteger(targetVersion) || targetVersion < 1 || targetVersion > 256 || !Array.isArray(migrations)
        || migrations.length > 256 || typeof validator !== "function")
        throw new RangeError("project migration request is invalid");
    const sourceCanonical = canonicalizeProjectValue(value, limits);
    let current = cloneMigrationValue(value), version = migrationVersion(current, "project migration source");
    if (version > targetVersion)
        throw new RangeError("project downgrade migration is unsupported");
    const needed = targetVersion - version;
    if (migrations.length !== needed)
        throw new Error("project migration path is incomplete");
    for (let index = 0; index < migrations.length; index += 1) {
        const step = migrations[index]!;
        if (typeof step !== "object" || step === null || !Number.isInteger(step.fromVersion) || !Number.isInteger(step.toVersion)
            || step.fromVersion !== version || step.toVersion !== version + 1 || typeof step.migrate !== "function")
            throw new Error("project migration path is invalid");
        const validatedInput = validator(cloneMigrationValue(current), version);
        const output = step.migrate(cloneMigrationValue(validatedInput));
        current = cloneMigrationValue(output);
        version = migrationVersion(current, "project migration output");
        if (version !== step.toVersion)
            throw new Error("project migration produced the wrong schema version");
        current = cloneMigrationValue(validator(cloneMigrationValue(current), version));
    }
    if (migrations.length === 0)
        current = cloneMigrationValue(validator(cloneMigrationValue(current), version));
    if (version !== targetVersion || canonicalizeProjectValue(value, limits) !== sourceCanonical)
        throw new Error("project migration was not failure atomic");
    return current;
}
