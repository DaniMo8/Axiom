import { candidateCompileDataResourceBrowser, candidateDestroyDataResourceBrowser, candidateQueryDataResourceBrowser,
    candidateQueryDataResourcePicker, type CandidateDataResource, type CandidateDataUsage } from "./data-resource-browser-candidate.ts";

const resource = (id: string, resourceType: CandidateDataResource["resourceType"] = "item", schemaId: string | null = "schema.items",
    name = id): CandidateDataResource => Object.freeze({ id, identityKind: resourceType === "schema" ? "data-schema" as const : "data-record" as const,
    resourceType, name, schemaId: resourceType === "schema" ? null : schemaId, validation: "valid" as const });
const usage = (targetId: string, sourceId: string): CandidateDataUsage => Object.freeze({ sourceDomain: "scene" as const, sourceId,
    field: "loot.item", targetKind: "data-record" as const, targetId });
const allQuery = Object.freeze({ search: "", resourceTypes: Object.freeze([]), validation: Object.freeze([]), offset: 0, limit: 100 });
const pickerQuery = Object.freeze({ search: "item 099", identityKinds: Object.freeze(["data-record"] as const),
    resourceTypes: Object.freeze(["item"] as const), schemaId: "schema.items", offset: 0, limit: 100 });
const resources = Object.freeze([resource("schema.items", "schema", null), ...Array.from({ length: 99999 }, (_, index) =>
    resource(`item.${index.toString().padStart(6, "0")}`, "item", "schema.items", `Item ${index.toString().padStart(6, "0")}`))]);
const usages = Object.freeze(Array.from({ length: 100000 }, (_, index) => usage(`item.${(index % 99999).toString().padStart(6, "0")}`,
    `scene.${(index % 1000).toString().padStart(4, "0")}.${Math.floor(index / 1000).toString().padStart(3, "0")}`)));
const warmResources = Object.freeze([resource("schema.items", "schema", null), ...Array.from({ length: 255 }, (_, index) =>
    resource(`item.warm-${index.toString().padStart(3, "0")}`))]);
const warmUsages = Object.freeze(Array.from({ length: 256 }, (_, index) => usage(`item.warm-${(index % 255).toString().padStart(3, "0")}`,
    `scene.warm-${index.toString().padStart(3, "0")}`)));
const collect = (): void => { const gc = (globalThis as { gc?: () => void }).gc; if (gc === undefined)
    throw new Error("run the Data resource browser benchmark with --expose-gc"); gc(); };
const warm = candidateCompileDataResourceBrowser(warmResources, warmUsages);
candidateQueryDataResourceBrowser(warm, allQuery); candidateDestroyDataResourceBrowser(warm);
collect();
let started = performance.now();
const browser = candidateCompileDataResourceBrowser(resources, usages), compileMs = performance.now() - started;
started = performance.now();
if (candidateQueryDataResourceBrowser(browser, allQuery).total !== 100000) throw new Error("browser total mismatch");
const browserMs = performance.now() - started;
started = performance.now();
if (candidateQueryDataResourcePicker(browser, pickerQuery).total !== 1298) throw new Error("picker total mismatch");
const pickerMs = performance.now() - started;
candidateDestroyDataResourceBrowser(browser);
const result = Object.freeze({ corpus: Object.freeze({ resources: resources.length, usages: usages.length }), compileMs, browserMs, pickerMs });
console.log(JSON.stringify(result));
