import type { VisualQualityTier } from "../render/visual-quality-governor.ts";
export type EnvironmentPrecipitation = "none" | "rain" | "snow";
export interface EnvironmentProfileDefinition {
    readonly timeOfDayHours: number;
    readonly latitudeDegrees: number;
    readonly skyExposure: number;
    readonly fogDensity: number;
    readonly cloudCoverage: number;
    readonly precipitation: EnvironmentPrecipitation;
    readonly precipitationIntensity: number;
    readonly wind: readonly [
        number,
        number,
        number
    ];
    readonly fireIntensity: number;
    readonly smokeIntensity: number;
    readonly waterActivity: number;
    readonly sandActivity: number;
    readonly grassDensity: number;
}
export interface EnvironmentProfile {
    readonly closed: boolean;
}
export interface ResolvedEnvironmentTier extends EnvironmentProfileDefinition {
    readonly tier: VisualQualityTier;
    readonly particleBudget: number;
    readonly simulationScale: number;
    readonly grassCoverage: number;
    readonly cloudSampleCount: number;
    readonly windAnimationScale: number;
}
interface State {
    definition: EnvironmentProfileDefinition | null;
    closed: boolean;
}
const states = new WeakMap<EnvironmentProfile, State>();
const unit = (value: number): boolean => Number.isFinite(value) && value >= 0 && value <= 1;
const requireProfile = (profile: EnvironmentProfile): EnvironmentProfileDefinition => {
    const state = states.get(profile);
    if (state === undefined || state.closed || state.definition === null || !Object.isFrozen(profile))
        throw new TypeError("environment profile is closed or foreign");
    return state.definition;
};
/** AX-ENV-008 */
export function compileEnvironmentProfile(definition: Readonly<EnvironmentProfileDefinition>): EnvironmentProfile {
    if (typeof definition !== "object" || definition === null || !Object.isFrozen(definition)
        || !Number.isFinite(definition.timeOfDayHours) || definition.timeOfDayHours < 0 || definition.timeOfDayHours >= 24
        || !Number.isFinite(definition.latitudeDegrees) || definition.latitudeDegrees < -90 || definition.latitudeDegrees > 90
        || !Number.isFinite(definition.skyExposure) || definition.skyExposure < 0 || definition.skyExposure > 16
        || !Number.isFinite(definition.fogDensity) || definition.fogDensity < 0 || definition.fogDensity > 1
        || !unit(definition.cloudCoverage) || !["none", "rain", "snow"].includes(definition.precipitation)
        || !unit(definition.precipitationIntensity) || !Array.isArray(definition.wind) || !Object.isFrozen(definition.wind)
        || definition.wind.length !== 3 || definition.wind.some(value => !Number.isFinite(value) || Math.abs(value) > 100)
        || !unit(definition.fireIntensity) || !unit(definition.smokeIntensity) || !unit(definition.waterActivity)
        || !unit(definition.sandActivity) || !unit(definition.grassDensity))
        throw new RangeError("environment profile definition is invalid");
    const owned = Object.freeze({ ...definition, wind: Object.freeze([...definition.wind]) as readonly [
            number,
            number,
            number
        ] });
    const state: State = { definition: owned, closed: false };
    let profile: EnvironmentProfile;
    profile = Object.freeze(Object.defineProperties({}, { closed: { enumerable: true, get: () => state.closed } })) as EnvironmentProfile;
    states.set(profile, state);
    return profile;
}
/** AX-ENV-009 */
export function resolveEnvironmentTier(profile: EnvironmentProfile, tier: VisualQualityTier, reducedMotion: boolean): ResolvedEnvironmentTier {
    const source = requireProfile(profile), level = tier === "safe" ? 0 : tier === "balanced" ? 1 : tier === "showcase" ? 2 : -1;
    if (level < 0 || typeof reducedMotion !== "boolean")
        throw new RangeError("environment quality policy is invalid");
    const motion = reducedMotion ? .35 : 1, scale = [.35, .65, 1][level]!;
    return Object.freeze({ ...source, wind: source.wind, tier,
        particleBudget: Math.round(16384 * scale * motion), simulationScale: scale,
        grassCoverage: source.grassDensity * scale, cloudSampleCount: [8, 16, 32][level]!, windAnimationScale: scale * motion });
}
/** AX-ENV-010 */
export function copyEnvironmentProfileDefinition(profile: EnvironmentProfile): EnvironmentProfileDefinition {
    const source = requireProfile(profile);
    return Object.freeze({ ...source, wind: Object.freeze([...source.wind]) as readonly [
            number,
            number,
            number
        ] });
}
/** AX-ENV-011 */
export function destroyEnvironmentProfile(profile: EnvironmentProfile): void {
    const state = states.get(profile);
    if (state === undefined || !Object.isFrozen(profile))
        throw new TypeError("environment profile is foreign");
    if (state.closed)
        return;
    state.definition = null;
    state.closed = true;
}
/** AX-ENV-012 */
export function encodeEnvironmentProfileDefinition(definition: Readonly<EnvironmentProfileDefinition>): Uint8Array {
    const candidate = compileEnvironmentProfile(definition);
    try {
        const validated = copyEnvironmentProfileDefinition(candidate);
        return new TextEncoder().encode(JSON.stringify({ version: 1, profile: validated }));
    }
    finally {
        destroyEnvironmentProfile(candidate);
    }
}
/** AX-ENV-013 */
export function decodeEnvironmentProfileDefinition(bytes: Uint8Array): EnvironmentProfileDefinition {
    if (!(bytes instanceof Uint8Array) || bytes.byteLength < 2 || bytes.byteLength > 65536)
        throw new RangeError("environment profile bytes are invalid");
    let value: unknown;
    try {
        value = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
    }
    catch {
        throw new SyntaxError("environment profile encoding is invalid");
    }
    if (typeof value !== "object" || value === null || Array.isArray(value)
        || JSON.stringify(Object.keys(value)) !== '["version","profile"]'
        || (value as Record<string, unknown>)["version"] !== 1)
        throw new RangeError("environment profile envelope is invalid");
    const raw = (value as Record<string, unknown>)["profile"];
    if (typeof raw !== "object" || raw === null || Array.isArray(raw))
        throw new RangeError("environment profile payload is invalid");
    const record = raw as Record<string, unknown>, wind = record["wind"];
    const frozen = Object.freeze({ ...record, wind: Array.isArray(wind) ? Object.freeze([...wind]) : wind });
    const candidate = compileEnvironmentProfile(frozen as unknown as EnvironmentProfileDefinition);
    try {
        return copyEnvironmentProfileDefinition(candidate);
    }
    finally {
        destroyEnvironmentProfile(candidate);
    }
}
