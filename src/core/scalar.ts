/** AX-COR-001 */
export function clampFinite(value: number, minimum: number, maximum: number): number {
    if (!Number.isFinite(value) || !Number.isFinite(minimum) || !Number.isFinite(maximum)) {
        throw new RangeError("clampFinite operands must be finite");
    }
    if (minimum > maximum) {
        throw new RangeError("clampFinite minimum must not exceed maximum");
    }
    return value < minimum ? minimum : value > maximum ? maximum : value;
}
/** AX-COR-002 */
export function nearlyEqual(actual: number, expected: number, absoluteTolerance: number, relativeTolerance: number): boolean {
    if (!Number.isFinite(actual) ||
        !Number.isFinite(expected) ||
        !Number.isFinite(absoluteTolerance) ||
        !Number.isFinite(relativeTolerance) ||
        absoluteTolerance < 0 ||
        relativeTolerance < 0) {
        return false;
    }
    const difference = Math.abs(actual - expected);
    return difference <= Math.max(absoluteTolerance, relativeTolerance * Math.abs(expected));
}
