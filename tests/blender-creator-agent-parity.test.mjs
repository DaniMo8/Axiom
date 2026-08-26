import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
test("creator and compact agent Blender actions converge on identical native controls", async () => {
    const main = await readFile(new URL("../src/app/main.ts", import.meta.url), "utf8"),
        ui = await readFile(new URL("../src/app/blender-pool-workbench-ui.ts", import.meta.url), "utf8");
    for (const [command, control] of [["asset.blender.review", "blender-inspect-candidate"],
        ["asset.blender.publish", "blender-publish-candidate"], ["asset.blender.reject", "blender-reject-candidate"]]) {
        assert.match(main, new RegExp(`id: "${command.replaceAll(".", "\\.")}"[\\s\\S]{0,400}#${control}`, "u"));
        assert.match(ui, new RegExp(`\\.id = "${control}"`, "u"));
    }
    assert.match(main, /invokeAgentAuthoringCommand\(agentAuthoringFacade, id\)/u);
});
