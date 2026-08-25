import { compileEnvironmentProfile, copyEnvironmentProfileDefinition,
destroyEnvironmentProfile, resolveEnvironmentTier, type ResolvedEnvironmentTier } from "../environment/environment-authoring-profile.ts";
import type { EnvironmentProfileDefinition } from "../environment/environment-authoring-profile.ts";
import type { VisualQualityTier } from "../render/visual-quality-governor.ts";
export interface EnvironmentProfileUi {
    readonly closed: boolean;
}
interface State {
    ports: Map<string, HTMLElement>;
    apply: EventListener;
    profile: ReturnType<typeof compileEnvironmentProfile> | null;
    closed: boolean;
}
const states = new WeakMap<EnvironmentProfileUi, State>();
/** AX-APP-213 */
export function initializeEnvironmentProfileUi(root:
Document, tier: () => VisualQualityTier, publish: (profile: ResolvedEnvironmentTier) => void): EnvironmentProfileUi {
    if (typeof tier !== "function" || typeof publish !== "function")
        throw new TypeError("environment profile callbacks are invalid");
    const names = ["time", "exposure", "fog", "clouds", "precipitation", "intensity", "wind-x", "wind-z",
        "fire", "smoke", "water", "sand", "grass", "apply", "status"];
    const ports = new Map(names.map(name => [name, root.getElementById(`environment-profile-${name}`)!]));
    if ([...ports.values()].some(port => !(port instanceof HTMLElement)))
        throw new Error("environment profile ports are invalid");
    const state = {} as State;
    let facade: EnvironmentProfileUi;
    state.ports = ports;
    state.profile = null;
    state.closed = false;
    const number = (name: string) => (ports.get(name) as HTMLInputElement).valueAsNumber;
    state.apply = (() => {
        try {
            const candidate = compileEnvironmentProfile(Object.freeze({ timeOfDayHours: number("time"),
                latitudeDegrees: 0, skyExposure: number("exposure"), fogDensity: number("fog"), cloudCoverage: number("clouds"),
                precipitation: (ports.get("precipitation") as HTMLSelectElement).value as "none" | "rain" | "snow",
                precipitationIntensity: number("intensity"),
                wind: Object.freeze([number("wind-x"), 0, number("wind-z")] as const),
                fireIntensity: number("fire"), smokeIntensity: number("smoke"), waterActivity: number("water"),
                sandActivity: number("sand"), grassDensity: number("grass") }));
            const resolved = resolveEnvironmentTier(candidate, tier(), matchMedia("(prefers-reduced-motion: reduce)").matches);
            publish(resolved);
            const prior = state.profile;
            state.profile = candidate;
            if (prior !== null)
                destroyEnvironmentProfile(prior);
            (ports.get("status") as HTMLOutputElement).textContent = `${resolved.tier} · ${resolved.particleBudget} particles · `
                + `${resolved.cloudSampleCount} cloud samples`;
        }
        catch (error) {
            (ports.get("status") as HTMLOutputElement).textContent = error instanceof Error
                ? error.message : "Environment profile failed";
        }
    }) as EventListener;
    ports.get("apply")!.addEventListener("click", state.apply);
    facade = Object.freeze(Object.defineProperties({}, {
        closed: { enumerable: true, get: () => state.closed }
    })) as EnvironmentProfileUi;
    states.set(facade, state);
    return facade;
}
/** AX-APP-214 */
export function destroyEnvironmentProfileUi(ui: EnvironmentProfileUi): void {
    const state = states.get(ui);
    if (state === undefined || !Object.isFrozen(ui))
        throw new TypeError("environment profile UI is foreign");
    if (state.closed)
        return;
    state.ports.get("apply")!.removeEventListener("click", state.apply);
    if (state.profile !== null)
        destroyEnvironmentProfile(state.profile);
    state.ports.clear();
    state.profile = null;
    state.closed = true;
}
/** AX-APP-215 */
export function readEnvironmentProfileUiDefinition(ui: EnvironmentProfileUi): EnvironmentProfileDefinition {
    const state = states.get(ui);
    if (state === undefined || state.closed)
        throw new TypeError("environment profile UI is closed or foreign");
    const number = (name: string) => (state.ports.get(name) as HTMLInputElement).valueAsNumber;
    const candidate = compileEnvironmentProfile(Object.freeze({ timeOfDayHours: number("time"), latitudeDegrees: 0,
        skyExposure: number("exposure"), fogDensity: number("fog"), cloudCoverage: number("clouds"),
        precipitation: (state.ports.get("precipitation") as HTMLSelectElement).value as "none" | "rain" | "snow",
        precipitationIntensity: number("intensity"), wind: Object.freeze([number("wind-x"), 0, number("wind-z")] as const),
        fireIntensity: number("fire"), smokeIntensity: number("smoke"), waterActivity: number("water"),
        sandActivity: number("sand"), grassDensity: number("grass") }));
    try {
        return copyEnvironmentProfileDefinition(candidate);
    }
    finally {
        destroyEnvironmentProfile(candidate);
    }
}
/** AX-APP-216 */
export function replaceEnvironmentProfileUiDefinition(ui: EnvironmentProfileUi, definition: EnvironmentProfileDefinition): void {
    const state = states.get(ui);
    if (state === undefined || state.closed)
        throw new TypeError("environment profile UI is closed or foreign");
    const candidate = compileEnvironmentProfile(definition);
    destroyEnvironmentProfile(candidate);
    const set = (name: string, value: number | string) => { (state.ports.get(name) as HTMLInputElement).value = String(value); };
    set("time", definition.timeOfDayHours);
    set("exposure", definition.skyExposure);
    set("fog", definition.fogDensity);
    set("clouds", definition.cloudCoverage);
    set("precipitation", definition.precipitation);
    set("intensity", definition.precipitationIntensity);
    set("wind-x", definition.wind[0]);
    set("wind-z", definition.wind[2]);
    set("fire", definition.fireIntensity);
    set("smoke", definition.smokeIntensity);
    set("water", definition.waterActivity);
    set("sand", definition.sandActivity);
    set("grass", definition.grassDensity);
}
