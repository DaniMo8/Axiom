export type SceneMediaDigestAdapter = (bytes: Uint8Array) => Promise<string>;
export type SceneMediaValidation = "valid" | "warning" | "pending" | "invalid" | "modified" | "source-missing";
export interface SceneMediaComponent {
    readonly kind: string;
    readonly payload: unknown;
}
export interface SceneMediaEntity {
    readonly id: string;
    readonly enabled: boolean;
    readonly components: readonly SceneMediaComponent[];
}
export interface SceneMediaSource {
    readonly sceneId: string;
    readonly revision: number;
    readonly entities: readonly SceneMediaEntity[];
}
export interface AudioRuntimeProduct {
    readonly mime: "audio/ogg" | "audio/mpeg" | "audio/wav";
    readonly encodedBytes: number;
    readonly decodedBytes: number;
    readonly durationSeconds: number;
    readonly channels: 1 | 2;
    readonly sampleRate: number;
}
export interface VfxRuntimeProduct {
    readonly definition: Readonly<{
        readonly kind: string;
        readonly seed: number;
        readonly columns: number;
        readonly rows: number;
        readonly slotsPerCell: number;
        readonly cellSize: number;
        readonly verticalSpan: number;
        readonly lifetimeTicks: number;
        readonly speed: number;
        readonly windX: number;
        readonly windZ: number;
    }>;
    readonly color: readonly [
        number,
        number,
        number,
        number
    ];
}
export interface SceneMediaAssetRecord {
    readonly assetId: string;
    readonly kind: "audio" | "vfx";
    readonly sourceHash: string;
    readonly artifactKey: string;
    readonly validation: SceneMediaValidation;
    readonly product: AudioRuntimeProduct | VfxRuntimeProduct | null;
}
export interface SceneMediaAssetSnapshot {
    readonly generation: number;
    readonly records: readonly SceneMediaAssetRecord[];
}
export interface SceneMediaProjectionLimits {
    readonly maximumAudioEmitters: number;
    readonly maximumVfxEmitters: number;
    readonly maximumDecodedAudioBytes: number;
    readonly maximumParticleCapacity: number;
}
export interface SceneMediaProblem {
    readonly code: string;
    readonly entityId: string;
    readonly assetId: string;
    readonly message: string;
    readonly fix: string;
}
export interface SceneAudioLane {
    readonly entityId: string;
    readonly assetId: string;
    readonly sourceHash: string;
    readonly artifactKey: string;
    readonly x: number;
    readonly y: number;
    readonly z: number;
    readonly enabled: boolean;
    readonly autoplay: boolean;
    readonly loop: boolean;
    readonly bus: string;
    readonly gain: number;
    readonly pitch: number;
    readonly spatialMode: string;
    readonly referenceDistance: number;
    readonly maximumDistance: number;
}
export interface SceneVfxLane {
    readonly entityId: string;
    readonly assetId: string;
    readonly sourceHash: string;
    readonly artifactKey: string;
    readonly x: number;
    readonly y: number;
    readonly z: number;
    readonly enabled: boolean;
    readonly autoplay: boolean;
    readonly loop: boolean;
    readonly intensity: number;
    readonly qualityPolicy: string;
    readonly definition: VfxRuntimeProduct["definition"];
    readonly color: readonly [
        number,
        number,
        number,
        number
    ];
    readonly capacity: number;
}
export interface SceneMediaResourceRequirement {
    readonly assetId: string;
    readonly kind: "audio" | "vfx";
    readonly sourceHash: string;
    readonly artifactKey: string;
    readonly mime: string;
    readonly encodedBytes: number;
}
export interface SceneMediaEmitterProjection {
    readonly format: "AXSCENEMEDIAPROJ1";
    readonly sceneId: string;
    readonly sourceRevision: number;
    readonly assetGeneration: number;
    readonly audio: readonly SceneAudioLane[];
    readonly vfx: readonly SceneVfxLane[];
    readonly resources: readonly SceneMediaResourceRequirement[];
    readonly blockers: readonly SceneMediaProblem[];
    readonly warnings: readonly SceneMediaProblem[];
    readonly decodedAudioBytes: number;
    readonly particleCapacity: number;
    readonly playable: boolean;
    readonly buildable: boolean;
    readonly projectionDigest: string;
}
export interface SceneMediaEmitterProjectionCompiler {
    readonly compile: (scene: SceneMediaSource, assets: SceneMediaAssetSnapshot, limits: SceneMediaProjectionLimits) => Promise<SceneMediaEmitterProjection>;
}
const ID = /^[0-9a-f]{32}$/u, HASH = /^[0-9a-f]{64}$/u, UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/u,
VALIDATIONS = new Set<SceneMediaValidation>(["valid", "warning", "pending",
    "invalid", "modified", "source-missing"]), VFX_KINDS = new Set(["rain", "snow", "dust", "embers", "fire", "smoke", "splash", "fog", "grass"]);
function exact(input: unknown, keys: readonly string[], label: string): Record<string, unknown> {
    if (input === null || typeof input !== "object"
        || Object.getPrototypeOf(input) !== Object.prototype || !Object.isFrozen(input))
        throw new TypeError(`${label} is invalid`);
    const descriptors = Object.getOwnPropertyDescriptors(input), names = Reflect.ownKeys(descriptors);
    if (names.some(value => typeof value !== "string") || names.length !== keys.length || keys.some(key => descriptors[key] === undefined
        || !("value" in descriptors[key]!)))
        throw new TypeError(`${label} shape is invalid`);
    return input as Record<string, unknown>;
}
function array(input: unknown, maximum: number, label: string): readonly unknown[] {
    if (!Array.isArray(input)
        || Object.getPrototypeOf(input) !== Array.prototype || !Object.isFrozen(input))
        throw new TypeError(`${label} is invalid`);
    const descriptors = Object.getOwnPropertyDescriptors(input), lengthDescriptor = Object.getOwnPropertyDescriptor(input,
    "length"), length = lengthDescriptor !== undefined && "value" in lengthDescriptor ? lengthDescriptor.value as unknown : -1;
    if (typeof length !== "number" || !Number.isSafeInteger(length) || length < 0 || length > maximum
        || Reflect.ownKeys(descriptors).length !== length + 1)
        throw new RangeError(`${label} capacity or density is invalid`);
    return Array.from({ length }, (_, index) => {
        const value = descriptors[String(index)];
        if (value === undefined || !("value" in value))
            throw new TypeError(`${label} entry is invalid`);
        return value.value;
    });
}
function number(value: unknown, minimum: number, maximum: number, label: string): number {
    if (typeof value !== "number" || !Number.isFinite(value)
        || value < minimum || value > maximum)
        throw new RangeError(`${label} is invalid`);
    return value;
}
function problem(code: string, entityId: string, assetId: string, message: string, fix: string): SceneMediaProblem {
    return Object.freeze({ code, entityId, assetId, message, fix });
}
function transform(entity: SceneMediaEntity): readonly [
    number,
    number,
    number
] {
    const component = entity.components.find(value => value.kind
        === "world.transform");
    if (component === undefined)
        throw new RangeError("Media entity Transform is missing");
    const value = exact(component.payload, ["positionX", "positionY", "positionZ", "rotationX", "rotationY", "rotationZ", "scaleX", "scaleY",
        "scaleZ"], "Media Transform");
    return Object.freeze([number(value["positionX"], -100000, 100000, "Transform X"),
        number(value["positionY"], -100000, 100000, "Transform Y"), number(value["positionZ"], -100000, 100000, "Transform Z")]);
}
function vfxProduct(input: unknown): VfxRuntimeProduct {
    const value
    = exact(input, ["definition", "color"], "VFX product"), definition = exact(value["definition"], ["kind", "seed", "columns", "rows", "slotsPerCell",
        "cellSize", "verticalSpan", "lifetimeTicks", "speed", "windX", "windZ"], "VFX definition"), color = array(value["color"], 4, "VFX color");
    if (color.length !== 4 || !VFX_KINDS.has(definition["kind"] as string)
        || !Number.isInteger(definition["seed"]) || (definition["seed"] as number) < 0 || (definition["seed"] as number) > 0xffffffff
        || !Number.isInteger(definition["columns"]) || !Number.isInteger(definition["rows"]) || !Number.isInteger(definition["slotsPerCell"])
        || !Number.isInteger(definition["lifetimeTicks"]))
        throw new RangeError("VFX definition is invalid");
    const columns = number(definition["columns"], 1, 256, "VFX columns"), rows = number(definition["rows"],
    1, 256, "VFX rows"), slots = number(definition["slotsPerCell"], 1, 1024, "VFX slots"), capacity = columns * rows * slots;
    if (capacity > 200000)
        throw new RangeError("VFX definition capacity is invalid");
    const owned = Object.freeze({ kind: definition["kind"] as string, seed: definition["seed"] as number, columns, rows, slotsPerCell: slots,
        cellSize: number(definition["cellSize"], 1, 1024, "VFX cell size"), verticalSpan: number(definition["verticalSpan"],
        1, 10000, "VFX vertical span"), lifetimeTicks: number(definition["lifetimeTicks"], 1, 65535, "VFX lifetime"),
        speed: number(definition["speed"], 0, 1000, "VFX speed"), windX: number(definition["windX"], -1000, 1000, "VFX wind X"),
        windZ: number(definition["windZ"], -1000, 1000, "VFX wind Z") });
    return Object.freeze({ definition: owned, color: Object.freeze(color.map(value => number(value, 0, 1, "VFX color"))) as unknown as readonly [
            number,
            number,
            number,
            number
        ] });
}
function limits(input: unknown): SceneMediaProjectionLimits {
    const value = exact(input, ["maximumAudioEmitters", "maximumVfxEmitters",
        "maximumDecodedAudioBytes", "maximumParticleCapacity"], "Media projection limits"), integer = (key: string, minimum: number, maximum: number) => {
        const item = value[key];
        if (!Number.isSafeInteger(item) || (item as number) < minimum || (item as number) > maximum)
            throw new RangeError(`Media limit ${key} is invalid`);
        return item as number;
    };
    return Object.freeze({ maximumAudioEmitters: integer("maximumAudioEmitters", 0, 65535), maximumVfxEmitters: integer("maximumVfxEmitters", 0, 4096),
        maximumDecodedAudioBytes: integer("maximumDecodedAudioBytes", 1, 268435456), maximumParticleCapacity: integer("maximumParticleCapacity", 1, 200000) });
}
function canonical(value: unknown): string {
    if (value === null || typeof value !== "object")
        return JSON.stringify(value);
    if (Array.isArray(value))
        return `[${value.map(canonical).join(",")}]`;
    const source = value as Record<string, unknown>;
    return `{${Object.keys(source).sort().map(key => `${JSON.stringify(key)}:${canonical(source[key])}`).join(",")}}`;
}
async function compile(digest: SceneMediaDigestAdapter,
sceneInput: SceneMediaSource, assetInput: SceneMediaAssetSnapshot, limitInput: SceneMediaProjectionLimits): Promise<SceneMediaEmitterProjection> {
    const scene = exact(sceneInput, ["sceneId",
        "revision", "entities"], "Media Scene"), assets = exact(assetInput, ["generation", "records"], "Media Assets"), policy = limits(limitInput);
    if (typeof scene["sceneId"] !== "string" || !UUID.test(scene["sceneId"]) || !Number.isSafeInteger(scene["revision"])
        || (scene["revision"] as number) < 0 || !Number.isSafeInteger(assets["generation"]) || (assets["generation"] as number) < 0)
        throw new RangeError("Media projection authority is invalid");
    const records = new Map<string, SceneMediaAssetRecord>();
    for (const item of array(assets["records"], 100000, "Media Asset records")) {
        const value = exact(item, ["assetId", "kind", "sourceHash", "artifactKey", "validation", "product"], "Media Asset record"), id = value["assetId"];
        if (typeof id !== "string" || !ID.test(id) || records.has(id) || value["kind"] !== "audio" && value["kind"] !== "vfx"
            || typeof value["sourceHash"] !== "string" || !HASH.test(value["sourceHash"]) || typeof value["artifactKey"] !== "string"
            || !HASH.test(value["artifactKey"]) || !VALIDATIONS.has(value["validation"] as SceneMediaValidation))
            throw new RangeError("Media Asset record value is invalid");
        records.set(id, Object.freeze({ ...value }) as unknown as SceneMediaAssetRecord);
    }
    const audio: SceneAudioLane[] = [], vfx: SceneVfxLane[]
    = [], blockers: SceneMediaProblem[] = [], warnings: SceneMediaProblem[] = [], resources = new Map<string, SceneMediaResourceRequirement>();
    let decodedAudioBytes = 0, particleCapacity = 0;
    const entities = array(scene["entities"], 100000, "Media Scene entities").map(item => {
        const value = exact(item, ["id", "enabled", "components"], "Media Scene entity");
        if (typeof value["id"] !== "string" || !UUID.test(value["id"])
            || typeof value["enabled"] !== "boolean")
            throw new RangeError("Media Scene entity value is invalid");
        const components = array(value["components"], 256, "Media components").map(componentValue => {
            const component = exact(componentValue, ["kind", "payload"], "Media component");
            if (typeof component["kind"] !== "string")
                throw new TypeError("Media component kind is invalid");
            return Object.freeze({ kind: component["kind"], payload: component["payload"] }) as SceneMediaComponent;
        });
        return Object.freeze({ id: value["id"] as string, enabled: value["enabled"] as boolean, components: Object.freeze(components) });
    })
        .sort((a, b) => a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
    if (new Set(entities.map(value => value.id)).size !== entities.length)
        throw new RangeError("Media entities are duplicated");
    for (const entity of entities) {
        if (!entity.enabled)
            continue;
        const media = entity.components.filter(value => value.kind === "audio.source"
            || value.kind === "vfx.emitter");
        if (media.length === 0)
            continue;
        if (media.length !== 1)
            throw new RangeError("Media component is duplicated");
        const component = media[0]!, kind = component.kind === "audio.source" ? "audio" : "vfx", intent = entity.components.find(value => value.kind
            === "world.placement-intent"), position = transform(entity);
        let assetId = "";
        if (intent !== undefined) {
            const value = exact(intent.payload, ["intentDigest", "assetId", "assetKind", "placementIndex", "placementCount",
                "createdRevision"], "Media placement intent");
            assetId = typeof value["assetId"] === "string" ? value["assetId"] : "";
            if (value["assetKind"] !== kind)
                blockers.push(problem("MEDIA_INTENT_INCOHERENT",
                entity.id, assetId, "Placement intent disagrees with the media component.", "Repair the typed Scene media reference."));
        }
        if (!ID.test(assetId)) {
            blockers.push(problem("MEDIA_INTENT_INCOHERENT",
            entity.id, assetId, "Media placement has no valid stable Asset ID.", "Repair or replace the placed media Asset."));
            continue;
        }
        const record = records.get(assetId);
        if (record === undefined) {
            blockers.push(problem("MEDIA_ASSET_MISSING", entity.id, assetId, "The referenced media Asset is missing.", "Restore or remap the Asset ID."));
            continue;
        }
        if (record.kind !== kind) {
            blockers.push(problem("MEDIA_KIND_MISMATCH",
            entity.id, assetId, "The Asset kind does not match the Scene component.", "Choose an Asset with the matching media kind."));
            continue;
        }
        if (record.validation !== "valid" && record.validation !== "warning") {
            blockers.push(problem("MEDIA_ASSET_UNVALIDATED",
            entity.id, assetId, "The media Asset is not ready for runtime use.", "Validate or reimport the Asset."));
            continue;
        }
        if (record.validation === "warning")
            warnings.push(problem("MEDIA_ASSET_WARNING",
            entity.id, assetId, "The media Asset has validation warnings.", "Review the Asset validation details."));
        if (record.product === null) {
            blockers.push(problem(kind === "audio" ? "AUDIO_PRODUCT_MISSING" :
                "VFX_PRODUCT_MISSING", entity.id, assetId, "The media runtime product is missing.", "Build and validate the media runtime product."));
            continue;
        }
        const config = exact(component.payload, kind === "audio" ? ["enabled", "autoplay", "loop", "bus", "gain", "pitch", "spatialMode", "referenceDistance",
            "maximumDistance"] : ["enabled", "autoplay", "loop", "intensity", "qualityPolicy"], "Media component payload");
        if (kind === "audio") {
            const product = exact(record.product,
            ["mime", "encodedBytes", "decodedBytes", "durationSeconds", "channels", "sampleRate"], "Audio product"), decoded = product["decodedBytes"];
            if (!["audio/ogg", "audio/mpeg", "audio/wav"].includes(product["mime"] as string)
                || !Number.isSafeInteger(product["encodedBytes"]) || (product["encodedBytes"] as number) < 1 || !Number.isSafeInteger(decoded)
                || (decoded as number) < 1) {
                blockers.push(problem("AUDIO_FORMAT_UNSUPPORTED",
                entity.id, assetId, "Audio runtime product is invalid.", "Rebuild the Audio product in a supported format."));
                continue;
            }
            decodedAudioBytes += decoded as number;
            audio.push(Object.freeze({ entityId:
            entity.id, assetId, sourceHash: record.sourceHash, artifactKey: record.artifactKey, x: position[0], y: position[1], z: position[2],
                enabled: Boolean(config["enabled"]), autoplay: Boolean(config["autoplay"]), loop: Boolean(config["loop"]), bus: String(config["bus"]),
                gain: number(config["gain"],
                0, 4, "Audio gain"), pitch: number(config["pitch"], .125, 8, "Audio pitch"), spatialMode: String(config["spatialMode"]),
                referenceDistance: number(config["referenceDistance"], .001,
                100000, "Audio reference distance"), maximumDistance: number(config["maximumDistance"], .001, 100000, "Audio maximum distance") }));
            resources.set(assetId, Object.freeze({ assetId, kind, sourceHash: record.sourceHash,
                artifactKey: record.artifactKey, mime: String(product["mime"]), encodedBytes: product["encodedBytes"] as number }));
        }
        else {
            let product: VfxRuntimeProduct;
            try {
                product = vfxProduct(record.product);
            }
            catch {
                blockers.push(problem("VFX_DEFINITION_INVALID",
                entity.id, assetId, "The VFX runtime definition is invalid.", "Rebuild the normalized VFX product."));
                continue;
            }
            const capacity = product.definition.columns
                * product.definition.rows * product.definition.slotsPerCell;
            particleCapacity += capacity;
            vfx.push(Object.freeze({ entityId: entity.id, assetId,
                sourceHash: record
                    .sourceHash, artifactKey: record.artifactKey, x: position[0], y: position[1], z: position[2], enabled: Boolean(config["enabled"]),
                autoplay: Boolean(config["autoplay"]), loop: Boolean(config["loop"]), intensity: number(config["intensity"], 0, 1000, "VFX intensity"),
                qualityPolicy: String(config["qualityPolicy"]), definition: product.definition, color: product.color, capacity }));
            resources.set(assetId, Object.freeze({
                assetId, kind, sourceHash: record.sourceHash, artifactKey: record.artifactKey, mime: "application/x-axiom-vfx", encodedBytes: 0
            }));
        }
    }
    if (audio.length > policy.maximumAudioEmitters)
        blockers.push(problem("AUDIO_EMITTER_BUDGET_EXCEEDED",
        "", "", "Audio emitter budget is exceeded.", "Reduce enabled Audio emitters or raise the governed limit."));
    if (vfx.length > policy.maximumVfxEmitters)
        blockers.push(problem("VFX_EMITTER_BUDGET_EXCEEDED",
        "", "", "VFX emitter budget is exceeded.", "Reduce enabled VFX emitters or raise the governed limit."));
    if (decodedAudioBytes > policy.maximumDecodedAudioBytes)
        blockers.push(problem("AUDIO_DECODED_BUDGET_EXCEEDED",
        "", "", "Decoded Audio budget is exceeded.", "Reduce Audio products or the decoded memory budget."));
    if (particleCapacity > policy.maximumParticleCapacity)
        blockers.push(problem("VFX_PARTICLE_BUDGET_EXCEEDED",
        "", "", "Aggregate VFX particle budget is exceeded.", "Reduce VFX capacity or raise the governed limit."));
    const order = (a: SceneMediaProblem, b: SceneMediaProblem) => `${a.entityId}\0${a.code}\0${a.assetId}` < `${b.entityId}\0${b.code}\0${b.assetId}` ? -1 : 1;
    blockers.sort(order);
    warnings.sort(order);
    const body = Object.freeze({ format: "AXSCENEMEDIAPROJ1" as const, sceneId: scene["sceneId"] as string,
        sourceRevision: scene["revision"] as number, assetGeneration: assets["generation"] as number, audio: Object.freeze(audio), vfx: Object.freeze(vfx),
        resources: Object.freeze([...resources
                .values()].sort((a, b) => a.assetId < b.assetId ? -1 : 1)), blockers: Object.freeze(blockers), warnings: Object.freeze(warnings),
        decodedAudioBytes,
        particleCapacity, playable: blockers.length === 0, buildable: blockers.length === 0 }), bytes = new TextEncoder().encode(canonical(body));
    if (bytes.byteLength > 67108864)
        throw new RangeError("Media projection digest input exceeds 64 MiB");
    const projectionDigest = await digest(bytes.slice());
    if (typeof projectionDigest !== "string" || !HASH.test(projectionDigest))
        throw new TypeError("Media projection digest is invalid");
    return Object.freeze({ ...body, projectionDigest });
}
/** AX-WLD-069 */
export function createSceneMediaEmitterProjectionCompiler(digest: SceneMediaDigestAdapter): SceneMediaEmitterProjectionCompiler {
    if (typeof digest !== "function" || !Object.isFrozen(digest))
        throw new TypeError("Media projection digest adapter must be frozen");
    return Object.freeze({ compile: Object.freeze((scene:
    SceneMediaSource, assets: SceneMediaAssetSnapshot, limits: SceneMediaProjectionLimits) => compile(digest, scene, assets, limits)) });
}
