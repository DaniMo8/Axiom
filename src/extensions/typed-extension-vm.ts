export interface ExtensionProgram {
    readonly byteLength: number;
    readonly inputCount: number;
    readonly capabilityCount: number;
    readonly closed: boolean;
}
export interface ExtensionProgramSnapshot {
    readonly byteLength: number;
    readonly inputCount: number;
    readonly capabilityCount: number;
    readonly maximumStack: number;
    readonly instructionCount: number;
    readonly maximumEffects: number;
    readonly generation: number;
    readonly pendingEffectCount: number;
    readonly failureCount: number;
    readonly closed: boolean;
}
interface ProgramState {
    code: Uint8Array | null;
    stack: Int32Array | null;
    effects: Int32Array | null;
    readonly inputCount: number;
    readonly capabilityCount: number;
    readonly maximumStack: number;
    readonly instructionCount: number;
    readonly maximumEffects: number;
    generation: number;
    pendingEffectCount: number;
    failureCount: number;
    closed: boolean;
}
const programs = new WeakMap<ExtensionProgram, ProgramState>();
function requireProgram(owner: ExtensionProgram): ProgramState {
    const state = programs.get(owner);
    if (state === undefined || state.closed
        || !Object.isFrozen(owner) || state.code === null || state.stack === null || state.effects === null)
        throw new TypeError("extension program is closed or foreign");
    return state;
}
function operandI32(code: Uint8Array, cursor: number): number {
    return code[cursor]! | code[cursor + 1]! << 8 | code[cursor + 2]! << 16
        | code[cursor + 3]! << 24;
}
function inspectProgram(code:
Uint8Array, inputCount: number, capabilityCount: number, maximumStack: number, maximumInstructions: number, maximumEffects: number): {
    instructions: number;
    effects: number;
} {
    let cursor = 0, depth = 0, peak = 0, instructions = 0, effects = 0, halted = false;
    while (cursor < code.length) {
        const opcode = code[cursor++]!;
        instructions += 1;
        if (instructions > maximumInstructions)
            throw new RangeError("extension instruction quota exceeded");
        if (opcode === 0) {
            halted = true;
            if (cursor !== code.length)
                throw new SyntaxError("extension has trailing bytes");
            break;
        }
        if (opcode === 1) {
            if (cursor + 4 > code.length)
                throw new SyntaxError("extension immediate is truncated");
            cursor += 4;
            depth += 1;
        }
        else if (opcode === 2 || opcode === 8) {
            if (cursor + 2 > code.length)
                throw new SyntaxError("extension index is truncated");
            const index = code[cursor]! | code[cursor + 1]! << 8;
            cursor += 2;
            if (opcode === 2) {
                if (index >= inputCount)
                    throw new RangeError("extension input index is invalid");
                depth += 1;
            }
            else {
                if (index >= capabilityCount)
                    throw new RangeError("extension capability index is invalid");
                if (depth < 1)
                    throw new SyntaxError("extension stack underflow");
                depth -= 1;
                effects += 1;
                if (effects > maximumEffects)
                    throw new RangeError("extension effect quota exceeded");
            }
        }
        else if (opcode >= 3 && opcode <= 6) {
            if (depth < 2)
                throw new SyntaxError("extension stack underflow");
            depth -= 1;
        }
        else if (opcode === 7) {
            if (depth < 3)
                throw new SyntaxError("extension stack underflow");
            depth -= 2;
        }
        else
            throw new SyntaxError("extension opcode is invalid");
        peak = Math.max(peak, depth);
        if (peak > maximumStack)
            throw new RangeError("extension stack quota exceeded");
    }
    if (!halted)
        throw new SyntaxError("extension terminal HALT is missing");
    return { instructions, effects };
}
/** AX-EXT-001 */
export function validateExtensionProgram(bytecode:
Uint8Array, inputCount: number, capabilityCount: number, maximumStack: number, maximumInstructions: number, maximumEffects: number): ExtensionProgram {
    if (!(bytecode instanceof Uint8Array) || bytecode.length < 1
        || bytecode.length > 1048576 || !Number.isInteger(inputCount) || inputCount < 0 || inputCount > 65535
        || !Number.isInteger(capabilityCount) || capabilityCount < 0 || capabilityCount > 65535 || !Number.isInteger(maximumStack)
        || maximumStack < 1 || maximumStack > 1024 || !Number.isInteger(maximumInstructions) || maximumInstructions < 1
        || maximumInstructions > 100000 || !Number.isInteger(maximumEffects) || maximumEffects < 0 || maximumEffects > 4096)
        throw new RangeError("extension program limits are invalid");
    const code = bytecode.slice(), inspected = inspectProgram(code, inputCount, capabilityCount, maximumStack, maximumInstructions, maximumEffects);
    let state: ProgramState;
    const owner = Object
        .freeze(Object.defineProperties({}, { byteLength: { enumerable: true, value: code.length }, inputCount: { enumerable: true, value: inputCount },
        capabilityCount: { enumerable: true, value: capabilityCount }, closed: { enumerable: true, get: () => state.closed } })) as ExtensionProgram;
    state = { code, stack: new Int32Array(maximumStack), effects: new Int32Array(maximumEffects * 2), inputCount, capabilityCount, maximumStack,
        instructionCount: inspected.instructions, maximumEffects, generation: 0, pendingEffectCount: 0, failureCount: 0, closed: false };
    programs.set(owner, state);
    return owner;
}
/** AX-EXT-002 */
export function executeExtensionProgram(owner: ExtensionProgram, inputs: Int32Array): number {
    const state = requireProgram(owner);
    if (!(inputs instanceof Int32Array) || inputs.length !== state.inputCount) {
        state.failureCount += 1;
        throw new RangeError("extension inputs are invalid");
    }
    let cursor = 0, depth = 0, effectCount = 0;
    try {
        while (true) {
            const opcode = state.code![cursor++]!;
            if (opcode === 0)
                break;
            if (opcode === 1) {
                state.stack![depth++] = operandI32(state.code!, cursor);
                cursor += 4;
            }
            else if (opcode === 2) {
                const index = state.code![cursor]! | state.code![cursor + 1]! << 8;
                cursor += 2;
                state.stack![depth++] = inputs[index]!;
            }
            else if (opcode >= 3 && opcode <= 6) {
                const right = state.stack![--depth]!, left = state.stack![depth - 1]!;
                state.stack![depth - 1] = opcode === 3 ? left + right | 0 : opcode === 4 ? left - right | 0 : opcode === 5
                    ? Math.imul(left, right) : left === right ? 1 : 0;
            }
            else if (opcode === 7) {
                const otherwise = state.stack![--depth]!, whenTrue = state.stack![--depth]!, condition = state.stack![depth - 1]!;
                state.stack![depth - 1] = condition !== 0 ? whenTrue : otherwise;
            }
            else {
                const capability = state.code![cursor]! | state.code![cursor + 1]! << 8;
                cursor += 2;
                state.effects![effectCount * 2] = capability;
                state.effects![effectCount * 2 + 1] = state.stack![--depth]!;
                effectCount += 1;
            }
        }
    }
    catch (error) {
        state.failureCount += 1;
        throw error;
    }
    state.pendingEffectCount = effectCount;
    state.generation += 1;
    return effectCount;
}
/** AX-EXT-003 */
export function takeExtensionEffects(owner: ExtensionProgram): Int32Array | null {
    const state = requireProgram(owner);
    if (state.pendingEffectCount === 0)
        return null;
    const result = state.effects!.slice(0, state.pendingEffectCount * 2);
    state.pendingEffectCount = 0;
    return result;
}
/** AX-EXT-004 */
export function readExtensionProgramSnapshot(owner: ExtensionProgram): ExtensionProgramSnapshot {
    const state = requireProgram(owner);
    return Object.freeze({
        byteLength: state.code!.length, inputCount: state.inputCount, capabilityCount: state.capabilityCount, maximumStack: state.maximumStack,
        instructionCount: state.instructionCount, maximumEffects: state.maximumEffects, generation: state.generation,
        pendingEffectCount: state.pendingEffectCount, failureCount: state.failureCount, closed: state.closed
    });
}
/** AX-EXT-005 */
export function destroyExtensionProgram(owner: ExtensionProgram): void {
    const state = programs.get(owner);
    if (state === undefined || !Object.isFrozen(owner))
        throw new TypeError("extension program is foreign");
    if (state.closed)
        return;
    state.code = null;
    state.stack = null;
    state.effects = null;
    state.pendingEffectCount = 0;
    state.closed = true;
}
