export interface AccessibilityAuditSnapshot {
    readonly keyboardControlCount: number;
    readonly unlabeledControlIds: readonly string[];
    readonly undersizedTouchTargetIds: readonly string[];
    readonly statusCount: number;
    readonly touchActionAvailable: boolean;
    readonly gamepadApiAvailable: boolean;
    readonly reducedMotionRequested: boolean;
    readonly complete: boolean;
}
/** AX-ACC-001 */
export function auditAccessibilitySurface(root:
Document, platform: Pick<Navigator, "getGamepads" | "maxTouchPoints">, reducedMotionRequested: boolean): AccessibilityAuditSnapshot {
    if (root === null || typeof root.querySelectorAll !== "function" || platform === null || typeof platform !== "object"
        || typeof reducedMotionRequested !== "boolean")
        throw new TypeError("accessibility audit input is invalid");
    const selector = "button:not([disabled]),input:not([disabled]),select:not([disabled]),"
        + "textarea:not([disabled]),summary",
        controls = [...root.querySelectorAll<HTMLElement>(selector)], unlabeledControlIds: string[] = [], undersizedTouchTargetIds: string[] = [];
    for (const control of controls) {
        const id = control.id || control.tagName.toLowerCase(), label = control.getAttribute("aria-label")
            ?? (control.id
                .length === 0 ? null : root.querySelector<HTMLLabelElement>(`label[for="${CSS.escape(control.id)}"]`)?.textContent) ?? control.textContent;
        if ((label ?? "").trim().length === 0)
            unlabeledControlIds.push(id);
        const bounds = control.getBoundingClientRect();
        if (bounds.width > 0 && bounds.height > 0 && (bounds.width < 44 || bounds.height < 44))
            undersizedTouchTargetIds.push(id);
    }
    unlabeledControlIds.sort();
    undersizedTouchTargetIds.sort();
    const statusCount = root.querySelectorAll('[role="status"],[aria-live]')
        .length, touchActionAvailable = root.getElementById("input-touch-action") !== null, gamepadApiAvailable = typeof platform.getGamepads
        === "function", complete = controls.length > 0 && unlabeledControlIds.length === 0 && undersizedTouchTargetIds.length === 0 && statusCount > 0
        && touchActionAvailable && gamepadApiAvailable;
    return Object.freeze({ keyboardControlCount: controls.length, unlabeledControlIds: Object.freeze(unlabeledControlIds),
        undersizedTouchTargetIds: Object.freeze(undersizedTouchTargetIds), statusCount, touchActionAvailable, gamepadApiAvailable,
        reducedMotionRequested, complete });
}
export interface AccessibilityAuditBridgeReceipt {
    readonly requestId: string;
    readonly report: AccessibilityAuditSnapshot;
}
export interface AccessibilityAuditBridge {
    readonly root: Document;
    readonly requestType: "axiom:accessibility-audit-request";
    readonly resultType: "axiom:accessibility-audit-result";
    readonly listener: EventListener;
}
const accessibilityAuditBridges = new WeakMap<Document, AccessibilityAuditBridge>();
/** AX-ACC-002 */
export function installAccessibilityAuditBridge(root:
Document, platform: Pick<Navigator, "getGamepads" | "maxTouchPoints">, reducedMotion: () => boolean): AccessibilityAuditBridge {
    if (root === null || typeof root.addEventListener !== "function" || typeof root.dispatchEvent !== "function"
        || typeof reducedMotion !== "function")
        throw new TypeError("accessibility audit bridge input is invalid");
    const existing = accessibilityAuditBridges.get(root);
    if (existing !== undefined)
        return existing;
    const listener: EventListener = event => {
        const request = event as CustomEvent<{
            readonly requestId?: unknown;
        }>, candidate = request.detail?.requestId, requestId = typeof candidate === "string" && candidate.length > 0
            && candidate.length <= 128 ? candidate : "unidentified", report = auditAccessibilitySurface(root,
            platform, reducedMotion()), receipt: AccessibilityAuditBridgeReceipt = Object.freeze({ requestId, report });
        root.dispatchEvent(new CustomEvent("axiom:accessibility-audit-result", { detail: receipt }));
    };
    const bridge = Object.freeze({ root, requestType: "axiom:accessibility-audit-request" as const,
        resultType: "axiom:accessibility-audit-result" as const, listener });
    root.addEventListener(bridge.requestType, listener);
    accessibilityAuditBridges.set(root, bridge);
    return bridge;
}
/** AX-ACC-003 */
export function destroyAccessibilityAuditBridge(bridge: AccessibilityAuditBridge): void {
    if (bridge === null || typeof bridge !== "object")
        throw new TypeError("accessibility audit bridge is required");
    if (accessibilityAuditBridges.get(bridge.root) !== bridge)
        return;
    bridge.root.removeEventListener(bridge.requestType, bridge.listener);
    accessibilityAuditBridges.delete(bridge.root);
}
