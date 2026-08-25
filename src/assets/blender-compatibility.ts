export type BlenderQualification = "supported" | "degraded" | "untested" | "blocked" | "unavailable";
export type BlenderAssetOperation = "export-mesh" | "assemble-scene" | "rig" | "skin" | "animate" | "collision" | "lod" | "bake";
export interface BlenderInstallationProbe {
    readonly available: boolean;
    readonly version: string | null;
    readonly buildHash: string | null;
    readonly platform: string | null;
    readonly pythonVersion: string | null;
}
export interface BlenderCompatibilityLane {
    readonly available: boolean;
    readonly qualification: BlenderQualification;
    readonly blenderVersion: string | null;
    readonly buildHash: string | null;
    readonly lane: "4.5-lts" | "5.2-lts" | null;
    readonly protocol: "axiom.blender/2" | null;
    readonly supportedOperations: readonly BlenderAssetOperation[];
    readonly message: string;
}
const operations: readonly BlenderAssetOperation[] = Object.freeze(["export-mesh", "assemble-scene", "rig", "skin", "animate",
    "collision", "lod", "bake"]);
const VERSION = /^(\d+)\.(\d+)\.(\d+)(?:[+._-][0-9A-Za-z.-]+)?$/u, BUILD = /^[0-9a-f]{7,64}$/u;
function unavailable(): BlenderCompatibilityLane {
    return Object.freeze({ available: false, qualification: "unavailable", blenderVersion: null, buildHash: null, lane: null,
        protocol: null, supportedOperations: Object.freeze([]),
        message: "Blender unavailable; use GLB/glTF import, blockouts, overrides, collider, rig mapping, and clip metadata." });
}
/** AX-AST-166 */
export function resolveBlenderCompatibility(probe: BlenderInstallationProbe): BlenderCompatibilityLane {
    if (probe === null || typeof probe !== "object" || !Object.isFrozen(probe) || typeof probe.available !== "boolean"
        || probe.version !== null && typeof probe.version !== "string" || probe.buildHash !== null && typeof probe.buildHash !== "string"
        || probe.platform !== null && typeof probe.platform !== "string" || probe.pythonVersion !== null && typeof probe.pythonVersion !== "string")
        throw new TypeError("Blender installation probe is invalid");
    if (!probe.available) return unavailable();
    const match = probe.version === null ? null : VERSION.exec(probe.version);
    if (match === null || probe.buildHash === null || !BUILD.test(probe.buildHash)) return Object.freeze({ available: false,
        qualification: "blocked", blenderVersion: probe.version, buildHash: probe.buildHash, lane: null, protocol: null,
        supportedOperations: Object.freeze([]),
        message: "Blender was found, but its exact version and build could not be verified. Axiom fallbacks remain available." });
    const major = Number(match[1]), minor = Number(match[2]), lane = major === 4 && minor === 5 ? "4.5-lts"
        : major === 5 && minor === 2 ? "5.2-lts" : null;
    if (lane !== null) return Object.freeze({ available: true, qualification: "supported", blenderVersion: probe.version,
        buildHash: probe.buildHash, lane, protocol: "axiom.blender/2", supportedOperations: operations,
        message: `Blender ${probe.version} (${lane}) is ready for governed Asset tasks.` });
    const historical = major === 4 && minor >= 2 && minor < 5;
    return Object.freeze({ available: false, qualification: historical ? "degraded" : "untested", blenderVersion: probe.version,
        buildHash: probe.buildHash, lane: null, protocol: null, supportedOperations: Object.freeze([]), message: historical
            ? `Blender ${probe.version} is outside Axiom's supported LTS lanes. Upgrade to 4.5 LTS or 5.2 LTS; handoff and Axiom fallbacks remain available.`
            : `Blender ${probe.version} has not passed Axiom's compatibility matrix. Use 4.5 LTS or 5.2 LTS, or continue with handoff and fallbacks.` });
}
