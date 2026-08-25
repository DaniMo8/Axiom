export type SceneLightKind = "directional" | "point" | "spot" | "emissive" | "environment";
export type SceneLightUnit = "lux" | "lumen" | "nit" | "ev";
export type SceneLightShadow = "none" | "static" | "dynamic";
export interface SceneLightDefinition {
    readonly id: string;
    readonly kind: SceneLightKind;
    readonly intensity: number;
    readonly unit: SceneLightUnit;
    readonly colorTemperatureKelvin: number;
    readonly rangeMetres: number;
    readonly outerConeDegrees: number;
    readonly shadow: SceneLightShadow;
    readonly enabled: boolean;
}
export interface SceneLightSet {
    readonly count: number;
    readonly closed: boolean;
}
interface State {
    records: readonly SceneLightDefinition[];
    budget: number;
    closed: boolean;
}
const states = new WeakMap<SceneLightSet, State>(), idPattern = /^[a-z][a-z0-9._-]{0,63}$/u;
const requiredUnit: Readonly<Record<SceneLightKind, SceneLightUnit>> = Object.freeze({ directional: "lux", point: "lumen",
    spot: "lumen", emissive: "nit", environment: "ev" });
const requireLights = (owner: SceneLightSet): State => {
    const state = states.get(owner);
    if (state === undefined || state.closed || !Object.isFrozen(owner))
        throw new TypeError("scene light set is closed or foreign");
    return state;
};
/** AX-LGT-003 */
export function compileSceneLightSet(definitions: readonly Readonly<SceneLightDefinition>[], budget: number): SceneLightSet {
    if (!Array.isArray(definitions) || !Object.isFrozen(definitions) || definitions.length > 256
        || !Number.isInteger(budget) || budget < 1 || budget > 4096)
        throw new RangeError("scene light set input is invalid");
    const ids = new Set<string>(), records: SceneLightDefinition[] = [];
    for (const source of definitions) {
        if (!Object.isFrozen(source) || !idPattern.test(source.id) || ids.has(source.id)
            || !["directional", "point", "spot", "emissive", "environment"].includes(source.kind)
            || requiredUnit[source.kind as SceneLightKind] !== source.unit
            || !Number.isFinite(source.intensity) || source.intensity < 0 || source.intensity > 10000000
            || !Number.isFinite(source.colorTemperatureKelvin) || source.colorTemperatureKelvin < 1000 || source.colorTemperatureKelvin > 20000
            || !Number.isFinite(source.rangeMetres) || source.rangeMetres < 0 || source.rangeMetres > 1000000
            || (source.kind === "point" || source.kind === "spot") !== (source.rangeMetres > 0)
            || !Number.isFinite(source.outerConeDegrees) || source.outerConeDegrees < 0 || source.outerConeDegrees > 89
            || (source.kind === "spot") !== (source.outerConeDegrees > 0)
            || !["none", "static", "dynamic"].includes(source.shadow) || typeof source.enabled !== "boolean")
            throw new RangeError("scene light definition is invalid");
        ids.add(source.id);
        records.push(Object.freeze({ ...source }));
    }
    const state: State = { records: Object.freeze(records), budget, closed: false };
    let owner: SceneLightSet;
    owner = Object.freeze(Object.defineProperties({}, { count: { enumerable: true, get: () => state.closed ? 0 : state.records.length },
        closed: { enumerable: true, get: () => state.closed } })) as SceneLightSet;
    states.set(owner, state);
    return owner;
}
/** AX-LGT-004 */
export function writeSceneLightDebugRecords(owner: SceneLightSet, output: Float32Array): number {
    const state = requireLights(owner);
    if (!(output instanceof Float32Array) || output.length < state.records.length * 8)
        throw new RangeError("scene light debug output is invalid");
    const kinds: SceneLightKind[] = ["directional", "point", "spot", "emissive", "environment"];
    for (let index = 0; index < state.records.length; index += 1) {
        const light = state.records[index]!, offset = index * 8;
        output.set([kinds.indexOf(light.kind), light.intensity, light.rangeMetres, light.outerConeDegrees,
            light.colorTemperatureKelvin, light.shadow === "none" ? 0 : light.shadow === "static" ? 1 : 2,
            light.enabled ? 1 : 0, light.enabled ? 1 + (light.shadow === "dynamic" ? 4 : light.shadow === "static" ? 2 : 0) : 0], offset);
    }
    return state.records.length;
}
/** AX-LGT-005 */
export function readSceneLightBudget(owner: SceneLightSet) {
    const state = requireLights(owner);
    let enabledCount = 0, shadowCount = 0, cost = 0;
    for (const light of state.records)
        if (light.enabled) {
            enabledCount += 1;
            if (light.shadow !== "none")
                shadowCount += 1;
            cost += 1 + (light.shadow === "dynamic" ? 4 : light.shadow === "static" ? 2 : 0);
        }
    return Object.freeze({ lightCount: state.records.length, enabledCount, shadowCount, cost, budget: state.budget, overBudget: cost > state.budget });
}
/** AX-LGT-006 */
export function destroySceneLightSet(owner: SceneLightSet): void {
    const state = states.get(owner);
    if (state === undefined || !Object.isFrozen(owner))
        throw new TypeError("scene light set is foreign");
    if (state.closed)
        return;
    state.records = Object.freeze([]);
    state.closed = true;
}
export interface SceneLightPlacement {
    readonly id: string;
    readonly position: readonly [
        number,
        number,
        number
    ];
    readonly direction: readonly [
        number,
        number,
        number
    ];
}
/** AX-LGT-007 */
export function writeBoundedSceneLightBinding(owner: SceneLightSet, placements: readonly Readonly<SceneLightPlacement>[], pointOutput: Float32Array): Readonly<{
    pointCount: number;
    droppedCount: number;
    directionalIntensity: number;
    direction: readonly [
        number,
        number,
        number
    ];
    spotCount: number;
    emissiveIntensity: number;
    environmentExposure: number;
}> {
    const state = requireLights(owner);
    if (!Array.isArray(placements) || !Object.isFrozen(placements) || !(pointOutput instanceof Float32Array) || pointOutput.length !== 24)
        throw new RangeError("scene light renderer binding input is invalid");
    const placementById = new Map<string, SceneLightPlacement>();
    for (const placement of placements) {
        if (!Object.isFrozen(placement) || !idPattern.test(placement.id) || placementById.has(placement.id)
            || !Array.isArray(placement.position) || !Object.isFrozen(placement.position) || placement.position.length !== 3
            || !placement.position.every((value: number) => Number.isFinite(value) && Math.abs(value) <= 1000000)
            || !Array.isArray(placement.direction) || !Object.isFrozen(placement.direction) || placement.direction.length !== 3
            || !placement.direction.every((value: number) => Number.isFinite(value) && Math.abs(value) <= 1))
            throw new RangeError("scene light placement is invalid");
        placementById.set(placement.id, placement);
    }
    pointOutput.fill(0);
    let pointCount = 0, spotCount = 0, droppedCount = 0, directionalIntensity = 0, emissiveIntensity = 0, environmentExposure = 1;
    let direction: readonly [
        number,
        number,
        number
    ] = Object.freeze([0, -1, 0]);
    for (const light of state.records) {
        if (!light.enabled)
            continue;
        const placement = placementById.get(light.id);
        if (placement === undefined) {
            droppedCount += 1;
            continue;
        }
        if (light.kind === "directional" && directionalIntensity === 0) {
            directionalIntensity = Math.min(16, light.intensity / 100000 * 3);
            direction = Object.freeze([...placement.direction]) as readonly [
                number,
                number,
                number
            ];
            continue;
        }
        if (light.kind === "environment") {
            environmentExposure = 2 ** light.intensity;
            continue;
        }
        if (light.kind === "emissive") {
            emissiveIntensity += light.intensity;
            continue;
        }
        if (light.kind !== "point" && light.kind !== "spot" || pointCount === 3) {
            droppedCount += 1;
            continue;
        }
        const offset = pointCount * 4, colorOffset = 12 + offset, warmth = Math.max(0, Math.min(1, (6500 - light.colorTemperatureKelvin) / 5500));
        pointOutput.set(placement.position, offset);
        pointOutput[offset + 3] = light.rangeMetres;
        pointOutput[colorOffset] = 1;
        pointOutput[colorOffset + 1] = 1 - warmth * .35;
        pointOutput[colorOffset + 2] = 1 - warmth * .7;
        pointOutput[colorOffset + 3] = light.intensity / (4 * Math.PI);
        if (light.kind === "spot") {
            pointOutput[offset + 3] = pointOutput[offset + 3]! * Math.cos(light.outerConeDegrees * Math.PI / 180);
            spotCount += 1;
        }
        pointCount += 1;
    }
    return Object.freeze({ pointCount, droppedCount, directionalIntensity, direction, spotCount, emissiveIntensity, environmentExposure });
}
/** AX-LGT-008 */
export function copySceneLightDefinitions(owner: SceneLightSet): readonly SceneLightDefinition[] {
    return Object.freeze(requireLights(owner).records.map(light => Object.freeze({ ...light })));
}
/** AX-LGT-009 */
export function encodeSceneLightDefinitions(definitions: readonly Readonly<SceneLightDefinition>[]): Uint8Array {
    const candidate = compileSceneLightSet(definitions, 4096);
    try {
        return new TextEncoder().encode(JSON.stringify({ version: 1, lights: copySceneLightDefinitions(candidate) }));
    }
    finally {
        destroySceneLightSet(candidate);
    }
}
/** AX-LGT-010 */
export function decodeSceneLightDefinitions(bytes: Uint8Array): readonly SceneLightDefinition[] {
    if (!(bytes instanceof Uint8Array) || bytes.byteLength < 2 || bytes.byteLength > 1048576)
        throw new RangeError("scene light bytes are invalid");
    let value: unknown;
    try {
        value = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
    }
    catch {
        throw new SyntaxError("scene light encoding is invalid");
    }
    if (typeof value !== "object" || value === null || Array.isArray(value)
        || JSON.stringify(Object.keys(value)) !== '["version","lights"]' || (value as Record<string, unknown>)["version"] !== 1)
        throw new RangeError("scene light envelope is invalid");
    const raw = (value as Record<string, unknown>)["lights"];
    if (!Array.isArray(raw))
        throw new RangeError("scene light payload is invalid");
    const decoded = Object.freeze(raw.map(light => Object.freeze({ ...(light as Record<string, unknown>) })));
    const definitions = (decoded as unknown) as readonly SceneLightDefinition[];
    const candidate = compileSceneLightSet(definitions, 4096);
    try {
        return copySceneLightDefinitions(candidate);
    }
    finally {
        destroySceneLightSet(candidate);
    }
}
