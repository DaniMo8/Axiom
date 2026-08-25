import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
test("Assets workspace contains compact-desktop content without sacrificing the viewport", async () => {
    const source = await readFile("styles.css", "utf8");
    assert.match(source, /@media\(min-width:1024px\) and \(max-width:1199px\)/u);
    assert.match(source, /data-domain=assets.*#engine-canvas\{left:400px;width:calc\(100% - 400px\)/su);
    assert.match(source, /data-domain=assets.*\.control-panel.*overflow-x:hidden/su);
    assert.match(source, /data-domain=assets.*\.control-row\{display:grid;grid-template-columns:minmax\(0,1fr\) auto/su);
    assert.match(source, /data-domain=assets.*output,.*overflow-wrap:anywhere/su);
    assert.match(source, /data-domain=assets.*textarea\{min-width:0;max-width:100%;width:100%/su);
});
