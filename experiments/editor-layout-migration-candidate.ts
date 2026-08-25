import { validateProjectStableId, type ProjectStableId } from "../src/project/project-domain-identity.ts";

export type CandidateLayoutRoute = "game" | "scene" | "asset" | "data";
export type CandidateLayoutDensity = "comfortable" | "compact";
export type CandidateInspectorPlacement = "end" | "drawer" | "hidden";
export type CandidateDrawerTab = "problems" | "tasks" | "imports" | "runtime-watch" | "performance" | "history";
export type CandidateLayoutPreset = "default" | "authoring" | "review" | "custom";
export interface CandidateDeviceLayoutPreferences {
    readonly density: CandidateLayoutDensity;
    readonly railCollapsed: boolean;
    readonly inspectorPlacement: CandidateInspectorPlacement;
    readonly inspectorBasisPoints: number;
    readonly browserBasisPoints: number;
    readonly drawerOpen: boolean;
    readonly drawerTab: CandidateDrawerTab;
    readonly drawerBasisPoints: number;
    readonly preset: CandidateLayoutPreset;
}
export interface CandidateProjectLayoutPresentation {
    readonly projectId: ProjectStableId;
    readonly route: CandidateLayoutRoute;
    readonly viewId: string;
    readonly disclosures: readonly string[];
}
export interface CandidateEditorLayout {
    readonly format: "AXIOMEDITORLAYOUT1";
    readonly version: 1;
    readonly device: CandidateDeviceLayoutPreferences;
    readonly project: CandidateProjectLayoutPresentation;
}
export interface CandidateLayoutMigrationReport {
    readonly format: "AXLAYOUTMIGRATIONREPORT1";
    readonly source: "modern" | "legacy-v1" | "legacy-v2" | "default";
    readonly migratedRoute: CandidateLayoutRoute;
    readonly mappedDisclosures: readonly string[];
    readonly discardedDisclosures: readonly string[];
    readonly modernKey: string;
    readonly legacyPreserved: boolean;
    readonly wroteAndVerified: boolean;
    readonly recoveredInvalidModern: boolean;
}
export interface CandidateLayoutMigrationResult {
    readonly layout: CandidateEditorLayout;
    readonly report: CandidateLayoutMigrationReport;
}
export interface CandidateLayoutEnvironment {
    readonly viewportCssWidth: number;
    readonly zoomPercent: number;
    readonly textScalePercent: number;
    readonly direction: "ltr" | "rtl";
}
export interface CandidateLayoutProjection {
    readonly format: "AXLAYOUTPROJECTION1";
    readonly mode: "wide" | "compact" | "single-column";
    readonly logicalBrowserSide: "start";
    readonly logicalInspectorSide: "end";
    readonly browserPresentation: "pane" | "drawer";
    readonly inspectorPresentation: "pane" | "drawer" | "hidden";
    readonly browserBasisPoints: number;
    readonly inspectorBasisPoints: number;
    readonly drawerBasisPoints: number;
    readonly direction: "ltr" | "rtl";
}
export type CandidateLayoutChangeAction = "apply-preset" | "reset-device" | "reset-project" | "reset-all";
export interface CandidateLayoutChangeRequest {
    readonly action: CandidateLayoutChangeAction;
    readonly preset: "default" | "authoring" | "review" | null;
    readonly expectedGeneration: number;
}
export interface CandidateLayoutChangePreview {
    readonly format: "AXLAYOUTCHANGEPREVIEW1";
    readonly action: CandidateLayoutChangeAction;
    readonly expectedGeneration: number;
    readonly before: CandidateEditorLayout;
    readonly after: CandidateEditorLayout;
    readonly changedFields: readonly string[];
}
export interface CandidateLayoutChangeReceipt {
    readonly format: "AXLAYOUTCHANGERECEIPT1";
    readonly generationBefore: number;
    readonly generationAfter: number;
    readonly action: CandidateLayoutChangeAction;
    readonly changedFields: readonly string[];
    readonly layout: CandidateEditorLayout;
}
export interface CandidateLayoutStorage {
    readonly getItem: (key: string) => string | null;
    readonly setItem: (key: string, value: string) => void;
}

const TOKEN = /^[a-z][a-z0-9]*(?:[.:-][a-z0-9]+){0,7}$/u, MAXIMUM_RECORD_BYTES = 65_536;
const routes = new Set<CandidateLayoutRoute>(["game", "scene", "asset", "data"]);
const densities = new Set<CandidateLayoutDensity>(["comfortable", "compact"]);
const inspectorPlacements = new Set<CandidateInspectorPlacement>(["end", "drawer", "hidden"]);
const drawerTabs = new Set<CandidateDrawerTab>(["problems", "tasks", "imports", "runtime-watch", "performance", "history"]);
const presets = new Set<CandidateLayoutPreset>(["default", "authoring", "review", "custom"]);
const legacyRoutes = new Map<string, CandidateLayoutRoute>([
    ["world", "scene"], ["assets", "asset"], ["game", "game"], ["data", "data"]
]);
const disclosureMap = new Map<string, string>([
    ["assets.model-editors", "asset.model-editor"],
    ["assets.physics-editor", "asset.physics-editor"]
]);
const layoutPreviews = new WeakSet<CandidateLayoutChangePreview>();
const consumedLayoutPreviews = new WeakSet<CandidateLayoutChangePreview>();
const layoutProjections = new WeakSet<CandidateLayoutProjection>();
const layoutMigrationReports = new WeakSet<CandidateLayoutMigrationReport>();

function exact(value: unknown, keys: readonly string[], label: string): Record<string, unknown> {
    if (typeof value !== "object" || value === null || Array.isArray(value)
        || Object.getPrototypeOf(value) !== Object.prototype
        || Object.keys(value).sort().join("|") !== [...keys].sort().join("|")) throw new TypeError(label + " is invalid");
    const descriptors = Object.getOwnPropertyDescriptors(value), output: Record<string, unknown> = Object.create(null);
    for (const key of keys) {
        const descriptor = descriptors[key];
        if (descriptor === undefined || !("value" in descriptor) || descriptor.get !== undefined || descriptor.set !== undefined
            || !descriptor.enumerable) throw new TypeError(label + " is invalid");
        output[key] = descriptor.value;
    }
    return output;
}
function ownId(value: unknown): ProjectStableId {
    const row = exact(value, ["kind", "value"], "layout Project ID"),
        result = validateProjectStableId({ kind: row["kind"], value: row["value"] });
    if (result.kind !== "project") throw new TypeError("layout Project ID has the wrong kind");
    return result;
}
function integer(value: unknown, minimum: number, maximum: number, label: string): number {
    if (!Number.isSafeInteger(value) || (value as number) < minimum || (value as number) > maximum)
        throw new RangeError(label + " is invalid");
    return value as number;
}
function token(value: unknown, label: string): string {
    if (typeof value !== "string" || value.length < 1 || value.length > 96 || value !== value.normalize("NFC")
        || !TOKEN.test(value)) throw new TypeError(label + " is invalid");
    return value;
}
function stringList(value: unknown, label: string, maximum = 64): readonly string[] {
    if (!Array.isArray(value) || value.length > maximum) throw new TypeError(label + " is invalid");
    const output = value.map(item => token(item, label));
    if (new Set(output).size !== output.length) throw new TypeError(label + " contains duplicates");
    return Object.freeze([...output].sort());
}
function device(value: unknown): CandidateDeviceLayoutPreferences {
    const row = exact(value, ["density", "railCollapsed", "inspectorPlacement", "inspectorBasisPoints",
        "browserBasisPoints", "drawerOpen", "drawerTab", "drawerBasisPoints", "preset"], "device layout"),
        density = row["density"], inspectorPlacement = row["inspectorPlacement"], drawerTab = row["drawerTab"],
        preset = row["preset"];
    if (typeof density !== "string" || !densities.has(density as CandidateLayoutDensity)
        || typeof inspectorPlacement !== "string"
        || !inspectorPlacements.has(inspectorPlacement as CandidateInspectorPlacement)
        || typeof drawerTab !== "string" || !drawerTabs.has(drawerTab as CandidateDrawerTab)
        || typeof preset !== "string" || !presets.has(preset as CandidateLayoutPreset)
        || typeof row["railCollapsed"] !== "boolean" || typeof row["drawerOpen"] !== "boolean")
        throw new TypeError("device layout vocabulary is invalid");
    return Object.freeze({ density: density as CandidateLayoutDensity, railCollapsed: row["railCollapsed"] as boolean,
        inspectorPlacement: inspectorPlacement as CandidateInspectorPlacement,
        inspectorBasisPoints: integer(row["inspectorBasisPoints"], 1500, 5000, "Inspector split"),
        browserBasisPoints: integer(row["browserBasisPoints"], 1200, 5000, "browser split"),
        drawerOpen: row["drawerOpen"] as boolean, drawerTab: drawerTab as CandidateDrawerTab,
        drawerBasisPoints: integer(row["drawerBasisPoints"], 1500, 6000, "drawer split"),
        preset: preset as CandidateLayoutPreset });
}
function project(value: unknown): CandidateProjectLayoutPresentation {
    const row = exact(value, ["projectId", "route", "viewId", "disclosures"], "Project layout"),
        route = row["route"];
    if (typeof route !== "string" || !routes.has(route as CandidateLayoutRoute))
        throw new TypeError("Project layout route is invalid");
    return Object.freeze({ projectId: ownId(row["projectId"]), route: route as CandidateLayoutRoute,
        viewId: token(row["viewId"], "layout view ID"), disclosures: stringList(row["disclosures"], "layout disclosure") });
}
function layout(value: unknown): CandidateEditorLayout {
    const row = exact(value, ["format", "version", "device", "project"], "editor layout");
    if (row["format"] !== "AXIOMEDITORLAYOUT1" || row["version"] !== 1) throw new TypeError("editor layout format is invalid");
    return Object.freeze({ format: "AXIOMEDITORLAYOUT1", version: 1, device: device(row["device"]),
        project: project(row["project"]) });
}
function parse(text: string, label: string): unknown {
    if (typeof text !== "string" || text.length < 2 || new TextEncoder().encode(text).byteLength > MAXIMUM_RECORD_BYTES)
        throw new RangeError(label + " is invalid");
    try {
        return JSON.parse(text) as unknown;
    } catch {
        throw new TypeError(label + " is malformed");
    }
}
function defaultDevice(): CandidateDeviceLayoutPreferences {
    return Object.freeze({ density: "comfortable", railCollapsed: false, inspectorPlacement: "end",
        inspectorBasisPoints: 2800, browserBasisPoints: 2200, drawerOpen: false, drawerTab: "problems",
        drawerBasisPoints: 3000, preset: "default" });
}
function defaultLayout(projectId: ProjectStableId): CandidateEditorLayout {
    return Object.freeze({ format: "AXIOMEDITORLAYOUT1", version: 1, device: defaultDevice(),
        project: Object.freeze({ projectId, route: "scene", viewId: "scene-overview", disclosures: Object.freeze([]) }) });
}
function presetDevice(name: "default" | "authoring" | "review"): CandidateDeviceLayoutPreferences {
    if (name === "authoring") return Object.freeze({ density: "comfortable", railCollapsed: false,
        inspectorPlacement: "end", inspectorBasisPoints: 3000, browserBasisPoints: 2400, drawerOpen: false,
        drawerTab: "problems", drawerBasisPoints: 3000, preset: "authoring" });
    if (name === "review") return Object.freeze({ density: "compact", railCollapsed: false,
        inspectorPlacement: "drawer", inspectorBasisPoints: 2800, browserBasisPoints: 1800, drawerOpen: true,
        drawerTab: "problems", drawerBasisPoints: 4200, preset: "review" });
    return defaultDevice();
}
function encode(value: CandidateEditorLayout): string {
    return JSON.stringify(value);
}
function modernKey(projectId: ProjectStableId): string {
    return "axiom.editor.layout.v1:" + projectId.value;
}
function storage(value: CandidateLayoutStorage): CandidateLayoutStorage {
    if (typeof value !== "object" || value === null || typeof value.getItem !== "function" || typeof value.setItem !== "function")
        throw new TypeError("layout storage is invalid");
    return value;
}
function legacy(value: unknown, projectId: ProjectStableId): {
    readonly layout: CandidateEditorLayout;
    readonly source: "legacy-v1" | "legacy-v2";
    readonly mapped: readonly string[];
    readonly discarded: readonly string[];
} {
    if (typeof value !== "object" || value === null || Array.isArray(value)) throw new TypeError("legacy layout is invalid");
    const raw = value as Record<string, unknown>, version = raw["version"],
        expected = version === 1 ? ["version", "domain"] : ["version", "domain", "disclosures"];
    if (version !== 1 && version !== 2 || Object.keys(raw).sort().join("|") !== expected.sort().join("|"))
        throw new TypeError("legacy layout is invalid");
    const route = legacyRoutes.get(raw["domain"] as string);
    if (route === undefined) throw new TypeError("legacy layout route is invalid");
    const mapped: string[] = [], discarded: string[] = [];
    if (version === 2) {
        if (!Array.isArray(raw["disclosures"]) || raw["disclosures"].length > 128)
            throw new TypeError("legacy disclosures are invalid");
        const seen = new Set<string>();
        for (const item of raw["disclosures"]) {
            const row = exact(item, ["key", "open"], "legacy disclosure"), key = token(row["key"], "legacy disclosure key");
            if (typeof row["open"] !== "boolean" || seen.has(key)) throw new TypeError("legacy disclosures are invalid");
            seen.add(key);
            const destination = disclosureMap.get(key);
            if (row["open"] && destination !== undefined) mapped.push(destination);
            else if (row["open"]) discarded.push(key);
        }
    }
    const base = defaultLayout(projectId);
    return Object.freeze({ layout: Object.freeze({ ...base, project: Object.freeze({ ...base.project, route,
        viewId: route + "-overview", disclosures: Object.freeze([...mapped].sort()) }) }),
    source: version === 1 ? "legacy-v1" : "legacy-v2", mapped: Object.freeze([...mapped].sort()),
    discarded: Object.freeze([...discarded].sort()) });
}

/** Pure canonical modern layout decoder. */
export function candidateDecodeEditorLayout(text: string, expectedProjectId: ProjectStableId): CandidateEditorLayout {
    const expected = ownId(expectedProjectId), decoded = layout(parse(text, "editor layout"));
    if (decoded.project.projectId.value !== expected.value) throw new Error("editor layout belongs to another Project");
    if (encode(decoded) !== text) throw new TypeError("editor layout is not canonical");
    return decoded;
}

/** Creates the canonical editor-local default without reading or changing Project authority. */
export function candidateCreateDefaultEditorLayout(projectIdInput: ProjectStableId): CandidateEditorLayout {
    return defaultLayout(ownId(projectIdInput));
}

/** Projects saved logical preferences into current device constraints without rewriting storage. */
export function candidateProjectEditorLayout(layoutInput: CandidateEditorLayout,
environmentInput: CandidateLayoutEnvironment): CandidateLayoutProjection {
    const owned = layout(layoutInput), row = exact(environmentInput,
        ["viewportCssWidth", "zoomPercent", "textScalePercent", "direction"], "layout environment"),
        viewportCssWidth = integer(row["viewportCssWidth"], 240, 16_384, "viewport width"),
        zoomPercent = integer(row["zoomPercent"], 100, 400, "zoom percent"),
        textScalePercent = integer(row["textScalePercent"], 100, 200, "text scale percent"),
        direction = row["direction"];
    if (direction !== "ltr" && direction !== "rtl") throw new TypeError("layout direction is invalid");
    const pressure = viewportCssWidth * 100 / Math.max(zoomPercent, textScalePercent),
        mode = pressure < 480 ? "single-column" : pressure < 900 ? "compact" : "wide",
        browserPresentation = mode === "wide" ? "pane" : "drawer",
        inspectorPresentation = owned.device.inspectorPlacement === "hidden" ? "hidden"
            : mode === "wide" && owned.device.inspectorPlacement === "end" ? "pane" : "drawer";
    const projection = Object.freeze({ format: "AXLAYOUTPROJECTION1" as const, mode, logicalBrowserSide: "start" as const,
        logicalInspectorSide: "end", browserPresentation, inspectorPresentation,
        browserBasisPoints: mode === "wide" ? owned.device.browserBasisPoints : 10_000,
        inspectorBasisPoints: inspectorPresentation === "pane" ? owned.device.inspectorBasisPoints : 10_000,
        drawerBasisPoints: mode === "single-column" ? 10_000 : owned.device.drawerBasisPoints, direction });
    layoutProjections.add(projection);
    return projection;
}
function changedFields(before: CandidateEditorLayout, after: CandidateEditorLayout): readonly string[] {
    const changed: string[] = [];
    for (const key of Object.keys(before.device) as Array<keyof CandidateDeviceLayoutPreferences>)
        if (before.device[key] !== after.device[key]) changed.push("device." + key);
    for (const key of ["route", "viewId"] as const)
        if (before.project[key] !== after.project[key]) changed.push("project." + key);
    if (before.project.disclosures.join("|") !== after.project.disclosures.join("|")) changed.push("project.disclosures");
    return Object.freeze(changed.sort());
}

/** Non-mutating reviewed preset/reset candidate. */
export function candidatePreviewEditorLayoutChange(currentInput: CandidateEditorLayout,
requestInput: CandidateLayoutChangeRequest): CandidateLayoutChangePreview {
    const current = layout(currentInput), row = exact(requestInput, ["action", "preset", "expectedGeneration"],
        "layout change request"), action = row["action"], preset = row["preset"],
        expectedGeneration = integer(row["expectedGeneration"], 0, 0xffff_ffff, "layout generation");
    if (action !== "apply-preset" && action !== "reset-device" && action !== "reset-project" && action !== "reset-all"
        || action === "apply-preset" !== (preset === "default" || preset === "authoring" || preset === "review")
        || action !== "apply-preset" && preset !== null) throw new TypeError("layout change request is invalid");
    const defaults = defaultLayout(current.project.projectId);
    let after: CandidateEditorLayout;
    if (action === "apply-preset") after = Object.freeze({ ...current,
        device: presetDevice(preset as "default" | "authoring" | "review") });
    else if (action === "reset-device") after = Object.freeze({ ...current, device: defaults.device });
    else if (action === "reset-project") after = Object.freeze({ ...current, project: defaults.project });
    else after = defaults;
    const preview = Object.freeze({ format: "AXLAYOUTCHANGEPREVIEW1" as const, action,
        expectedGeneration, before: current, after, changedFields: changedFields(current, after) });
    layoutPreviews.add(preview);
    return preview;
}

/** Commits one authentic preview to verified storage exactly once. */
export function candidateCommitEditorLayoutChange(preview: CandidateLayoutChangePreview, currentGeneration: number,
storageInput: CandidateLayoutStorage): CandidateLayoutChangeReceipt {
    if (!layoutPreviews.has(preview) || consumedLayoutPreviews.has(preview) || !Object.isFrozen(preview))
        throw new TypeError("layout change preview is foreign or consumed");
    const generation = integer(currentGeneration, 0, 0xffff_ffff, "current layout generation");
    if (generation !== preview.expectedGeneration) throw new Error("layout change preview is stale");
    if (preview.changedFields.length === 0) throw new Error("layout change has no effects");
    if (generation === 0xffff_ffff) throw new RangeError("layout generation is exhausted");
    consumedLayoutPreviews.add(preview);
    const saved = candidateSaveEditorLayout(storageInput, preview.after, preview.after.project.projectId);
    return Object.freeze({ format: "AXLAYOUTCHANGERECEIPT1", generationBefore: generation,
        generationAfter: generation + 1, action: preview.action, changedFields: preview.changedFields, layout: saved });
}

/** Process-local composition checks for isolated DOM experiments. */
export function candidateValidateLayoutProjection(value: unknown): CandidateLayoutProjection {
    if (typeof value !== "object" || value === null || !Object.isFrozen(value)
        || !layoutProjections.has(value as CandidateLayoutProjection)) throw new TypeError("layout projection is foreign");
    return value as CandidateLayoutProjection;
}
export function candidateValidateLayoutChangePreview(value: unknown): CandidateLayoutChangePreview {
    if (typeof value !== "object" || value === null || !Object.isFrozen(value)
        || !layoutPreviews.has(value as CandidateLayoutChangePreview)) throw new TypeError("layout change preview is foreign");
    return value as CandidateLayoutChangePreview;
}
export function candidateValidateLayoutMigrationReport(value: unknown): CandidateLayoutMigrationReport {
    if (typeof value !== "object" || value === null || !Object.isFrozen(value)
        || !layoutMigrationReports.has(value as CandidateLayoutMigrationReport))
        throw new TypeError("layout migration report is foreign");
    return value as CandidateLayoutMigrationReport;
}

/** Persists and rereads a modern layout; failure leaves any prior verified record available to the storage owner. */
export function candidateSaveEditorLayout(storageInput: CandidateLayoutStorage, layoutInput: CandidateEditorLayout,
expectedProjectId: ProjectStableId): CandidateEditorLayout {
    const targetStorage = storage(storageInput), projectId = ownId(expectedProjectId), owned = layout(layoutInput);
    if (owned.project.projectId.value !== projectId.value) throw new Error("editor layout belongs to another Project");
    const key = modernKey(projectId), stagingKey = key + ".staging", encoded = encode(owned);
    targetStorage.setItem(stagingKey, encoded);
    const staged = targetStorage.getItem(stagingKey);
    if (staged === null || staged !== encoded) throw new Error("editor layout staging write could not be verified");
    candidateDecodeEditorLayout(staged, projectId);
    targetStorage.setItem(key, encoded);
    const verified = targetStorage.getItem(key);
    if (verified === null || verified !== encoded) throw new Error("editor layout write could not be verified");
    return candidateDecodeEditorLayout(verified, projectId);
}

/** One-time verified migration; legacy recovery bytes are never overwritten or deleted. */
export function candidateMigrateEditorLayout(storageInput: CandidateLayoutStorage,
projectIdInput: ProjectStableId): CandidateLayoutMigrationResult {
    const targetStorage = storage(storageInput), projectId = ownId(projectIdInput), key = modernKey(projectId),
        modernText = targetStorage.getItem(key);
    let recoveredInvalidModern = false, modernFailure: unknown = null;
    if (modernText !== null) {
        try {
            const restored = candidateDecodeEditorLayout(modernText, projectId);
            const report = Object.freeze({ format: "AXLAYOUTMIGRATIONREPORT1" as const,
                source: "modern", migratedRoute: restored.project.route, mappedDisclosures: Object.freeze([]),
                discardedDisclosures: Object.freeze([]), modernKey: key, legacyPreserved: true, wroteAndVerified: false,
                recoveredInvalidModern: false });
            layoutMigrationReports.add(report);
            return Object.freeze({ layout: restored, report });
        } catch (error) {
            recoveredInvalidModern = true;
            modernFailure = error;
        }
    }
    const legacyText = targetStorage.getItem("axiom.workbench.layout.v1");
    if (legacyText === null && recoveredInvalidModern) throw modernFailure;
    let next = defaultLayout(projectId), source: CandidateLayoutMigrationReport["source"] = "default",
        mapped: readonly string[] = Object.freeze([]), discarded: readonly string[] = Object.freeze([]);
    if (legacyText !== null) {
        const migrated = legacy(parse(legacyText, "legacy layout"), projectId);
        next = migrated.layout;
        source = migrated.source;
        mapped = migrated.mapped;
        discarded = migrated.discarded;
    }
    const encoded = encode(next), stagingKey = key + ".staging";
    targetStorage.setItem(stagingKey, encoded);
    const stagedText = targetStorage.getItem(stagingKey);
    if (stagedText === null || stagedText !== encoded) throw new Error("modern layout staging write could not be verified");
    candidateDecodeEditorLayout(stagedText, projectId);
    targetStorage.setItem(key, encoded);
    const verifiedText = targetStorage.getItem(key);
    if (verifiedText === null) throw new Error("modern layout write could not be verified");
    const verified = candidateDecodeEditorLayout(verifiedText, projectId);
    if (verifiedText !== encoded) throw new Error("modern layout write verification differs");
    const report = Object.freeze({ format: "AXLAYOUTMIGRATIONREPORT1" as const,
        source, migratedRoute: verified.project.route, mappedDisclosures: mapped, discardedDisclosures: discarded,
        modernKey: key, legacyPreserved: true, wroteAndVerified: true, recoveredInvalidModern });
    layoutMigrationReports.add(report);
    return Object.freeze({ layout: verified, report });
}
