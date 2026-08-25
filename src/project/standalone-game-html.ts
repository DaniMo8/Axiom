import { decodeGameIr, encodeGameIr, type CompiledGameIr } from "./compiled-game-ir.ts";
import { sha256ProjectBytes, type ProjectSha256Adapter } from "./project-digest.ts";
import { validateProjectRuntimeBundle, type ProjectRuntimeBundle } from "./project-runtime-bundle.ts";
export { start as startSummitRushStandalone } from "./summit-rush-standalone-entry.ts";
export interface StandaloneGameHtml {
    readonly format: "AXSTANDALONE1";
    readonly bytes: Uint8Array;
    readonly fileName: string;
    readonly digest: string;
    readonly irDigest: string;
    readonly documentCount: number;
}
function safeJson(bytes: Uint8Array): string {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes).replace(/</gu, "\\u003c").replace(/&/gu, "\\u0026");
}
const BASE64 = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
function base64(bytes: Uint8Array): string {
    let result = "";
    for (let index = 0; index < bytes.length; index += 3) {
        const a = bytes[index]!, b = bytes[index + 1], c = bytes[index + 2], value = a << 16 | (b ?? 0) << 8 | (c ?? 0);
        result += BASE64[(value >>> 18) & 63]! + BASE64[(value >>> 12) & 63]!
            + (b === undefined ? "=" : BASE64[(value >>> 6) & 63]!) + (c === undefined ? "=" : BASE64[value & 63]!);
    }
    return result;
}
/** AX-PRJ-161 */
export async function buildStandaloneGameHtml(ir: CompiledGameIr, adapter: ProjectSha256Adapter,
runtimeBundle?: ProjectRuntimeBundle): Promise<StandaloneGameHtml> {
    const irBytes
    = encodeGameIr(ir), validated = await decodeGameIr(irBytes, adapter), embedded = safeJson(irBytes), runtime = runtimeBundle === undefined
        ? undefined : validateProjectRuntimeBundle(runtimeBundle);
    if (runtime !== undefined && runtime.projectId !== validated.projectId)
        throw new Error("standalone runtime bundle Project authority is mismatched");
    const imports = runtime === undefined ? "" : `<script type="importmap">${JSON.stringify({ imports: Object.fromEntries(runtime.modules
        .map(module => [module.id, `data:text/javascript;charset=utf-8,${encodeURIComponent(module.source)}`])) })}</script>`, blobs = runtime === undefined
        ? "{}" : JSON.stringify(Object.fromEntries(runtime.blobs.map(blob => [blob.id,
            `data:${blob.mime};base64,${base64(blob.bytes)}`]))), bootstrap = runtime === undefined
        ? "document.getElementById('title').textContent='Game ready';"
            + "document.getElementById('status').textContent=`${ir.documents.length} authored products loaded offline`;"
            + "document.getElementById('entry').textContent=`Entry ${ir.entryGameKey} · Scene ${ir.startSceneKey}`;"
            + "globalThis.__AX_GAME_READY__=Object.freeze({projectId:ir.projectId,revision:ir.projectRevision,digest:ir.digest});"
        : `globalThis.__AX_RUNTIME_BLOBS__=Object.freeze(${blobs});import(${JSON.stringify(runtime.entryModuleId)}).then(module=>{`
            + "if(typeof module.start!=='function')throw new TypeError('runtime entry has no start function');"
            + "return module.start(Object.freeze({document,ir,blobs:globalThis.__AX_RUNTIME_BLOBS__}));}).then(()=>{"
            + "document.getElementById('title').textContent='Running';globalThis.__AX_GAME_RUNNING__=true;}).catch(error=>{"
            + "document.getElementById('title').textContent='Game failed safely';document.getElementById('status').textContent="
            + "error instanceof Error?error.message:'Unknown runtime failure';});", html = "<!doctype html><html lang=\"en\"><head>"
        + "<meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width,initial-scale=1\">"
        + "<meta http-equiv=\"Content-Security-Policy\" content=\"default-src 'none';script-src 'unsafe-inline' data:;"
        + "style-src 'unsafe-inline';img-src data:;media-src data:;connect-src 'none'\">"
        + imports
        + "<title>Standalone Game</title><style>html{color-scheme:dark}body{font:16px system-ui;margin:2rem;"
        + "background:#111;color:#eee}main{max-width:56rem;margin:auto}code{overflow-wrap:anywhere}</style></head><body>"
        + "<main><h1 id=\"title\">Loading game…</h1><p id=\"status\" role=\"status\"></p><code id=\"entry\"></code></main>"
        + `<script id="game-ir" type="application/json">${embedded}</script><script>(()=>{'use strict';`
        + "const ir=JSON.parse(document.getElementById('game-ir').textContent);" + bootstrap
        + "})();</script></body></html>", bytes = new TextEncoder().encode(html), digest = await sha256ProjectBytes(bytes, adapter);
    return Object.freeze({ format: "AXSTANDALONE1", bytes, fileName: `${validated.projectId}.html`, digest,
        irDigest: validated.digest, documentCount: validated.documents.length });
}
