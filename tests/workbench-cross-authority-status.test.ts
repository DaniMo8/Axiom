import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
test("all workbench domains publish dirty/history/recovery through one status owner", async () => {
    const main = await readFile("src/app/main.ts", "utf8");
    for (const domain of ["assets", "data", "game", "world"])
        assert.match(main, new RegExp(`domain: "${domain}"`, "u"));
    assert.match(main, /replaceWorkbenchAuthorityStatuses\(workbenchQolUi/u);
    assert.match(main, /worldSceneSession\.undoCount/u);
    assert.match(main, /worldSceneSession\.redoCount/u);
    assert.match(main, /clearInterval\(workbenchAuthorityStatusTimer\)/u);
});
