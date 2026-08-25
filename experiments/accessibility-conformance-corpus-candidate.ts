export const ACCESSIBILITY_DIMENSIONS = Object.freeze([
    "keyboard-focus", "screen-reader", "contrast", "reduced-motion", "scaling-reflow",
    "touch-pointer", "captions-audio", "input-remapping", "rtl-direction", "localization-expansion"
] as const);

export type AccessibilityDimension = typeof ACCESSIBILITY_DIMENSIONS[number];
export type AccessibilityCaseStatus = "pass" | "fail" | "not-run" | "blocked" | "not-applicable";

export interface AccessibilityConformanceCase {
    readonly dimension: AccessibilityDimension;
    readonly status: AccessibilityCaseStatus;
    readonly evidenceIds: readonly string[];
    readonly explanation: string | null;
}

export interface AccessibilityWorkflowEvidence {
    readonly workflowId: string;
    readonly name: string;
    readonly cases: readonly AccessibilityConformanceCase[];
}

export interface AccessibilityGap {
    readonly gapId: string;
    readonly workflowId: string;
    readonly dimension: AccessibilityDimension;
    readonly status: Exclude<AccessibilityCaseStatus, "pass" | "not-applicable">;
    readonly explanation: string | null;
}

export interface AccessibilityWorkflowResult {
    readonly workflowId: string;
    readonly name: string;
    readonly passCount: number;
    readonly notApplicableCount: number;
    readonly gapCount: number;
    readonly complete: boolean;
}

export interface AccessibilityConformanceCorpus {
    readonly policy: "axiom.accessibility-conformance/1";
    readonly workflowCount: number;
    readonly applicableCaseCount: number;
    readonly passCount: number;
    readonly gapCount: number;
    readonly complete: boolean;
    readonly workflows: readonly AccessibilityWorkflowResult[];
    readonly gaps: readonly AccessibilityGap[];
}

const idPattern = /^[a-z][a-z0-9]*(?:-[a-z0-9]+){1,7}$/u;
const evidencePattern = /^(?:AX-[A-Z0-9-]{3,80}|[a-z0-9][a-z0-9._/-]{2,191})$/u;

function assertExactDataObject(value: unknown, expected: readonly string[], label: string): asserts value is Record<string, unknown> {
    if (value === null || typeof value !== "object" || !Object.isFrozen(value))
        throw new TypeError(`${label} must be a frozen data object`);
    const prototype = Object.getPrototypeOf(value);
    if (prototype !== Object.prototype && prototype !== null)
        throw new TypeError(`${label} has an invalid prototype`);
    const actual = Object.keys(value);
    if (actual.length !== expected.length || expected.some(key => !Object.hasOwn(value, key)))
        throw new TypeError(`${label} has an invalid shape`);
    for (const key of expected) {
        const descriptor = Object.getOwnPropertyDescriptor(value, key)!;
        if (!("value" in descriptor)) throw new TypeError(`${label} must not contain accessors`);
    }
}

function boundedText(value: unknown, label: string, minimum: number, maximum: number): string {
    if (typeof value !== "string" || value.length < minimum || value.length > maximum || value.normalize("NFC") !== value
        || /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/u.test(value))
        throw new TypeError(`${label} is invalid`);
    return value;
}

function assertFrozenDenseArray(value: unknown, label: string, exactLength?: number): asserts value is readonly unknown[] {
    if (!Array.isArray(value) || !Object.isFrozen(value) || (exactLength !== undefined && value.length !== exactLength)
        || Object.keys(value).length !== value.length)
        throw new TypeError(`${label} must be a frozen dense array`);
}

/** Isolated AX-REQ-20260824-A11YCORP01 candidate; not production importable. */
export function compileAccessibilityConformanceCorpus(input: readonly AccessibilityWorkflowEvidence[]): AccessibilityConformanceCorpus {
    assertFrozenDenseArray(input, "workflow evidence");
    if (input.length < 1 || input.length > 512) throw new RangeError("workflow count is outside 1..512");
    const workflowIds = new Set<string>(), workflows: AccessibilityWorkflowResult[] = [], gaps: AccessibilityGap[] = [];
    let applicableCaseCount = 0, passCount = 0;
    for (const workflow of input) {
        assertExactDataObject(workflow, ["workflowId", "name", "cases"], "workflow");
        const workflowId = boundedText(workflow.workflowId, "workflow ID", 3, 64), name = boundedText(workflow.name, "workflow name", 1, 128);
        if (!idPattern.test(workflowId) || workflowIds.has(workflowId)) throw new TypeError("workflow ID is invalid or duplicated");
        workflowIds.add(workflowId);
        assertFrozenDenseArray(workflow.cases, "workflow cases", ACCESSIBILITY_DIMENSIONS.length);
        const dimensions = new Set<string>(); let workflowPasses = 0, notApplicableCount = 0, gapCount = 0;
        for (const entry of workflow.cases) {
            assertExactDataObject(entry, ["dimension", "status", "evidenceIds", "explanation"], "conformance case");
            if (!(ACCESSIBILITY_DIMENSIONS as readonly string[]).includes(entry.dimension) || dimensions.has(entry.dimension))
                throw new TypeError("dimension is invalid or duplicated");
            dimensions.add(entry.dimension);
            if (!["pass", "fail", "not-run", "blocked", "not-applicable"].includes(entry.status))
                throw new TypeError("case status is invalid");
            assertFrozenDenseArray(entry.evidenceIds, "evidence IDs");
            if (entry.evidenceIds.length > 32) throw new RangeError("too many evidence IDs");
            const evidence = new Set<string>();
            for (const evidenceId of entry.evidenceIds) {
                boundedText(evidenceId, "evidence ID", 3, 192);
                if (!evidencePattern.test(evidenceId) || evidenceId.includes("..") || evidenceId.includes("//")
                    || evidence.has(evidenceId)) throw new TypeError("evidence ID is invalid or duplicated");
                evidence.add(evidenceId);
            }
            const explanation = entry.explanation === null ? null : boundedText(entry.explanation, "explanation", 8, 512);
            if ((entry.status === "pass" || entry.status === "fail") && evidence.size === 0)
                throw new TypeError("pass and fail require exact evidence");
            if ((entry.status === "not-applicable" || entry.status === "blocked") && explanation === null)
                throw new TypeError("not-applicable and blocked require an explanation");
            if (entry.status === "pass") { workflowPasses++; passCount++; applicableCaseCount++; }
            else if (entry.status === "not-applicable") notApplicableCount++;
            else {
                applicableCaseCount++; gapCount++;
                gaps.push(Object.freeze({ gapId: `a11y-${workflowId}-${entry.dimension}`, workflowId,
                    dimension: entry.dimension, status: entry.status as AccessibilityGap["status"], explanation }));
            }
        }
        if (dimensions.size !== ACCESSIBILITY_DIMENSIONS.length) throw new TypeError("workflow does not cover every dimension");
        workflows.push(Object.freeze({ workflowId, name, passCount: workflowPasses, notApplicableCount, gapCount, complete: gapCount === 0 }));
    }
    workflows.sort((left, right) => left.workflowId < right.workflowId ? -1 : left.workflowId > right.workflowId ? 1 : 0);
    gaps.sort((left, right) => (left.workflowId < right.workflowId ? -1 : left.workflowId > right.workflowId ? 1 : 0)
        || ACCESSIBILITY_DIMENSIONS.indexOf(left.dimension) - ACCESSIBILITY_DIMENSIONS.indexOf(right.dimension));
    return Object.freeze({ policy: "axiom.accessibility-conformance/1", workflowCount: workflows.length, applicableCaseCount,
        passCount, gapCount: gaps.length, complete: gaps.length === 0, workflows: Object.freeze(workflows), gaps: Object.freeze(gaps) });
}
