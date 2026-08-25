import assert from "node:assert/strict";
import test from "node:test";
import { migrateProjectEnvelope, type ProjectEnvelopeValidator, type ProjectMigration } from "../src/project/project-migration.ts";
const validator: ProjectEnvelopeValidator = (value, version) => {
    if (typeof value !== "object" || value === null || Array.isArray(value))
        throw new TypeError("invalid envelope");
    const record = value as Record<string, unknown>;
    if (record["schemaVersion"] !== version || typeof record["name"] !== "string")
        throw new Error("invalid version envelope");
    return value;
};
const migrations: ProjectMigration[] = [
    { fromVersion: 1, toVersion: 2, migrate(value) {
            const record = value as Record<string, unknown>;
            return { schemaVersion: 2, name: record["name"], enabled: true };
        } },
    { fromVersion: 2, toVersion: 3, migrate(value) {
            const record = value as Record<string, unknown>;
            return { schemaVersion: 3, name: record["name"], enabled: record["enabled"], revision: 0 };
        } },
];
test("AX-PRJ-007 applies a contiguous validated migration path with independent ownership", () => {
    const source = { schemaVersion: 1, name: "Project" };
    const result = migrateProjectEnvelope(source, 3, migrations, validator) as Record<string, unknown>;
    assert.deepEqual(result, { schemaVersion: 3, name: "Project", enabled: true, revision: 0 });
    result["name"] = "Changed";
    assert.equal(source.name, "Project");
});
test("AX-PRJ-007 is deterministic across key ordering and replay", () => {
    const first = migrateProjectEnvelope({ name: "Project", schemaVersion: 1 }, 3, migrations, validator);
    const second = migrateProjectEnvelope({ schemaVersion: 1, name: "Project" }, 3, migrations, validator);
    assert.deepEqual(first, second);
});
test("AX-PRJ-007 rejects gaps, reorder, downgrade, wrong output, invalid intermediate, and callback failure atomically", () => {
    const source = { schemaVersion: 1, name: "Project" }, before = JSON.stringify(source);
    assert.throws(() => migrateProjectEnvelope(source, 3, migrations.slice(0, 1), validator), /incomplete/);
    assert.throws(() => migrateProjectEnvelope(source, 3, [...migrations].reverse(), validator), /path/);
    assert.throws(() => migrateProjectEnvelope(source, 1, migrations, validator), /incomplete/);
    assert.throws(() => migrateProjectEnvelope({ schemaVersion: 2, name: "Project" }, 1, [], validator), /downgrade/);
    assert.throws(() =>
    migrateProjectEnvelope(source, 2, [{ fromVersion: 1, toVersion: 2, migrate: () => ({ schemaVersion: 3, name: "bad" }) }], validator), /wrong/);
    assert.throws(() => migrateProjectEnvelope(source, 2, [{ fromVersion: 1, toVersion: 2, migrate: () => ({ schemaVersion: 2 }) }], validator), /invalid/);
    assert.throws(() => migrateProjectEnvelope(source,
    2, [{ fromVersion: 1, toVersion: 2, migrate: () => { throw new Error("migration failed"); } }], validator), /migration failed/);
    assert.equal(JSON.stringify(source), before);
});
test("AX-PRJ-007 validates an already-current envelope without invoking a migration", () => {
    assert.deepEqual(migrateProjectEnvelope({ schemaVersion: 1, name: "Project" }, 1, [], validator), { schemaVersion: 1, name: "Project" });
});
