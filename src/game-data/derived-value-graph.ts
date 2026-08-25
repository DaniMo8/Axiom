export type DerivedExpression = Readonly<{
    kind: "constant";
    value: number;
}> | Readonly<{
    kind: "source" | "derived";
    id: string;
}> | Readonly<{
    kind: "add" | "subtract" | "multiply" | "divide" | "min" | "max";
    left: DerivedExpression;
    right: DerivedExpression;
}> | Readonly<{
    kind: "clamp";
    value: DerivedExpression;
    minimum: DerivedExpression;
    maximum: DerivedExpression;
}>;
export interface DerivedValueDefinition {
    readonly id: string;
    readonly expression: DerivedExpression;
}
export interface DerivedValueGraph {
    readonly count: number;
    readonly closed: boolean;
}
export interface DerivedValueEvaluationProfile {
    readonly values: Readonly<Record<string, number>>;
    readonly evaluationOrder: readonly string[];
    readonly operationCount: number;
    readonly cacheHit: boolean;
}
export interface DerivedValueExplanation {
    readonly id: string;
    readonly value: number;
    readonly dependencies: readonly string[];
    readonly operationCount: number;
}
export interface DerivedValueIncrementalReceipt {
    readonly values: Readonly<Record<string, number>>;
    readonly recomputedIds: readonly string[];
    readonly reusedIds: readonly string[];
}
interface State {
    definitions: readonly DerivedValueDefinition[];
    order: readonly string[];
    byId: Map<string, DerivedValueDefinition>;
    cache: WeakMap<object, Omit<DerivedValueEvaluationProfile, "cacheHit">>;
    references: Map<string, readonly string[]>;
    lastSource: Readonly<Record<string, number>> | null;
    lastValues: Readonly<Record<string, number>> | null;
    closed: boolean;
}
const states = new WeakMap<DerivedValueGraph, State>();
const idPattern = /^[a-z][a-z0-9]*(?:[.-][a-z0-9]+)*$/u;
function requireGraph(owner: DerivedValueGraph): State {
    const state = states.get(owner);
    if (state === undefined || state.closed || !Object.isFrozen(owner)) {
        throw new TypeError("derived graph is closed or foreign");
    }
    return state;
}
function cloneFrozen<T>(value: T): T {
    if (Array.isArray(value)) {
        return Object.freeze(value.map(item => cloneFrozen(item))) as T;
    }
    if (typeof value === "object" && value !== null) {
        const output: Record<string, unknown> = {};
        for (const [key, child] of Object.entries(value)) {
            output[key] = cloneFrozen(child);
        }
        return Object.freeze(output) as T;
    }
    return value;
}
function validateExpression(expression: DerivedExpression, derivedIds: ReadonlySet<string>, dependencies: Set<string>, depth: number): void {
    if (!Object.isFrozen(expression) || depth > 64
        || typeof expression !== "object" || expression === null) {
        throw new TypeError("derived expression is invalid");
    }
    switch (expression.kind) {
        case "constant":
            if (!Number.isFinite(expression.value)) {
                throw new RangeError("derived constant is invalid");
            }
            return;
        case "source":
        case "derived":
            if (!idPattern.test(expression.id)) {
                throw new RangeError("derived reference is invalid");
            }
            if (expression.kind === "derived") {
                if (!derivedIds.has(expression.id)) {
                    throw new RangeError("derived reference is missing");
                }
                dependencies.add(expression.id);
            }
            return;
        case "clamp":
            validateExpression(expression.value, derivedIds, dependencies, depth + 1);
            validateExpression(expression.minimum, derivedIds, dependencies, depth + 1);
            validateExpression(expression.maximum, derivedIds, dependencies, depth + 1);
            return;
        default:
            validateExpression(expression.left, derivedIds, dependencies, depth + 1);
            validateExpression(expression.right, derivedIds, dependencies, depth + 1);
    }
}
function evaluate(expression: DerivedExpression, source: Readonly<Record<string, number>>, values: ReadonlyMap<string, number>): number {
    switch (expression.kind) {
        case "constant": return expression.value;
        case "source": {
            const value = source[expression.id];
            if (!Number.isFinite(value)) {
                throw new RangeError(`derived source ${expression.id} is missing`);
            }
            return value!;
        }
        case "derived": return values.get(expression.id)!;
        case "clamp": {
            const value = evaluate(expression.value, source, values);
            const minimum = evaluate(expression.minimum, source, values);
            const maximum = evaluate(expression.maximum, source, values);
            if (minimum > maximum) {
                throw new RangeError("derived clamp bounds are reversed");
            }
            return Math.max(minimum, Math.min(maximum, value));
        }
        default: {
            const left = evaluate(expression.left, source, values);
            const right = evaluate(expression.right, source, values);
            if (expression.kind === "add")
                return left + right;
            if (expression.kind === "subtract")
                return left - right;
            if (expression.kind === "multiply")
                return left * right;
            if (expression.kind === "divide") {
                if (right === 0)
                    throw new RangeError("derived division by zero");
                return left / right;
            }
            return expression.kind === "min"
                ? Math.min(left, right) : Math.max(left, right);
        }
    }
}
/** AX-DER-001 */
export function compileDerivedValueGraph(definitions: readonly DerivedValueDefinition[]): DerivedValueGraph {
    if (!Object.isFrozen(definitions) || definitions.length < 1
        || definitions.length > 1024) {
        throw new RangeError("derived definitions are invalid");
    }
    const byId = new Map<string, DerivedValueDefinition>();
    for (const definition of definitions) {
        if (!Object.isFrozen(definition) || !idPattern.test(definition.id)
            || byId.has(definition.id)) {
            throw new TypeError("derived definition is invalid");
        }
        byId.set(definition.id, definition);
    }
    const dependencies = new Map<string, Set<string>>(), references = new Map<string, readonly string[]>();
    const ids = new Set(byId.keys());
    for (const definition of definitions) {
        const refs = new Set<string>();
        validateExpression(definition.expression, ids, refs, 0);
        dependencies.set(definition.id, refs);
        const all = new Set<string>(), stack: DerivedExpression[] = [definition.expression];
        while (stack.length > 0) {
            const expression = stack.pop()!;
            if (expression.kind === "source")
                all.add(`source:${expression.id}`);
            else if (expression.kind === "derived")
                all.add(`derived:${expression.id}`);
            else if (expression.kind === "clamp")
                stack.push(expression.value, expression.minimum, expression.maximum);
            else if (expression.kind !== "constant") {
                const binary = expression as Extract<DerivedExpression, {
                    left: DerivedExpression;
                }>;
                stack.push(binary.left, binary.right);
            }
        }
        references.set(definition.id, Object.freeze([...all].sort()));
    }
    const order: string[] = [];
    const visiting = new Set<string>();
    const visited = new Set<string>();
    const visit = (id: string): void => {
        if (visiting.has(id))
            throw new Error("derived graph contains a cycle");
        if (visited.has(id))
            return;
        visiting.add(id);
        for (const dependency of [...dependencies.get(id)!].sort())
            visit(dependency);
        visiting.delete(id);
        visited.add(id);
        order.push(id);
    };
    for (const id of [...byId.keys()].sort())
        visit(id);
    const state: State = {
        definitions: Object.freeze([...definitions]),
        order: Object.freeze(order), byId, cache: new WeakMap(), references, lastSource: null, lastValues: null, closed: false,
    };
    const facade = Object.freeze(Object.defineProperties({}, {
        count: { enumerable: true, value: definitions.length },
        closed: { enumerable: true, get: () => state.closed },
    })) as DerivedValueGraph;
    states.set(facade, state);
    return facade;
}
/** AX-DER-002 */
export function evaluateDerivedValueGraph(owner: DerivedValueGraph, source: Readonly<Record<string, number>>): Readonly<Record<string, number>> {
    const state = requireGraph(owner);
    if (!Object.isFrozen(source)) {
        throw new TypeError("derived source snapshot must be frozen");
    }
    const values = new Map<string, number>();
    for (const id of state.order) {
        const value = evaluate(state.byId.get(id)!.expression, source, values);
        if (!Number.isFinite(value)) {
            throw new RangeError("derived result is non-finite");
        }
        values.set(id, value);
    }
    return Object.freeze(Object.fromEntries([...values].sort(([a], [b]) => a.localeCompare(b))));
}
/** AX-DER-007 */
export function profileDerivedValueGraph(owner: DerivedValueGraph, source: Readonly<Record<string, number>>): DerivedValueEvaluationProfile {
    const state = requireGraph(owner);
    if (!Object.isFrozen(source))
        throw new TypeError("derived source snapshot must be frozen");
    const cached = state.cache.get(source);
    if (cached !== undefined)
        return Object.freeze({ ...cached, cacheHit: true });
    const values = evaluateDerivedValueGraph(owner, source), stack: DerivedExpression[] = state.definitions.map(value => value.expression);
    let operationCount = 0;
    while (stack.length > 0) {
        const expression = stack.pop()!;
        operationCount += 1;
        if (expression.kind === "clamp")
            stack.push(expression.value, expression.minimum, expression.maximum);
        else if (["add", "subtract", "multiply", "divide", "min", "max"].includes(expression.kind)) {
            const binary = expression as Extract<DerivedExpression, {
                left: DerivedExpression;
            }>;
            stack.push(binary.left, binary.right);
        }
    }
    const result = Object.freeze({ values, evaluationOrder: Object.freeze([...state.order]), operationCount });
    state.cache.set(source, result);
    return Object.freeze({ ...result, cacheHit: false });
}
/** AX-DER-008 */
export function explainDerivedValueGraph(owner: DerivedValueGraph, source: Readonly<Record<string, number>>): readonly DerivedValueExplanation[] {
    const state = requireGraph(owner), profile = profileDerivedValueGraph(owner, source);
    return Object.freeze(state.order.map(id => {
        const stack: DerivedExpression[] = [state.byId.get(id)!.expression];
        let operationCount = 0;
        while (stack.length > 0) {
            const expression = stack.pop()!;
            operationCount += 1;
            if (expression.kind === "clamp")
                stack.push(expression.value, expression.minimum, expression.maximum);
            else if (expression.kind !== "constant" && expression.kind !== "source" && expression.kind !== "derived") {
                const binary = expression as Extract<DerivedExpression, {
                    left: DerivedExpression;
                }>;
                stack.push(binary.left, binary.right);
            }
        }
        return Object.freeze({ id, value: profile.values[id]!,
            dependencies: Object.freeze([...state.references.get(id)!]), operationCount });
    }));
}
/** AX-DER-009 */
export function evaluateDerivedValueGraphIncremental(owner: DerivedValueGraph, source: Readonly<Record<string, number>>): DerivedValueIncrementalReceipt {
    const state = requireGraph(owner);
    if (!Object.isFrozen(source) || Object.values(source).some(value => !Number.isFinite(value)))
        throw new TypeError("derived incremental source is invalid");
    const changed = new Set<string>();
    if (state.lastSource === null)
        for (const key of Object.keys(source))
            changed.add(`source:${key}`);
    else
        for (const key of new Set([...Object.keys(source), ...Object.keys(state.lastSource)]))
            if (!Object.is(source[key], state.lastSource[key]))
                changed.add(`source:${key}`);
    const values = new Map<string, number>(Object.entries(state.lastValues ?? {})), recomputed: string[] = [], reused: string[] = [];
    for (const id of state.order) {
        const affected = state.lastValues === null || state.references.get(id)!.some(reference => changed.has(reference));
        if (affected) {
            const value = evaluate(state.byId.get(id)!.expression, source, values);
            if (!Number.isFinite(value))
                throw new RangeError("derived result is non-finite");
            values.set(id, value);
            recomputed.push(id);
            changed.add(`derived:${id}`);
        }
        else
            reused.push(id);
    }
    const result = Object.freeze(Object.fromEntries([...values].sort(([a], [b]) => a.localeCompare(b))));
    state.lastSource = Object.freeze({ ...source });
    state.lastValues = result;
    return Object.freeze({ values: result, recomputedIds: Object.freeze(recomputed), reusedIds: Object.freeze(reused) });
}
/** AX-DER-003 */
export function copyDerivedValueDefinitions(owner: DerivedValueGraph): readonly DerivedValueDefinition[] {
    return cloneFrozen(requireGraph(owner).definitions);
}
/** AX-DER-004 */
export function destroyDerivedValueGraph(owner: DerivedValueGraph): void {
    const state = states.get(owner);
    if (state === undefined || !Object.isFrozen(owner)) {
        throw new TypeError("derived graph is foreign");
    }
    if (state.closed)
        return;
    state.byId.clear();
    state.closed = true;
}
