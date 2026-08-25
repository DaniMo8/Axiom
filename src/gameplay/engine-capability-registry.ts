import { assessDemoProjectReadiness, type DemoProjectManifest } from "./project-readiness.ts";
export interface EngineCapabilityDescriptor {
    readonly id: string;
    readonly minimumApiVersion: number;
    readonly maximumApiVersion: number;
}
export interface EngineCapabilityAuthorityDescriptor {
    readonly authority: string;
    readonly apiVersion: number;
    readonly capabilities: readonly EngineCapabilityDescriptor[];
}
export interface EngineCapabilityRegistry {
    readonly closed: boolean;
}
export type CapabilityResolutionFindingCode = "unknown-authority" | "unsupported-capability" | "incompatible-authority-version";
export interface CapabilityResolutionFinding {
    readonly code: CapabilityResolutionFindingCode;
    readonly providerId: string;
    readonly authority: string;
    readonly capability: string;
    readonly message: string;
}
export interface CapabilityResolutionReport {
    readonly ready: boolean;
    readonly resolvedProviderCount: number;
    readonly findings: readonly CapabilityResolutionFinding[];
}
interface AuthorityState {
    readonly apiVersion: number;
    readonly capabilities: ReadonlyMap<string, EngineCapabilityDescriptor>;
}
interface RegistryState {
    authorities: Map<string, AuthorityState>;
    closed: boolean;
}
const states = new WeakMap<EngineCapabilityRegistry, RegistryState>();
const name = /^[a-z0-9]+(?:[.-][a-z0-9]+)*$/u;
const neutralRequirements = Object.freeze({ requiredCapabilities: Object.freeze([]), requiredComponentTypes: Object.freeze([]),
    requiredInputActions: Object.freeze([]), requireSuccessPath: false, requireFailurePath: false });
function exact(value: unknown, keys: readonly string[]): boolean {
    if (typeof value !== "object" || value === null || Array.isArray(value) || !Object.isFrozen(value))
        return false;
    const own = Reflect.ownKeys(value);
    return own.length === keys.length && own.every(key => typeof key === "string" && keys.includes(key));
}
function requireRegistry(registry: EngineCapabilityRegistry): RegistryState {
    const state = states.get(registry);
    if (state === undefined || !Object.isFrozen(registry) || state.closed)
        throw new TypeError("Engine capability registry is closed or foreign");
    return state;
}
function canonicalName(value: unknown): value is string {
    return typeof value === "string" && value.length <= 96 && value === value.normalize("NFC") && name.test(value);
}
function exactArray(value: unknown, minimum: number, maximum: number): value is readonly unknown[] {
    if (!Array.isArray(value) || !Object.isFrozen(value) || value.length < minimum || value.length > maximum
        || Reflect.ownKeys(value).length !== value.length + 1)
        return false;
    for (let index = 0; index < value.length; index += 1)
        if (!Object.prototype.hasOwnProperty.call(value, index))
            return false;
    return true;
}
/** AX-RDY-002 */
export function createEngineCapabilityRegistry(descriptors: readonly EngineCapabilityAuthorityDescriptor[]): EngineCapabilityRegistry {
    if (!exactArray(descriptors, 1, 256))
        throw new RangeError("Engine capability authority collection is invalid");
    const authorities = new Map<string, AuthorityState>();
    let previousAuthority = "";
    for (const descriptor of descriptors) {
        if (!exact(descriptor, ["authority", "apiVersion", "capabilities"]) || !canonicalName(descriptor.authority)
            || descriptor.authority <= previousAuthority || typeof descriptor.apiVersion !== "number" || !Number.isInteger(descriptor.apiVersion)
            || descriptor.apiVersion < 1 || descriptor.apiVersion > 65535 || !exactArray(descriptor.capabilities, 1, 4096))
            throw new RangeError("Engine capability authority descriptor is invalid");
        const capabilities = new Map<string, EngineCapabilityDescriptor>();
        let previousCapability = "";
        for (const capability of descriptor.capabilities) {
            if (!exact(capability, ["id", "minimumApiVersion", "maximumApiVersion"]) || !canonicalName(capability.id)
                || capability.id <= previousCapability || typeof capability.minimumApiVersion !== "number"
                || typeof capability.maximumApiVersion !== "number" || !Number.isInteger(capability.minimumApiVersion)
                || !Number.isInteger(capability.maximumApiVersion) || capability.minimumApiVersion < 1
                || capability.maximumApiVersion > 65535 || capability.minimumApiVersion > capability.maximumApiVersion)
                throw new RangeError("Engine capability descriptor is invalid");
            capabilities.set(capability.id, Object.freeze({ id: capability.id, minimumApiVersion: capability.minimumApiVersion,
                maximumApiVersion: capability.maximumApiVersion }));
            previousCapability = capability.id;
        }
        authorities.set(descriptor.authority, Object.freeze({ apiVersion: descriptor.apiVersion, capabilities }));
        previousAuthority = descriptor.authority;
    }
    const state: RegistryState = { authorities, closed: false };
    const facade = Object.freeze(Object.defineProperty({}, "closed", { enumerable: true, get: () => state.closed })) as EngineCapabilityRegistry;
    states.set(facade, state);
    return facade;
}
/** AX-RDY-003 */
export function resolveDemoCapabilityProviders(registry: EngineCapabilityRegistry, manifest: DemoProjectManifest): CapabilityResolutionReport {
    const state = requireRegistry(registry);
    void assessDemoProjectReadiness(manifest, neutralRequirements);
    const findings: CapabilityResolutionFinding[] = [];
    let resolvedProviderCount = 0, previousId = "";
    for (const provider of manifest.providers) {
        if (!exact(provider, ["id", "capability", "authority", "entityId"]) || typeof provider.id !== "string"
            || provider.id <= previousId || !canonicalName(provider.capability) || !canonicalName(provider.authority))
            throw new TypeError("Demo capability provider is invalid or non-canonical");
        previousId = provider.id;
        const authority = state.authorities.get(provider.authority), capability = authority?.capabilities.get(provider.capability);
        let code: CapabilityResolutionFindingCode | null = null;
        if (authority === undefined)
            code = "unknown-authority";
        else if (capability === undefined)
            code = "unsupported-capability";
        else if (authority.apiVersion < capability.minimumApiVersion || authority.apiVersion > capability.maximumApiVersion)
            code = "incompatible-authority-version";
        if (code === null)
            resolvedProviderCount += 1;
        else
            findings.push(Object.freeze({ code, providerId: provider.id, authority: provider.authority, capability: provider.capability,
                message: `${provider.authority} cannot provide ${provider.capability}: ${code}` }));
    }
    findings.sort((left, right) => left.providerId.localeCompare(right.providerId) || left.code.localeCompare(right.code));
    return Object.freeze({ ready: findings.length === 0, resolvedProviderCount, findings: Object.freeze(findings) });
}
/** AX-RDY-004 */
export function destroyEngineCapabilityRegistry(registry: EngineCapabilityRegistry): void {
    const state = states.get(registry);
    if (state === undefined || !Object.isFrozen(registry))
        throw new TypeError("Engine capability registry is foreign");
    if (state.closed)
        return;
    state.authorities.clear();
    state.closed = true;
}
/** AX-RDY-005 */
export function replaceEngineCapabilityRegistry(registry: EngineCapabilityRegistry, descriptors: readonly EngineCapabilityAuthorityDescriptor[]): void {
    const state = requireRegistry(registry), candidate = createEngineCapabilityRegistry(descriptors), source = requireRegistry(candidate);
    state.authorities = new Map(source.authorities);
    destroyEngineCapabilityRegistry(candidate);
}
