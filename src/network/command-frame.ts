export interface CommandFrameHeader {
    readonly kind: number;
    readonly tick: number;
    readonly ownerSlot: number;
    readonly sequence: number;
    readonly payloadLength: number;
}
function writeUint16(output: Uint8Array, offset: number, value: number): void { output[offset] = value & 255; output[offset + 1] = value >>> 8 & 255; }
function writeUint32(output: Uint8Array, offset: number, value: number): void {
    output[offset] = value & 255;
    output[offset + 1] = value >>> 8 & 255;
    output[offset + 2] = value >>> 16 & 255;
    output[offset + 3] = value >>> 24 & 255;
}
function readUint16(input: Uint8Array, offset: number): number { return input[offset]! | input[offset + 1]! << 8; }
function readUint32(input: Uint8Array, offset: number): number {
    return (input[offset]! | input[offset + 1]! << 8 | input[offset + 2]! << 16
        | input[offset + 3]! << 24) >>> 0;
}
function hashCommandBytes(bytes: Uint8Array, end: number): number {
    let hash = 2166136261;
    for (let index = 0; index < end; index += 1)
        hash = Math.imul(hash ^ bytes[index]!, 16777619) >>> 0;
    return hash;
}
/** AX-NET-001 */
export function calculateCommandFrameLength(payloadLength: number): number {
    if (!Number.isSafeInteger(payloadLength) || payloadLength < 0
        || payloadLength > 65536)
        throw new RangeError("command payload length is invalid");
    return payloadLength + 28;
}
/** AX-NET-002 */
export function writeCommandFrame(output: Uint8Array, kind: number, tick: number, ownerSlot: number, sequence: number, payload: Uint8Array): number {
    if (!(output instanceof Uint8Array) || !(payload instanceof Uint8Array) || output.buffer === payload.buffer
        || output.byteLength !== calculateCommandFrameLength(payload.byteLength) || !Number.isInteger(kind) || kind < 1 || kind > 65535
        || !Number.isInteger(tick) || tick < 0 || tick > 4294967295 || !Number.isInteger(ownerSlot) || ownerSlot < 0 || ownerSlot > 65535
        || !Number.isInteger(sequence) || sequence < 1 || sequence > 4294967295)
        throw new RangeError("command frame input is invalid");
    output[0] = 65;
    output[1] = 88;
    output[2] = 67;
    output[3] = 49;
    writeUint16(output, 4, 1);
    writeUint16(output, 6, kind);
    writeUint32(output, 8, tick);
    writeUint16(output, 12, ownerSlot);
    writeUint16(output, 14, 0);
    writeUint32(output, 16, sequence);
    writeUint32(output, 20, payload.byteLength);
    output.set(payload, 24);
    writeUint32(output, output.byteLength - 4, hashCommandBytes(output, output.byteLength - 4));
    return output.byteLength;
}
/** AX-NET-003 */
export function readCommandFrame(frame: Uint8Array, payloadOutput: Uint8Array): CommandFrameHeader {
    if (!(frame instanceof Uint8Array)
        || !(payloadOutput instanceof Uint8Array) || frame.buffer === payloadOutput.buffer || frame.byteLength < 28 || frame.byteLength > 65564)
        throw new RangeError("command frame storage is invalid");
    const payloadLength = readUint32(frame, 20);
    if (frame[0] !== 65 || frame[1] !== 88
        || frame[2] !== 67 || frame[3] !== 49 || readUint16(frame, 4) !== 1 || readUint16(frame, 14) !== 0 || readUint16(frame, 6) === 0
        || readUint32(frame, 16) === 0 || payloadLength > 65536 || frame.byteLength !== payloadLength + 28 || payloadOutput.byteLength !== payloadLength
        || readUint32(frame, frame.byteLength - 4) !== hashCommandBytes(frame, frame.byteLength - 4))
        throw new RangeError("command frame is invalid");
    const header = Object.freeze({ kind: readUint16(frame, 6), tick: readUint32(frame, 8),
        ownerSlot: readUint16(frame, 12), sequence: readUint32(frame, 16), payloadLength });
    for (let index = 0; index < payloadLength; index += 1)
        payloadOutput[index] = frame[index + 24]!;
    return header;
}
