export interface MultiSceneRuntimeActivationPorts<WorldCandidate, RendererCandidate, ResidencyCandidate = unknown> {
    readonly prepareWorld: (sceneId: string) => WorldCandidate | Promise<WorldCandidate>;
    readonly prepareRenderer: (sceneId: string) => RendererCandidate | Promise<RendererCandidate>;
    readonly publishWorld: (candidate: WorldCandidate) => void;
    readonly publishRenderer: (candidate: RendererCandidate) => void;
    readonly rollbackWorld: () => void;
    readonly prepareResidency?: (sceneId: string) => ResidencyCandidate | Promise<ResidencyCandidate>;
    readonly publishResidency?: (candidate: ResidencyCandidate) => void | Promise<void>;
    readonly rollbackResidency?: () => void | Promise<void>;
}
export interface MultiSceneRuntimeActivationReceipt {
    readonly sceneId: string;
    readonly worldPublished: true;
    readonly rendererPublished: true;
    readonly residencyPublished: boolean;
}
const uuidV7 = /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/u;
/** AX-APP-205 */
export async function activateMultiSceneRuntime<WorldCandidate, RendererCandidate, ResidencyCandidate>(sceneId:
string, ports: MultiSceneRuntimeActivationPorts<WorldCandidate, RendererCandidate, ResidencyCandidate>): Promise<MultiSceneRuntimeActivationReceipt> {
    if (!uuidV7.test(sceneId) || typeof ports !== "object" || ports === null || !Object.isFrozen(ports)
        || [ports.prepareWorld, ports.prepareRenderer, ports.publishWorld, ports.publishRenderer, ports.rollbackWorld]
            .some(callback => typeof callback !== "function"))
        throw new TypeError("multi-scene runtime activation inputs are invalid");
    const residencyPorts = [ports.prepareResidency, ports.publishResidency, ports.rollbackResidency], hasResidency = residencyPorts.some(Boolean);
    if (hasResidency && residencyPorts.some(value => typeof value !== "function"))
        throw new TypeError("multi-scene residency ports are incomplete");
    const residencyCandidate = hasResidency ? await ports.prepareResidency!(sceneId) : undefined, worldCandidate = await ports.prepareWorld(sceneId);
    const rendererCandidate = await ports.prepareRenderer(sceneId);
    if (hasResidency)
        await ports.publishResidency!(residencyCandidate as ResidencyCandidate);
    ports.publishWorld(worldCandidate);
    try {
        ports.publishRenderer(rendererCandidate);
    }
    catch (error) {
        ports.rollbackWorld();
        if (hasResidency)
            await ports.rollbackResidency!();
        throw error;
    }
    return Object.freeze({ sceneId, worldPublished: true, rendererPublished: true, residencyPublished: hasResidency });
}
