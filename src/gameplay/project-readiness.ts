export type DemoFlowKind = "entry" | "action" | "success" | "failure";
export interface DemoCapabilityProvider {
    readonly id: string;
    readonly capability: string;
    readonly authority: string;
    readonly entityId: string | null;
}
export interface DemoEntityRecord {
    readonly id: string;
    readonly componentTypes: readonly string[];
}
export interface DemoInputActionRecord {
    readonly id: string;
    readonly bindings: readonly string[];
}
export interface DemoFlowNodeRecord {
    readonly id: string;
    readonly kind: DemoFlowKind;
    readonly next: readonly string[];
}
export interface DemoProjectManifest {
    readonly id: string;
    readonly title: string;
    readonly providers: readonly DemoCapabilityProvider[];
    readonly entities: readonly DemoEntityRecord[];
    readonly inputActions: readonly DemoInputActionRecord[];
    readonly flowNodes: readonly DemoFlowNodeRecord[];
}
export interface DemoReadinessRequirements {
    readonly requiredCapabilities: readonly string[];
    readonly requiredComponentTypes: readonly string[];
    readonly requiredInputActions: readonly string[];
    readonly requireSuccessPath: boolean;
    readonly requireFailurePath: boolean;
}
export type DemoReadinessFindingCode
= "missing-capability" | "missing-component" | "missing-failure-path" | "missing-input" | "missing-success-path" | "trigger-cycle";
export interface DemoReadinessFinding {
    readonly code: DemoReadinessFindingCode;
    readonly sourceKind: "project" | "requirement";
    readonly sourceId: string | null;
    readonly source: Readonly<{
        domain: "assets" | "game" | "world";
        objectId: string | null;
        property: string;
        focusActionId: string;
        fixActionId: string;
    }>;
    readonly message: string;
}
export interface DemoReadinessReport {
    readonly ready: boolean;
    readonly findings: readonly DemoReadinessFinding[];
    readonly reachableFlowNodeCount: number;
}
const ID = /^[0-9a-f]{32}$/u;
const NAME = /^[a-z0-9]+(?:[.-][a-z0-9]+)*$/u;
function exactRecord(value: unknown, keys: readonly string[]): value is Record<string, unknown> {
    if (typeof value !== "object" || value === null || Array.isArray(value) || !Object.isFrozen(value))
        return false;
    const own = Reflect.ownKeys(value);
    return own.length === keys.length && own.every(key => typeof key === "string" && keys.includes(key))
        && keys.every(key => {
            const descriptor = Object.getOwnPropertyDescriptor(value, key);
            return descriptor !== undefined && "value" in descriptor && descriptor.enumerable;
        });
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
function validName(value: unknown): value is string {
    return typeof value === "string" && value.length <= 96 && value === value.normalize("NFC") && NAME.test(value);
}
function validId(value: unknown): value is string {
    return typeof value === "string" && ID.test(value);
}
function requireCanonicalStrings(value: unknown, minimum: number, maximum: number, kind: "id" | "name"): readonly string[] {
    if (!exactArray(value, minimum, maximum))
        throw new RangeError("readiness collection capacity or ownership is invalid");
    let previous = "";
    for (const item of value) {
        if (typeof item !== "string" || !(kind === "id" ? validId(item) : validName(item)) || item <= previous)
            throw new TypeError("readiness collection is not canonical");
        previous = item;
    }
    return value as readonly string[];
}
function validateManifest(value: DemoProjectManifest): void {
    if (!exactRecord(value, ["id", "title", "providers", "entities", "inputActions", "flowNodes"]) || !validId(value.id)
        || typeof value.title !== "string" || value.title !== value.title.normalize("NFC")
        || [...value.title].length < 1 || [...value.title].length > 128)
        throw new TypeError("demo project manifest is invalid");
    if (!exactArray(value.providers, 1, 4096) || !exactArray(value.entities, 1, 65535)
        || !exactArray(value.inputActions, 0, 1024) || !exactArray(value.flowNodes, 1, 16384))
        throw new RangeError("demo project manifest capacity or ownership is invalid");
    const entityIds = new Set<string>();
    let previous = "";
    for (const entity of value.entities) {
        if (!exactRecord(entity, ["id", "componentTypes"]) || !validId(entity.id) || entity.id <= previous)
            throw new TypeError("demo entity is invalid or non-canonical");
        requireCanonicalStrings(entity.componentTypes, 1, 256, "name");
        previous = entity.id;
        entityIds.add(entity.id);
    }
    previous = "";
    for (const provider of value.providers) {
        if (!exactRecord(provider, ["id", "capability", "authority", "entityId"]) || !validId(provider.id)
            || provider.id <= previous || !validName(provider.capability) || !validName(provider.authority)
            || provider.entityId !== null && (!validId(provider.entityId) || !entityIds.has(provider.entityId)))
            throw new TypeError("demo capability provider is invalid or non-canonical");
        previous = provider.id;
    }
    previous = "";
    for (const action of value.inputActions) {
        if (!exactRecord(action, ["id", "bindings"]) || !validName(action.id) || action.id <= previous)
            throw new TypeError("demo input action is invalid or non-canonical");
        requireCanonicalStrings(action.bindings, 1, 32, "name");
        previous = action.id;
    }
    const flowIds = new Set<string>();
    let entryCount = 0;
    previous = "";
    for (const node of value.flowNodes) {
        if (!exactRecord(node, ["id", "kind", "next"]) || !validId(node.id) || node.id <= previous
            || node.kind !== "entry" && node.kind !== "action" && node.kind !== "success" && node.kind !== "failure")
            throw new TypeError("demo flow node is invalid or non-canonical");
        requireCanonicalStrings(node.next, 0, 256, "id");
        previous = node.id;
        flowIds.add(node.id);
        if (node.kind === "entry")
            entryCount += 1;
    }
    if (entryCount !== 1)
        throw new TypeError("demo flow requires exactly one entry");
    for (const node of value.flowNodes)
        for (const next of node.next)
            if (!flowIds.has(next))
                throw new TypeError("demo flow contains a dangling edge");
}
function validateRequirements(value: DemoReadinessRequirements): void {
    if (!exactRecord(value, ["requiredCapabilities", "requiredComponentTypes", "requiredInputActions",
        "requireSuccessPath", "requireFailurePath"]) || typeof value.requireSuccessPath !== "boolean"
        || typeof value.requireFailurePath !== "boolean")
        throw new TypeError("demo readiness requirements are invalid");
    requireCanonicalStrings(value.requiredCapabilities, 0, 4096, "name");
    requireCanonicalStrings(value.requiredComponentTypes, 0, 4096, "name");
    requireCanonicalStrings(value.requiredInputActions, 0, 4096, "name");
}
function finding(code: DemoReadinessFindingCode, sourceId: string | null, message: string): DemoReadinessFinding {
    const domain = code === "missing-component" ? "world" : code === "missing-capability" ? "assets" : "game";
    const property = code === "missing-component" ? "componentTypes" : code === "missing-capability" ? "providers"
        : code === "missing-input" ? "inputActions" : "flowNodes", action = `workspace.${domain}`;
    return Object.freeze({ code, sourceKind: sourceId === null ? "project" : "requirement", sourceId,
        source: Object.freeze({ domain, objectId: sourceId, property, focusActionId: action, fixActionId: action }), message });
}
/** AX-RDY-001 */
export function assessDemoProjectReadiness(manifest: DemoProjectManifest, requirements: DemoReadinessRequirements): DemoReadinessReport {
    validateManifest(manifest);
    validateRequirements(requirements);
    const capabilities = new Set(manifest.providers.map(provider => provider.capability));
    const components = new Set(manifest.entities.flatMap(entity => entity.componentTypes));
    const actions = new Set(manifest.inputActions.map(action => action.id));
    const findings: DemoReadinessFinding[] = [];
    for (const required of requirements.requiredCapabilities)
        if (!capabilities.has(required))
            findings.push(finding("missing-capability", required, `Missing capability: ${required}`));
    for (const required of requirements.requiredComponentTypes)
        if (!components.has(required))
            findings.push(finding("missing-component", required, `Missing component type: ${required}`));
    for (const required of requirements.requiredInputActions)
        if (!actions.has(required))
            findings.push(finding("missing-input", required, `Missing input action: ${required}`));
    const byId = new Map(manifest.flowNodes.map(node => [node.id, node]));
    const entry = manifest.flowNodes.find(node => node.kind === "entry")!;
    const queue = [entry.id], reached = new Set<string>(queue);
    for (let cursor = 0; cursor < queue.length; cursor += 1)
        for (const next of byId.get(queue[cursor]!)!.next)
            if (!reached.has(next)) {
                reached.add(next);
                queue.push(next);
            }
    const reachableKinds = new Set(queue.map(id => byId.get(id)!.kind));
    const visiting = new Set<string>(), visited = new Set<string>();
    let cycleId: string | null = null;
    const visit = (id: string): void => {
        if (cycleId !== null || visited.has(id))
            return;
        if (visiting.has(id)) {
            cycleId = id;
            return;
        }
        visiting.add(id);
        for (const next of byId.get(id)!.next)
            visit(next);
        visiting.delete(id);
        visited.add(id);
    };
    visit(entry.id);
    if (cycleId !== null)
        findings.push(finding("trigger-cycle", cycleId, `Flow cycle reaches node: ${cycleId}`));
    if (requirements.requireSuccessPath && !reachableKinds.has("success"))
        findings.push(finding("missing-success-path", null, "No reachable success outcome"));
    if (requirements.requireFailurePath && !reachableKinds.has("failure"))
        findings.push(finding("missing-failure-path", null, "No reachable failure outcome"));
    findings.sort((left, right) => left.code.localeCompare(right.code)
        || (left.sourceId ?? "").localeCompare(right.sourceId ?? "") || left.message.localeCompare(right.message));
    return Object.freeze({ ready: findings.length === 0, findings: Object.freeze(findings), reachableFlowNodeCount: reached.size });
}
