export type ProjectSha256Adapter = (bytes: Uint8Array) => Promise<ArrayBuffer | Uint8Array>;
function projectDigestHex(bytes: Uint8Array): string {
    return Array.from(bytes, value => value.toString(16).padStart(2, "0")).join("");
}
/** AX-PRJ-005 */
export async function sha256ProjectBytes(bytes: Uint8Array, adapter: ProjectSha256Adapter): Promise<string> {
    if (!(bytes instanceof Uint8Array) || typeof adapter !== "function")
        throw new TypeError("project digest input is invalid");
    const input = bytes.slice();
    const result = await adapter(input);
    const digest = result instanceof Uint8Array ? result : result instanceof ArrayBuffer ? new Uint8Array(result) : undefined;
    if (digest === undefined || digest.byteLength !== 32 || digest.buffer.byteLength < digest.byteOffset + 32)
        throw new TypeError("SHA-256 adapter result is invalid");
    return projectDigestHex(digest);
}
