import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
test("touch authoring uses the ordinary remappable semantic resolver", async () => {
    const [html, binding, semantic] = await Promise.all([readFile("index.html", "utf8"),
        readFile("src/app/input-binding-ui.ts", "utf8"), readFile("src/app/semantic-input-ui.ts", "utf8")]);
    assert.match(html, /id="input-touch-action"[^>]*aria-describedby="input-binding-status"/u);
    assert.match(html, /id="input-binding-alternative"/u);
    assert.match(html, /id="input-touch-stick"[^>]*role="application"/u);
    assert.match(html, /id="input-conflict-browser"[^>]*role="table"/u);
    assert.match(binding, /addSemanticInputAlternative\(state\.semantic/u);
    assert.match(binding, /captureSemanticUiPhysical\(state\.semantic, "Touch:Primary", 1\)/u);
    assert.match(binding, /captureSemanticUiPhysical\(state\.semantic, "Touch:Move:X", x\)/u);
    assert.match(binding, /readSemanticInputBindings/u);
    for (const type of ["pointerup", "pointercancel", "pointerleave"])
        assert.match(binding, new RegExp(type, "u"));
    assert.match(semantic, /return captureSemanticPhysical\(state\.resolver, physical, value\)/u);
});
