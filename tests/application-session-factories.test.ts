import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
test("top-level application owners are constructed only through isolated factories", async () => {
    const [main, factories, lifecycle] = await Promise.all([readFile("src/app/main.ts", "utf8"),
        readFile("src/app/application-session-factories.ts", "utf8"), readFile("src/app/runtime-safety.ts", "utf8")]);
    for (const factory of ["createHubApplicationSession", "createAssetViewerApplicationSession", "createProjectApplicationSession"])
        assert.match(main, new RegExp(factory, "u"));
    for (const initializer of ["initializeFrontendHub", "initializeAssetViewerUi", "initializeProjectUi"])
        assert.match(factories, new RegExp(initializer, "u"));
    assert.match(lifecycle, /persisted === true[\s\S]*return/u);
    assert.equal(/initialize(?:FrontendHub|AssetViewerUi|ProjectUi)\(document\)/u.test(main), false);
});
