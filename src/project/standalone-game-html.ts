import { decodeGameIr, encodeGameIr, type CompiledGameIr } from "./compiled-game-ir.ts";
import { sha256ProjectBytes, type ProjectSha256Adapter } from "./project-digest.ts";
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
/** AX-PRJ-161 */
export async function buildStandaloneGameHtml(ir: CompiledGameIr, adapter: ProjectSha256Adapter): Promise<StandaloneGameHtml> {
    const irBytes
    = encodeGameIr(ir), validated = await decodeGameIr(irBytes, adapter), embedded = safeJson(irBytes), html = "<!doctype html><html lang=\"en\"><head>"
        + "<meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width,initial-scale=1\">"
        + "<meta http-equiv=\"Content-Security-Policy\" content=\"default-src 'none';script-src 'unsafe-inline';"
        + "style-src 'unsafe-inline';img-src data:;media-src data:;connect-src 'none'\">"
        + "<title>Standalone Game</title><style>html{color-scheme:dark}body{font:16px system-ui;margin:2rem;"
        + "background:#111;color:#eee}main{max-width:56rem;margin:auto}code{overflow-wrap:anywhere}</style></head><body>"
        + "<main><h1 id=\"title\">Loading game…</h1><p id=\"status\" role=\"status\"></p><code id=\"entry\"></code></main>"
        + `<script id="game-ir" type="application/json">${embedded}</script><script>(()=>{'use strict';`
        + "const ir=JSON.parse(document.getElementById('game-ir').textContent);"
        + "document.getElementById('title').textContent='Game ready';"
        + "document.getElementById('status').textContent=`${ir.documents.length} authored products loaded offline`;"
        + "document.getElementById('entry').textContent=`Entry ${ir.entryGameKey} · Scene ${ir.startSceneKey}`;"
        + "globalThis.__AX_GAME_READY__=Object.freeze({projectId:ir.projectId,revision:ir.projectRevision,digest:ir.digest});"
        + "})();</script></body></html>", bytes = new TextEncoder().encode(html), digest = await sha256ProjectBytes(bytes, adapter);
    return Object.freeze({ format: "AXSTANDALONE1", bytes, fileName: `${validated.projectId}.html`, digest,
        irDigest: validated.digest, documentCount: validated.documents.length });
}
