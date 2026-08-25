import { createSceneNavigationBakePlanner, type NavigationPlanDigest, type SceneNavigationBakeInput,
    type SceneNavigationBakePlan } from "./scene-navigation-bake-plan.ts";

const HASH = /^[0-9a-f]{64}$/u;
function exactRecord(value: unknown, fields: readonly string[], label: string): Record<string, PropertyDescriptor> {
    if (value === null || typeof value !== "object" || Object.getPrototypeOf(value) !== Object.prototype || !Object.isFrozen(value))
        throw new TypeError(`${label} must be a frozen plain record`);
    const keys = Reflect.ownKeys(value);
    if (keys.some(key => typeof key !== "string") || keys.length !== fields.length
        || [...keys as string[]].sort().join("|") !== [...fields].sort().join("|"))
        throw new TypeError(`${label} must contain exact fields`);
    const descriptors = Object.getOwnPropertyDescriptors(value);
    if (fields.some(field => { const descriptor = descriptors[field]; return descriptor === undefined || !("value" in descriptor)
        || descriptor.get !== undefined || descriptor.set !== undefined || descriptor.writable || descriptor.configurable || !descriptor.enumerable; }))
        throw new TypeError(`${label} fields must be frozen data properties`);
    return descriptors;
}
function recordField(value: unknown, field: string, label: string): unknown {
    if (value === null || typeof value !== "object" || Object.getPrototypeOf(value) !== Object.prototype || !Object.isFrozen(value))
        throw new TypeError(`${label} must be a frozen plain record`);
    const descriptor = Object.getOwnPropertyDescriptor(value, field);
    if (descriptor === undefined || !("value" in descriptor) || descriptor.get !== undefined || descriptor.set !== undefined)
        throw new TypeError(`${label}.${field} must be a data property`);
    return descriptor.value;
}
function denseArray(value: unknown, label: string, maximum: number): readonly unknown[] {
    if (!Array.isArray(value) || !Object.isFrozen(value) || value.length > maximum) throw new TypeError(`${label} must be a bounded frozen array`);
    const descriptors = Object.getOwnPropertyDescriptors(value) as Record<string, PropertyDescriptor>,
        keys = Reflect.ownKeys(value), expected: PropertyKey[] = [];
    for (let index = 0; index < value.length; index++) expected.push(String(index));
    expected.push("length");
    if (keys.length !== expected.length || keys.some((key, index) => key !== expected[index]))
        throw new TypeError(`${label} must contain exact dense canonical indices`);
    const output: unknown[] = [];
    for (let index = 0; index < value.length; index++) {
        const descriptor = descriptors[String(index)];
        if (descriptor === undefined || !("value" in descriptor) || descriptor.get !== undefined || descriptor.set !== undefined
            || descriptor.writable || descriptor.configurable || !descriptor.enumerable)
            throw new TypeError(`${label} indices must be frozen data properties`);
        output.push(descriptor.value);
    }
    const length = descriptors["length"];
    if (length === undefined || !("value" in length) || length.value !== value.length || length.writable || length.configurable || length.enumerable)
        throw new TypeError(`${label}.length is invalid`);
    return Object.freeze(output);
}
const compareCodeUnits = (left: string, right: string): number => left < right ? -1 : left > right ? 1 : 0;

/** Attempt 0004: descriptor-safe arrays and locale-independent final canonicalization. */
export function createSceneNavigationBakePlannerV2(digest: NavigationPlanDigest): Readonly<{
    plan(input: SceneNavigationBakeInput): Promise<SceneNavigationBakePlan>;
}> {
    if (typeof digest !== "function") throw new TypeError("digest must be a function");
    const validator = createSceneNavigationBakePlanner(() => "0".repeat(64));
    return Object.freeze({ async plan(input: SceneNavigationBakeInput): Promise<SceneNavigationBakePlan> {
        exactRecord(input, ["sceneId", "sceneRevision", "geometryHash", "physicsHash", "agentProfile", "areaCosts", "intents"], "input");
        const agentProfileValue = recordField(input, "agentProfile", "input"), areaCostsValue = recordField(input, "areaCosts", "input"),
            intentsValue = recordField(input, "intents", "input"), abilitiesValue = recordField(agentProfileValue, "abilities", "agentProfile"),
            abilities = denseArray(abilitiesValue, "agentProfile.abilities", 256);
        exactRecord(agentProfileValue, ["id", "hash", "radius", "height", "maxSlopeDegrees", "maxStepHeight", "abilities"], "agentProfile");
        let areaCosts = areaCostsValue;
        if (areaCostsValue !== null) {
            exactRecord(areaCostsValue, ["id", "revision", "hash", "costs"], "areaCosts");
            const costsValue = recordField(areaCostsValue, "costs", "areaCosts"), costRows = denseArray(costsValue, "areaCosts.costs", 4096);
            // Validate row descriptors without invoking accessors before the v1 scalar validator reads them.
            for (let index = 0; index < costRows.length; index++) {
                exactRecord(costRows[index], ["areaKey", "cost"], `areaCosts.costs[${index}]`);
                recordField(costRows[index], "areaKey", `areaCosts.costs[${index}]`);
                recordField(costRows[index], "cost", `areaCosts.costs[${index}]`);
            }
            const descriptors = Object.getOwnPropertyDescriptors(areaCostsValue);
            areaCosts = Object.freeze({ id: descriptors["id"]?.value, revision: descriptors["revision"]?.value,
                hash: descriptors["hash"]?.value, costs: costRows });
        }
        const profileDescriptors = Object.getOwnPropertyDescriptors(agentProfileValue), sourceDescriptors = Object.getOwnPropertyDescriptors(input),
            safeInput = Object.freeze({ sceneId: sourceDescriptors["sceneId"]?.value, sceneRevision: sourceDescriptors["sceneRevision"]?.value,
                geometryHash: sourceDescriptors["geometryHash"]?.value, physicsHash: sourceDescriptors["physicsHash"]?.value,
                agentProfile: Object.freeze({ id: profileDescriptors["id"]?.value, hash: profileDescriptors["hash"]?.value,
                    radius: profileDescriptors["radius"]?.value, height: profileDescriptors["height"]?.value,
                    maxSlopeDegrees: profileDescriptors["maxSlopeDegrees"]?.value, maxStepHeight: profileDescriptors["maxStepHeight"]?.value,
                    abilities }), areaCosts, intents: denseArray(intentsValue, "intents", 100_000) }) as SceneNavigationBakeInput,
            validated = await validator.plan(safeInput), agentProfile = Object.freeze({ ...validated.agentProfile,
                abilities: Object.freeze([...validated.agentProfile.abilities].sort(compareCodeUnits)) }), canonicalCosts = validated.areaCosts === null ? null
                : Object.freeze({ ...validated.areaCosts, costs: Object.freeze([...validated.areaCosts.costs]
                    .sort((left, right) => compareCodeUnits(left.areaKey, right.areaKey))) }), authoritative = Object.freeze({
                format: "AXNAVBAKEPLAN1" as const, plannerVersion: 1 as const, sceneId: validated.sceneId,
                sceneRevision: validated.sceneRevision, geometryHash: validated.geometryHash, physicsHash: validated.physicsHash,
                agentProfile, areaCosts: canonicalCosts, intents: Object.freeze([...validated.intents]
                    .sort((left, right) => compareCodeUnits(left.id, right.id))), intentCount: validated.intentCount }),
            productKey = await digest(JSON.stringify(authoritative));
        if (typeof productKey !== "string" || !HASH.test(productKey)) throw new RangeError("productKey must be a lowercase SHA-256 digest");
        return Object.freeze({ ...authoritative, productKey });
    } });
}
