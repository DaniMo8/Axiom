import assert from "node:assert/strict";
import test from "node:test";
import {
    candidateCompileDataResourceBrowser, candidateCopyDataResourceId, candidateDataResourceBrowserIsDestroyed, candidateDestroyDataResourceBrowser,
    candidateFindDataResourceUsages, candidateQueryDataResourceBrowser, candidateQueryDataResourcePicker,
    type CandidateDataBrowserQuery, type CandidateDataResource, type CandidateDataUsage
} from "../experiments/data-resource-browser-candidate.ts";

const resource = (id: string, resourceType: CandidateDataResource["resourceType"] = "item", schemaId: string | null = "schema.items",
    name = id): CandidateDataResource => Object.freeze({
        id, identityKind: resourceType === "schema" ? "data-schema" as const : "data-record" as const,
        resourceType, name, schemaId: resourceType === "schema" ? null : schemaId, validation: "valid" as const
    });
const usage = (targetId: string, sourceId = "scene.start", field = "reward.item"): CandidateDataUsage => Object.freeze({
    sourceDomain: "scene", sourceId, field, targetKind: "data-record", targetId,
});
const allQuery = Object.freeze({ search: "", resourceTypes: Object.freeze([]), validation: Object.freeze([]), offset: 0, limit: 100 });

test("candidate Data browser exposes stable IDs, deterministic windows, explicit usages, and typed picker fences", () => {
    const resources = Object.freeze([resource("schema.items", "schema", null, "Items"), resource("schema.stats", "schema", null, "Stats"),
    resource("item.sword", "item", "schema.items", "Iron Sword"), resource("item.apple", "item", "schema.items", "Apple"),
    resource("stat.health", "stat", "schema.stats", "Health")]);
    const usages = Object.freeze([usage("item.sword", "scene.shop", "inventory.offer"), usage("item.sword")]);
    const browser = candidateCompileDataResourceBrowser(resources, usages);
    assert.deepEqual(candidateQueryDataResourceBrowser(browser, allQuery).rows.map(value => value.id),
        ["item.apple", "item.sword", "schema.items", "schema.stats", "stat.health"]);
    assert.deepEqual(candidateQueryDataResourceBrowser(browser, Object.freeze({ ...allQuery, search: "IRON item.sword" })).rows.map(value => value.id),
        ["item.sword"]);
    assert.deepEqual(candidateQueryDataResourcePicker(browser, Object.freeze({
        search: "", identityKinds: Object.freeze(["data-record"] as const),
        resourceTypes: Object.freeze(["item"] as const), schemaId: "schema.items", offset: 0, limit: 10
    })).rows.map(value => value.id),
        ["item.apple", "item.sword"]);
    assert.deepEqual(candidateFindDataResourceUsages(browser, "data-record", "item.sword").map(value => value.sourceId),
        ["scene.shop", "scene.start"]);
    assert.equal(candidateCopyDataResourceId(browser, "data-record", "item.sword"), "data-record:item.sword");
    const first = candidateQueryDataResourceBrowser(browser, allQuery);
    assert.ok(Object.isFrozen(first) && Object.isFrozen(first.rows) && first.rows.every(Object.isFrozen));
    candidateDestroyDataResourceBrowser(browser);
    assert.equal(candidateDataResourceBrowserIsDestroyed(browser), true);
    assert.throws(() => candidateQueryDataResourceBrowser(browser, allQuery), /closed/);
    candidateDestroyDataResourceBrowser(browser);
});

test("candidate Data browser rejects hostile identity, dangling or duplicate edges, and malformed query constraints", () => {
    const schema = resource("schema.items", "schema", null), item = resource("item.sword");
    assert.throws(() => candidateCompileDataResourceBrowser([schema], Object.freeze([])), /input/);
    assert.throws(() => candidateCompileDataResourceBrowser(Object.freeze([{ ...schema }]), Object.freeze([])), /resource/);
    assert.throws(() => candidateCompileDataResourceBrowser(Object.freeze([schema, schema]), Object.freeze([])), /duplicated/);
    assert.throws(() => candidateCompileDataResourceBrowser(Object.freeze([Object.freeze({ ...schema, identityKind: "data-record" as const })]),
        Object.freeze([])), /resource/);
    assert.throws(() => candidateCompileDataResourceBrowser(Object.freeze([schema]), Object.freeze([usage("missing.item")])), /missing/);
    assert.throws(() => candidateCompileDataResourceBrowser(Object.freeze([resource("item.orphan")]), Object.freeze([])), /schema is missing/);
    assert.throws(() => candidateCompileDataResourceBrowser(Object.freeze([schema, item]), Object.freeze([usage("item.sword"), usage("item.sword")])),
        /duplicated/);
    const browser = candidateCompileDataResourceBrowser(Object.freeze([schema, item]), Object.freeze([]));
    assert.throws(() => candidateQueryDataResourceBrowser(browser, { ...allQuery }), /query/);
    assert.throws(() => candidateQueryDataResourceBrowser(browser, Object.freeze({ ...allQuery, limit: 513 })), /window/);
    assert.throws(() => candidateQueryDataResourceBrowser(browser, Object.freeze({
        ...allQuery,
        resourceTypes: Object.freeze(["item", "item"] as const)
    })), /resource types/);
    assert.throws(() => candidateQueryDataResourcePicker(browser, Object.freeze({
        search: "", identityKinds: Object.freeze([]),
        resourceTypes: Object.freeze([]), schemaId: null, offset: 0, limit: 10
    })), /constraint/);
    assert.throws(() => candidateQueryDataResourcePicker(browser, Object.freeze({
        search: "", identityKinds: Object.freeze(["data-record"] as const),
        resourceTypes: Object.freeze(["schema"] as const), schemaId: null, offset: 0, limit: 10
    })), /constraint/);
    assert.throws(() => candidateQueryDataResourcePicker(browser, Object.freeze({
        search: "", identityKinds: Object.freeze(["data-schema"] as const),
        resourceTypes: Object.freeze([]), schemaId: "schema.items", offset: 0, limit: 10
    })), /constraint/);
    assert.throws(() => candidateFindDataResourceUsages(browser, "data-record", "item.missing"), /missing/);
    candidateDestroyDataResourceBrowser(browser);
});

test("candidate Data browser copies inputs and never infers references from names or IDs", () => {
    const mutable = {
        id: "item.sword", identityKind: "data-record" as const, resourceType: "item" as const,
        name: "Mentions item.apple", schemaId: "schema.items", validation: "valid" as const
    };
    const browser = candidateCompileDataResourceBrowser(Object.freeze([resource("schema.items", "schema", null), Object.freeze({ ...mutable })]),
        Object.freeze([]));
    mutable.name = "Changed";
    assert.equal(candidateQueryDataResourceBrowser(browser, Object.freeze({ ...allQuery, search: "mentions" })).total, 1);
    assert.deepEqual(candidateFindDataResourceUsages(browser, "data-record", "item.sword"), []);
    const projection = candidateQueryDataResourceBrowser(browser, allQuery);
    assert.throws(() => { (projection.rows[0] as { name: string }).name = "mutated"; }, TypeError);
    assert.equal(candidateQueryDataResourceBrowser(browser, allQuery).rows[0]!.name, "Mentions item.apple");
    candidateDestroyDataResourceBrowser(browser);
});

test("candidate Data browser rejects frozen accessors without invoking them", () => {
    let calls = 0;
    const hostile = Object.freeze(Object.defineProperties({}, {
        id: { enumerable: true, get: () => { calls += 1; return "item.hostile"; } },
        identityKind: { enumerable: true, value: "data-record" }, resourceType: { enumerable: true, value: "item" },
        name: { enumerable: true, value: "Hostile" }, schemaId: { enumerable: true, value: "schema.items" },
        validation: { enumerable: true, value: "valid" },
    })) as CandidateDataResource;
    assert.throws(() => candidateCompileDataResourceBrowser(Object.freeze([hostile]), Object.freeze([])), /resource/);
    assert.equal(calls, 0);
});

test("candidate Data browser enforces owner lifecycle, foreign-owner fences, and complete destruction", () => {
    const browser = candidateCompileDataResourceBrowser(Object.freeze([resource("schema.items", "schema", null), resource("item.sword")]),
        Object.freeze([usage("item.sword")]));
    const foreign = Object.freeze({ resourceCount: 2, usageCount: 1 });
    assert.throws(() => candidateQueryDataResourceBrowser(foreign, allQuery), /foreign/);
    assert.throws(() => candidateDestroyDataResourceBrowser(foreign), /foreign/);
    candidateDestroyDataResourceBrowser(browser);
    assert.equal(candidateDataResourceBrowserIsDestroyed(browser), true);
    assert.throws(() => candidateCopyDataResourceId(browser, "data-record", "item.sword"), /closed/);
    assert.throws(() => candidateFindDataResourceUsages(browser, "data-record", "item.sword"), /closed/);
    assert.throws(() => candidateQueryDataResourcePicker(browser, Object.freeze({
        search: "", identityKinds: Object.freeze(["data-record"] as const),
        resourceTypes: Object.freeze(["item"] as const), schemaId: "schema.items", offset: 0, limit: 10
    })), /closed/);
    candidateDestroyDataResourceBrowser(browser);
});

test("candidate Data browser owns its copies and query accessors never execute", () => {
    const input = resource("item.sword"), resources = Object.freeze([resource("schema.items", "schema", null), input]);
    const browser = candidateCompileDataResourceBrowser(resources, Object.freeze([]));
    const result = candidateQueryDataResourceBrowser(browser, allQuery);
    assert.notEqual(result.rows[0], input);
    let calls = 0;
    const hostile = Object.freeze(Object.defineProperties({}, {
        search: { enumerable: true, get: () => { calls += 1; return ""; } }, resourceTypes: { enumerable: true, value: Object.freeze([]) },
        validation: { enumerable: true, value: Object.freeze([]) }, offset: { enumerable: true, value: 0 }, limit: { enumerable: true, value: 10 },
    })) as CandidateDataBrowserQuery;
    assert.throws(() => candidateQueryDataResourceBrowser(browser, hostile), /query/);
    assert.equal(calls, 0);
    candidateDestroyDataResourceBrowser(browser);
});

test("candidate Data browser lazily projects singleton usage indexes as stable immutable owned views", () => {
    const input = usage("item.sword"), browser = candidateCompileDataResourceBrowser(Object.freeze([
        resource("schema.items", "schema", null), resource("item.sword")
    ]), Object.freeze([input]));
    const first = candidateFindDataResourceUsages(browser, "data-record", "item.sword");
    assert.equal(first, candidateFindDataResourceUsages(browser, "data-record", "item.sword"));
    assert.ok(Object.isFrozen(first) && Object.isFrozen(first[0]));
    assert.notEqual(first[0], input);
    assert.throws(() => { (first as CandidateDataUsage[]).push(input); }, TypeError);
    candidateDestroyDataResourceBrowser(browser);
});

test("candidate Data browser rejects indexed accessors in every borrowed array without invoking them", () => {
    let calls = 0;
    const accessorArray = <T>(value: T): readonly T[] => Object.freeze(Object.defineProperty([value], "0", {
        enumerable: true, configurable: true, get: () => { calls += 1; return value; }
    }));
    const schema = resource("schema.items", "schema", null), item = resource("item.sword"), validResources = Object.freeze([schema, item]);
    assert.throws(() => candidateCompileDataResourceBrowser(accessorArray(schema), Object.freeze([])), /input/);
    assert.throws(() => candidateCompileDataResourceBrowser(validResources, accessorArray(usage("item.sword"))), /input/);
    const browser = candidateCompileDataResourceBrowser(validResources, Object.freeze([]));
    assert.throws(() => candidateQueryDataResourceBrowser(browser, Object.freeze({
        ...allQuery, resourceTypes: accessorArray("item" as const)
    })), /resource types/);
    assert.throws(() => candidateQueryDataResourceBrowser(browser, Object.freeze({
        ...allQuery, validation: accessorArray("valid" as const)
    })), /validation filter/);
    assert.throws(() => candidateQueryDataResourcePicker(browser, Object.freeze({
        search: "", identityKinds: accessorArray("data-record" as const), resourceTypes: Object.freeze(["item"] as const),
        schemaId: null, offset: 0, limit: 10
    })), /identity kinds/);
    assert.throws(() => candidateQueryDataResourcePicker(browser, Object.freeze({
        search: "", identityKinds: Object.freeze(["data-record"] as const), resourceTypes: accessorArray("item" as const),
        schemaId: null, offset: 0, limit: 10
    })), /resource types/);
    assert.equal(calls, 0);
    candidateDestroyDataResourceBrowser(browser);
});
