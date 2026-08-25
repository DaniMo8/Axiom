import { resolveDemoCapabilityProviders, type CapabilityResolutionReport, type EngineCapabilityRegistry } from "../gameplay/engine-capability-registry.ts";
import { assessDemoProjectReadiness,
type DemoProjectManifest, type DemoReadinessReport, type DemoReadinessRequirements } from "../gameplay/project-readiness.ts";
import type { SceneComponentRecord } from "../world/component-schema-registry.ts";
import { readWorldSceneSessionDocument, replaceWorldSceneSessionDocument, type WorldSceneSession } from "../world/world-scene-session.ts";
import type { WorldSceneDocument } from "../world/world-scene-document.ts";
export interface ProjectTemplateDescriptor {
    readonly id: string;
    readonly title: string;
    readonly summary: string;
    readonly manifest: DemoProjectManifest;
    readonly requirements: DemoReadinessRequirements;
    readonly play: Readonly<{
        readonly startFlowNodeId: string;
    }>;
}
export interface ProjectTemplateCandidate {
    readonly ready: boolean;
    readonly id: string;
    readonly title: string;
    readonly summary: string;
    readonly preview: Readonly<{
        readonly entityCount: number;
        readonly componentTypeCount: number;
        readonly inputActionCount: number;
        readonly providerCount: number;
        readonly flowNodeCount: number;
    }>;
    readonly readiness: DemoReadinessReport;
    readonly capabilities: CapabilityResolutionReport;
    readonly play: Readonly<{
        readonly manifestId: string;
        readonly startFlowNodeId: string;
    }>;
}
const NAME = /^[a-z0-9]+(?:[.-][a-z0-9]+)*$/u, ID = /^[0-9a-f]{32}$/u;
function exact(value: unknown, keys: readonly string[]): value is Record<string, unknown> {
    return typeof value === "object" && value !== null && !Array.isArray(value) && Object.isFrozen(value)
        && Reflect.ownKeys(value).length === keys.length && Reflect.ownKeys(value).every(key => typeof key === "string" && keys.includes(key));
}
function validText(value: unknown, maximum: number): value is string {
    return typeof value === "string" && value === value.normalize("NFC") && [...value].length >= 1 && [...value].length <= maximum
        && !/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/u.test(value);
}
/** AX-TPL-001 */
export function composeProjectTemplateCandidate(registry: EngineCapabilityRegistry, template: ProjectTemplateDescriptor): ProjectTemplateCandidate {
    if (!exact(template, ["id", "title", "summary", "manifest", "requirements", "play"])
        || typeof template.id !== "string" || template.id.length > 96 || !NAME.test(template.id) || !validText(template.title, 128)
        || !validText(template.summary, 512) || !exact(template.play, ["startFlowNodeId"])
        || typeof template.play.startFlowNodeId !== "string" || !ID.test(template.play.startFlowNodeId))
        throw new TypeError("project template descriptor is invalid");
    const readiness = assessDemoProjectReadiness(template.manifest, template.requirements), capabilities
    = resolveDemoCapabilityProviders(registry, template.manifest), entry = template.manifest.flowNodes.find(node => node.kind === "entry");
    if (entry?.id !== template.play.startFlowNodeId)
        throw new RangeError("project template play entry is invalid");
    const componentTypes = new Set(template.manifest.entities.flatMap(entity => entity.componentTypes)), preview = Object.freeze({
        entityCount: template.manifest.entities.length, componentTypeCount: componentTypes.size,
        inputActionCount: template.manifest.inputActions.length, providerCount: template.manifest.providers.length,
        flowNodeCount: template.manifest.flowNodes.length,
    }), play = Object.freeze({ manifestId: template.manifest.id, startFlowNodeId: entry.id });
    return Object.freeze({ ready: readiness.ready && capabilities.ready, id: template.id, title: template.title,
        summary: template.summary, preview, readiness, capabilities, play });
}
function templateUuid(id: string): string {
    return `${id.slice(0, 8)}-${id.slice(8, 12)}-4${id.slice(13, 16)}-8${id.slice(17, 20)}-${id.slice(20)}`;
}
/** AX-TPL-002 */
export function materializeProjectTemplateWorld(session:
WorldSceneSession, template: ProjectTemplateDescriptor, identity: SceneComponentRecord, transform: SceneComponentRecord): WorldSceneDocument {
    if (!exact(template, ["id", "title", "summary", "manifest", "requirements", "play"])
        || !exact(identity, ["kind", "version", "payload"]) || identity.kind !== "world.identity"
        || !exact(transform, ["kind", "version", "payload"]) || transform.kind !== "world.transform")
        throw new TypeError("project template materialization input is invalid");
    void assessDemoProjectReadiness(template.manifest, template.requirements);
    const current = readWorldSceneSessionDocument(session);
    if (current.revision === Number.MAX_SAFE_INTEGER)
        throw new RangeError("project template scene revision is exhausted");
    const ids = new Set<string>(), entities = template.manifest.entities.map((source, index) => {
        const id = templateUuid(source.id);
        if (ids.has(id))
            throw new Error("project template World identity collides");
        ids.add(id);
        const metadata = Object.freeze({ kind: "template.metadata", version: 1, payload: Object.freeze({
                sourceEntityId: source.id, componentTypes: Object.freeze([...source.componentTypes]),
            }) }), components = Object.freeze([
            Object.freeze({ kind: identity.kind, version: identity.version, payload: identity.payload }),
            metadata,
            Object.freeze({ kind: transform.kind, version: transform.version, payload: transform.payload }),
        ]);
        return Object.freeze({ id, name: `${template.title} ${index + 1}`, parentId: null, siblingOrder: index,
            enabled: true, visible: true, locked: false, components });
    });
    const candidate = Object.freeze({ sceneId: current.sceneId, revision: current.revision + 1, entities: Object.freeze(entities) });
    return replaceWorldSceneSessionDocument(session, candidate as unknown as WorldSceneDocument);
}
