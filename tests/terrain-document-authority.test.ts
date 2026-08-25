import assert from "node:assert/strict";
import test from "node:test";
import { applyTerrainDocumentCommand,
compileTerrainDocument, decodeTerrainDocument, encodeTerrainDocument } from "../src/terrain/terrain-document-authority.ts";
test("AX-TER-037–040 own terrain operations and LOD regeneration receipts", () => {
    const document = compileTerrainDocument(Object.freeze({
        version: 1 as const, source: "created", commands: Object.freeze([])
    })), command = Object.freeze({ operation: "water" as const,
        x: 32, z: 32, radius: 64, strength: 2, value: "river", lod: 1 }), result = applyTerrainDocumentCommand(document, command);
    assert.equal(result.receipt.operation, "water");
    assert.ok(result.receipt.dirtyChunks.length > 1);
    assert.deepEqual(decodeTerrainDocument(encodeTerrainDocument(result.document)), result.document);
});
