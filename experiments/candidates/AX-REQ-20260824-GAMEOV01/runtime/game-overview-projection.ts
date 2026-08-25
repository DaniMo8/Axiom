export type OverviewPlayMode = "edit" | "playing" | "paused";
export type OverviewQualityTarget = "performance" | "balanced" | "quality" | "custom";

export interface OverviewFinding {
    readonly id: string;
    readonly message: string;
    readonly actionId: string;
}
export interface OverviewChecklistStep {
    readonly id: string;
    readonly label: string;
    readonly complete: boolean;
    readonly actionId: string;
}
export interface OverviewScene {
    readonly id: string;
    readonly name: string;
}
export interface OverviewRecentScene extends OverviewScene {
    readonly lastOpenedRevision: number;
}
export interface OverviewBuild {
    readonly id: string;
    readonly status: "succeeded" | "failed";
    readonly projectRevision: number;
    readonly target: string;
    readonly completedAt: string;
    readonly outputHash: string | null;
}
export interface GameOverviewSnapshot {
    readonly schema: "axiom.game-overview-input/1";
    readonly projectId: string;
    readonly projectRevision: number;
    readonly gameId: string;
    readonly gameName: string;
    readonly startScene: OverviewScene | null;
    readonly readiness: Readonly<{
        readonly blockers: readonly OverviewFinding[];
        readonly warnings: readonly OverviewFinding[];
    }>;
    readonly play: Readonly<{ readonly mode: OverviewPlayMode; readonly busy: boolean }>;
    readonly checklist: readonly OverviewChecklistStep[];
    readonly qualityTarget: OverviewQualityTarget;
    readonly recentScenes: readonly OverviewRecentScene[];
    readonly lastBuild: OverviewBuild | null;
}
export interface OverviewAction {
    readonly id: string;
    readonly label: string;
    readonly enabled: boolean;
    readonly unavailableReason: string | null;
}
export interface GameOverviewProjection {
    readonly schema: "axiom.game-overview-projection/1";
    readonly projectId: string;
    readonly projectRevision: number;
    readonly gameId: string;
    readonly title: string;
    readonly readiness: Readonly<{
        readonly state: "ready" | "blocked";
        readonly blockerCount: number;
        readonly warningCount: number;
        readonly summary: string;
        readonly firstProblemActionId: string | null;
    }>;
    readonly startScene: Readonly<{ readonly id: string | null; readonly name: string; readonly configured: boolean }>;
    readonly play: Readonly<{ readonly mode: OverviewPlayMode; readonly action: OverviewAction }>;
    readonly build: Readonly<{
        readonly action: OverviewAction;
        readonly last: OverviewBuild | null;
        readonly freshness: "none" | "current" | "stale";
        readonly summary: string;
    }>;
    readonly checklist: Readonly<{
        readonly completed: number;
        readonly total: number;
        readonly next: OverviewChecklistStep | null;
        readonly steps: readonly OverviewChecklistStep[];
    }>;
    readonly qualityTarget: OverviewQualityTarget;
    readonly recentScenes: readonly OverviewRecentScene[];
}

const IDENTIFIER = /^[a-z][a-z0-9]*(?:[.:-][a-z0-9]+)*$/u;
const HASH = /^[0-9a-f]{64}$/u;
const ISO_UTC = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/u;

function exact(value: unknown, keys: readonly string[], label: string): asserts value is Record<string, unknown> {
    if (typeof value !== "object" || value === null || Array.isArray(value) || !Object.isFrozen(value)
        || Reflect.ownKeys(value).length !== keys.length || !keys.every(key => Object.prototype.hasOwnProperty.call(value, key)))
        throw new TypeError(`${label} must be an exact frozen record`);
}
function array(value: unknown, maximum: number, label: string): asserts value is readonly unknown[] {
    if (!Array.isArray(value) || !Object.isFrozen(value) || value.length > maximum
        || Reflect.ownKeys(value).length !== value.length + 1)
        throw new RangeError(`${label} must be a bounded frozen dense array`);
}
function text(value: unknown, maximum: number, label: string): asserts value is string {
    if (typeof value !== "string" || value.trim() !== value || value !== value.normalize("NFC")
        || [...value].length < 1 || [...value].length > maximum || /[\u0000-\u001f\u007f-\u009f]/u.test(value))
        throw new TypeError(`${label} is invalid`);
}
function id(value: unknown, label: string): asserts value is string {
    text(value, 160, label);
    if (!IDENTIFIER.test(value))
        throw new TypeError(`${label} is not canonical`);
}
function revision(value: unknown, label: string): asserts value is number {
    if (!Number.isSafeInteger(value) || (value as number) < 0)
        throw new RangeError(`${label} is invalid`);
}
function validateScene(value: unknown, recent: boolean): asserts value is OverviewScene | OverviewRecentScene {
    exact(value, recent ? ["id", "name", "lastOpenedRevision"] : ["id", "name"], "scene");
    id(value["id"], "scene id");
    text(value["name"], 128, "scene name");
    if (recent)
        revision(value["lastOpenedRevision"], "recent scene revision");
}
function validateFinding(value: unknown): asserts value is OverviewFinding {
    exact(value, ["id", "message", "actionId"], "readiness finding");
    id(value["id"], "finding id");
    text(value["message"], 512, "finding message");
    id(value["actionId"], "finding action id");
}
function validateStep(value: unknown): asserts value is OverviewChecklistStep {
    exact(value, ["id", "label", "complete", "actionId"], "checklist step");
    id(value["id"], "checklist step id");
    text(value["label"], 160, "checklist label");
    if (typeof value["complete"] !== "boolean")
        throw new TypeError("checklist completion is invalid");
    id(value["actionId"], "checklist action id");
}
function validateCanonical<T extends { readonly id: string }>(values: readonly T[], validate: (value: unknown) => void): void {
    let previous = "";
    for (const value of values) {
        validate(value);
        if (value.id <= previous)
            throw new TypeError("overview collection is duplicated or non-canonical");
        previous = value.id;
    }
}
function ownFinding(value: OverviewFinding): OverviewFinding {
    return Object.freeze({ id: value.id, message: value.message, actionId: value.actionId });
}
function ownStep(value: OverviewChecklistStep): OverviewChecklistStep {
    return Object.freeze({ id: value.id, label: value.label, complete: value.complete, actionId: value.actionId });
}
function ownRecent(value: OverviewRecentScene): OverviewRecentScene {
    return Object.freeze({ id: value.id, name: value.name, lastOpenedRevision: value.lastOpenedRevision });
}
function ownBuild(value: OverviewBuild): OverviewBuild {
    return Object.freeze({ id: value.id, status: value.status, projectRevision: value.projectRevision,
        target: value.target, completedAt: value.completedAt, outputHash: value.outputHash });
}
function action(idValue: string, label: string, enabled: boolean, reason: string | null): OverviewAction {
    return Object.freeze({ id: idValue, label, enabled, unavailableReason: enabled ? null : reason });
}

/** Experimental candidate AX-REQ-20260824-GAMEOV01. Not production-importable. */
export function composeGameOverviewProjection(snapshot: GameOverviewSnapshot): GameOverviewProjection {
    exact(snapshot, ["schema", "projectId", "projectRevision", "gameId", "gameName", "startScene", "readiness",
        "play", "checklist", "qualityTarget", "recentScenes", "lastBuild"], "Game Overview snapshot");
    if (snapshot.schema !== "axiom.game-overview-input/1")
        throw new TypeError("Game Overview schema is unsupported");
    id(snapshot.projectId, "Project ID");
    id(snapshot.gameId, "Game ID");
    revision(snapshot.projectRevision, "Project revision");
    text(snapshot.gameName, 128, "Game name");
    if (snapshot.startScene !== null)
        validateScene(snapshot.startScene, false);
    exact(snapshot.readiness, ["blockers", "warnings"], "readiness");
    array(snapshot.readiness.blockers, 4096, "readiness blockers");
    array(snapshot.readiness.warnings, 4096, "readiness warnings");
    validateCanonical(snapshot.readiness.blockers, validateFinding);
    validateCanonical(snapshot.readiness.warnings, validateFinding);
    exact(snapshot.play, ["mode", "busy"], "Play status");
    if (snapshot.play.mode !== "edit" && snapshot.play.mode !== "playing" && snapshot.play.mode !== "paused"
        || typeof snapshot.play.busy !== "boolean")
        throw new TypeError("Play status is invalid");
    array(snapshot.checklist, 64, "checklist");
    validateCanonical(snapshot.checklist, validateStep);
    if (snapshot.qualityTarget !== "performance" && snapshot.qualityTarget !== "balanced"
        && snapshot.qualityTarget !== "quality" && snapshot.qualityTarget !== "custom")
        throw new TypeError("quality target is invalid");
    array(snapshot.recentScenes, 64, "recent scenes");
    const recentIds = new Set<string>();
    let priorRevision = Number.MAX_SAFE_INTEGER, priorId = "";
    for (const scene of snapshot.recentScenes) {
        validateScene(scene, true);
        const recent = scene as OverviewRecentScene;
        if (recentIds.has(recent.id) || recent.lastOpenedRevision > snapshot.projectRevision
            || recent.lastOpenedRevision > priorRevision
            || recent.lastOpenedRevision === priorRevision && recent.id <= priorId)
            throw new TypeError("recent scenes are duplicated, future, or non-canonical");
        recentIds.add(recent.id);
        priorRevision = recent.lastOpenedRevision;
        priorId = recent.id;
    }
    if (snapshot.lastBuild !== null) {
        exact(snapshot.lastBuild, ["id", "status", "projectRevision", "target", "completedAt", "outputHash"], "last build");
        id(snapshot.lastBuild.id, "build id");
        revision(snapshot.lastBuild.projectRevision, "build Project revision");
        id(snapshot.lastBuild.target, "build target");
        if (snapshot.lastBuild.status !== "succeeded" && snapshot.lastBuild.status !== "failed"
            || !ISO_UTC.test(snapshot.lastBuild.completedAt) || Number.isNaN(Date.parse(snapshot.lastBuild.completedAt))
            || snapshot.lastBuild.projectRevision > snapshot.projectRevision
            || snapshot.lastBuild.status === "succeeded" && (snapshot.lastBuild.outputHash === null || !HASH.test(snapshot.lastBuild.outputHash))
            || snapshot.lastBuild.status === "failed" && snapshot.lastBuild.outputHash !== null)
            throw new TypeError("last build is incoherent");
    }

    const blockers = snapshot.readiness.blockers.map(ownFinding), warnings = snapshot.readiness.warnings.map(ownFinding);
    const configured = snapshot.startScene !== null, ready = blockers.length === 0 && configured;
    const baseReason = !configured ? "Choose a start scene first" : blockers.length > 0
        ? `Resolve ${blockers.length} readiness blocker${blockers.length === 1 ? "" : "s"} first` : null;
    const busyReason = snapshot.play.busy ? "Another Game operation is in progress" : null;
    const playEnabled = ready && snapshot.play.mode === "edit" && !snapshot.play.busy;
    const playLabel = snapshot.play.mode === "playing" ? "Pause" : snapshot.play.mode === "paused" ? "Resume" : "Play";
    const playReason = busyReason ?? baseReason ?? (snapshot.play.mode === "playing" ? null : snapshot.play.mode === "paused" ? null : "Play is unavailable");
    const buildEnabled = ready && snapshot.play.mode === "edit" && !snapshot.play.busy;
    const buildReason = busyReason ?? baseReason ?? (snapshot.play.mode !== "edit" ? "Stop Play before building" : "Build is unavailable");
    const steps = Object.freeze(snapshot.checklist.map(ownStep)), completed = steps.reduce((count, step) => count + Number(step.complete), 0);
    const last = snapshot.lastBuild === null ? null : ownBuild(snapshot.lastBuild);
    const freshness = last === null ? "none" : last.projectRevision === snapshot.projectRevision ? "current" : "stale";
    const buildSummary = last === null ? "No build has been run" : last.status === "failed"
        ? `Last build failed for ${last.target}` : freshness === "current" ? `Last build succeeded for ${last.target}`
            : `Last successful build is from Project revision ${last.projectRevision}`;
    return Object.freeze({ schema: "axiom.game-overview-projection/1", projectId: snapshot.projectId,
        projectRevision: snapshot.projectRevision, gameId: snapshot.gameId, title: snapshot.gameName,
        readiness: Object.freeze({ state: ready ? "ready" : "blocked", blockerCount: blockers.length + Number(!configured),
            warningCount: warnings.length, summary: !configured ? "Choose a start scene" : blockers.length === 0
                ? warnings.length === 0 ? "Ready to Play and Build" : `Ready with ${warnings.length} warning${warnings.length === 1 ? "" : "s"}`
                : `${blockers.length} blocker${blockers.length === 1 ? "" : "s"} must be resolved`,
            firstProblemActionId: !configured ? "game.start-scene.choose" : blockers[0]?.actionId ?? null }),
        startScene: Object.freeze({ id: snapshot.startScene?.id ?? null, name: snapshot.startScene?.name ?? "Not set", configured }),
        play: Object.freeze({ mode: snapshot.play.mode,
            action: action(snapshot.play.mode === "playing" ? "game.play.pause" : snapshot.play.mode === "paused"
                ? "game.play.resume" : "game.play.start", playLabel,
            snapshot.play.mode === "playing" || snapshot.play.mode === "paused" ? !snapshot.play.busy : playEnabled, playReason) }),
        build: Object.freeze({ action: action("game.build.start", "Build", buildEnabled, buildReason), last, freshness, summary: buildSummary }),
        checklist: Object.freeze({ completed, total: steps.length, next: steps.find(step => !step.complete) ?? null, steps }),
        qualityTarget: snapshot.qualityTarget, recentScenes: Object.freeze(snapshot.recentScenes.map(ownRecent)) });
}
