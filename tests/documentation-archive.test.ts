import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
test("historical documentation archive preserves exact recovery paths and hashes", async () => {
    const manifest = JSON.parse(await readFile("Documentation/archive/historical/ARCHIVE_MANIFEST.json", "utf8")) as {
        format: string;
        entries: readonly {
            original: string;
            archived: string;
            bytes: number;
            sha256: string;
        }[];
    };
    assert.equal(manifest.format, "AXIOM_DOCUMENTATION_ARCHIVE1");
    assert.equal(new Set(manifest.entries.map(entry => entry.original)).size, manifest.entries.length);
    for (const entry of manifest.entries) {
        assert.match(entry.original, /^Documentation\/[A-Z0-9_-]+\.(?:md|json)$/u);
        assert.equal(entry.archived, `Documentation/archive/historical/${entry.original.slice("Documentation/".length)}`);
        await assert.rejects(readFile(entry.original), /ENOENT/u);
        const bytes = await readFile(entry.archived);
        assert.equal(bytes.byteLength, entry.bytes);
        const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes.buffer));
        assert.equal(Array.from(digest, value => value.toString(16).padStart(2, "0")).join(""), entry.sha256);
    }
});
