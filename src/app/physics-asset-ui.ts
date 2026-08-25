import { compilePhysicsAsset, encodePhysicsAsset, type PhysicsAssetDocument } from "../assets/physics-asset.ts";
export interface PhysicsAssetUi {
    readonly generation: number;
    readonly closed: boolean;
}
interface State {
    source: HTMLTextAreaElement;
    status: HTMLOutputElement;
    listeners: (() => void)[];
    asset: PhysicsAssetDocument | null;
    publisher: ((bytes: Uint8Array, name: string) => Promise<void>) | null;
    generation: number;
    closed: boolean;
}
const states = new WeakMap<PhysicsAssetUi, State>();
const DEFAULT = { name: "New physics asset", shapes: [{ id: 0, kind: "box", position: [0, 0, 0],
            rotation: [0, 0, 0, 1], parameters: [1, 1, 1] }], body: { mass: 1, centerOfMass: [0, 0, 0],
        inertia: [1, 1, 1], friction: .5, restitution: 0 }, constraints: [], ragdoll: [] };
function requireUi(owner: PhysicsAssetUi): State {
    const value = states.get(owner);
    if (value === undefined || value.closed)
        throw new TypeError("physics asset UI is closed or foreign");
    return value;
}
function candidate(value: State): PhysicsAssetDocument {
    const asset = compilePhysicsAsset(JSON.parse(value.source.value));
    value.asset = asset;
    value.generation += 1;
    value.status.textContent = `${asset.name}: ${asset.shapes.length} shape(s), `
        + `${asset.constraints.length} constraint(s), ${asset.ragdoll.length} ragdoll link(s).`;
    return asset;
}
/** AX-APP-423 */
export function initializePhysicsAssetUi(documentValue: Document): PhysicsAssetUi {
    const source = documentValue
        .querySelector<HTMLTextAreaElement>("#physics-asset-document"),
        status = documentValue.querySelector<HTMLOutputElement>("#physics-asset-status"),
        validate = documentValue.querySelector<HTMLButtonElement>("#physics-asset-validate"), exportButton = documentValue
        .querySelector<HTMLButtonElement>("#physics-asset-export"), publish = documentValue.querySelector<HTMLButtonElement>("#physics-asset-publish");
    if (source === null || status === null || validate === null || exportButton === null || publish === null)
        throw new Error("physics asset controls are missing");
    source.value = JSON.stringify(DEFAULT, null, 2);
    const value: State = { source, status, listeners: [], asset: null, publisher: null, generation: 0, closed: false };
    const listen = (target: EventTarget, type: string, callback: EventListener) => {
        target.addEventListener(type, callback);
        value.listeners.push(() => target.removeEventListener(type, callback));
    };
    const apply = () => {
        try {
            candidate(value);
        }
        catch (error) {
            status.textContent = error instanceof Error ? error.message : "Validation failed";
        }
    };
    listen(validate, "click", apply);
    listen(exportButton, "click", () => {
        try {
            const asset = candidate(value), bytes = encodePhysicsAsset(asset), url = URL.createObjectURL(new Blob([bytes
                    .slice().buffer as ArrayBuffer], { type: "application/vnd.axiom.physics+json" })), anchor = documentValue.createElement("a");
            anchor.href = url;
            anchor.download = `${asset.name}.axiom-physics.json`;
            anchor.click();
            setTimeout(() => URL.revokeObjectURL(url), 0);
        }
        catch (error) {
            status.textContent = error instanceof Error ? error.message : "Export failed";
        }
    });
    listen(publish, "click", () => {
        try {
            const asset = candidate(value), publisher = value.publisher;
            if (publisher === null)
                throw new Error("Open a project before publishing this physics asset");
            publish.disabled = true;
            void publisher(encodePhysicsAsset(asset), asset.name).then(() => { status.textContent = "Physics asset added to project."; })
                .catch(error => { status.textContent = error instanceof Error ? error.message : "Publication failed"; })
                .finally(() => {
                if (!value.closed)
                    publish.disabled = false;
            });
        }
        catch (error) {
            status.textContent = error instanceof Error ? error.message : "Publication failed";
        }
    });
    const owner = Object.freeze(Object.defineProperties({}, { generation: { enumerable: true, get: () => value.closed ? 0 : value.generation },
        closed: { enumerable: true, get: () => value.closed } })) as PhysicsAssetUi;
    states.set(owner, value);
    apply();
    return owner;
}
/** AX-APP-424 */
export function setPhysicsAssetPublisher(owner: PhysicsAssetUi, publisher: ((bytes: Uint8Array, name: string) => Promise<void>) | null): void {
    const value = requireUi(owner);
    if (publisher !== null && typeof publisher !== "function")
        throw new TypeError("physics publisher is invalid");
    value.publisher = publisher;
}
/** AX-APP-425 */
export function readPhysicsAssetUiDocument(owner: PhysicsAssetUi): PhysicsAssetDocument {
    const value = requireUi(owner);
    return value.asset ?? candidate(value);
}
/** AX-APP-426 */
export function destroyPhysicsAssetUi(owner: PhysicsAssetUi): void {
    const value = states.get(owner);
    if (value === undefined)
        throw new TypeError("physics UI is foreign");
    if (value.closed)
        return;
    value.closed = true;
    for (const remove of value.listeners)
        remove();
    value.listeners.length = 0;
    value.asset = null;
    value.publisher = null;
    value.source.value = "";
    value.status.textContent = "Physics asset editor closed.";
}
