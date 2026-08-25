import { spawnSync } from "node:child_process";

const run = (command, args) => {
    const result = spawnSync(command, args, { cwd: process.cwd(), stdio: "inherit", windowsHide: true });
    if (result.status !== 0) throw new Error(`${command} ${args.join(" ")} failed with status ${result.status ?? "unknown"}`);
};

run(process.execPath, ["--experimental-strip-types", "--test",
    "tests/game-document-authoring-workspace.test.ts", "tests/data-table-friendly-authoring.test.ts",
    "tests/multi-scene-authority.test.ts", "tests/asset-reference-workflow-closure.test.ts",
    "tests/native-play-readiness.test.ts", "tests/controller-play-lifecycle.test.ts",
    "tests/project-ui-change.test.ts", "tests/project-ui-save-location.test.ts",
    "tests/summit-reference-release.test.mjs"]);
run(process.execPath, ["tools/verify-browser.mjs"]);
