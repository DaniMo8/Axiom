import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
test("typed Asset placement is explicit, focusable, and receipt-driven", async () => {
    const [html, main, styles] = await Promise.all([
        readFile("index.html", "utf8"), readFile("src/app/main.ts", "utf8"), readFile("styles.css", "utf8")
    ]);
    assert.match(html, /id="asset-place-active-scene"[^>]*aria-disabled="true"[^>]*aria-describedby="asset-place-active-scene-status"/u);
    assert.equal(/id="asset-place-active-scene"[^>]*\sdisabled(?:\s|>)/u.test(html), false);
    assert.match(html, /id="asset-place-active-scene-status"[^>]*aria-live="polite"[^>]*aria-atomic="true"/u);
    assert.match(html, /class="asset-place-action" aria-busy="false"/u);
    assert.equal(/setPrefabPlacementSelection\(/u.test(main), false);
    assert.match(main, /setAssetLibrarySelectionPublisher\(assetLibraryUi,[\s\S]*capability\.prepare\(/u);
    assert.match(main, /button\.addEventListener\("click",[\s\S]*capability\.commit\(/u);
    assert.match(main, /busy \|\| button\.getAttribute\("aria-disabled"\) === "true"/u);
    assert.match(main, /scene\.sceneId !== sceneId \|\| scene\.revision !== expectedRevision/u);
    assert.match(main, /selectWorkbenchDomain\(workbenchRouter, "world"\); revealWorldSceneEntity/u);
    assert.match(main, /authoring is ready, but Scene playback is not connected yet/u);
    assert.match(main, /needs its Scene component adapter before it can be placed/u);
    assert.match(styles, /button\[aria-disabled="true"\]/u);
    assert.match(styles, /min-height:44px/u);
    assert.match(styles, /@media\(max-width:420px\)/u);
});
test("typed placement projects validation and all current Asset catalog kinds", async () => {
    const main = await readFile("src/app/main.ts", "utf8");
    for (const state of ["modified", "conflict", "invalid", "pending"])
        assert.match(main, new RegExp(`"${state}"`, "u"));
    assert.match(main, /value === "scene" \? "prefab" : value as TypedPlacementAssetKind/u);
    assert.match(main, /record\?\.kind === "model"[\s\S]*record\?\.kind === "prefab"/u);
    assert.match(main, /snapshot\(\), selected, scene\.sceneId, scene\.revision/u);
    assert.match(main, /outcomes\.get\(intentDigest\) \?\? Object\.freeze\(\{ status: "no-outcome"/u);
});
