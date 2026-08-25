import assert from "node:assert/strict";
import test from "node:test";
import { composeNativePlayReadinessProblems } from "../src/app/native-play-readiness.ts";

const scene = "01890f72-7b2c-7cc8-98c4-dc0c0c07398f", missing = "01890f73-7b2c-7cc8-98c4-dc0c0c07398f";
const project = (payload: unknown) => Object.freeze({ magic: "AXIOM_PROJECT" as const, schemaVersion: 1 as const,
    projectId: "01890f70-7b2c-7cc8-98c4-dc0c0c07398f", revision: 0, worlds: Object.freeze([]),
    scenes: Object.freeze([Object.freeze({ id: scene, name: "Main", kind: "scene", payload: Object.freeze({}) })]),
    assets: Object.freeze([]), gameplay: Object.freeze([Object.freeze({ id: "01890f71-7b2c-7cc8-98c4-dc0c0c07398f",
        name: "Game", kind: "axiom.game-document", payload })]), data: Object.freeze([]), extensions: Object.freeze({}), blobs: Object.freeze([]) });
const game = (startSceneId = scene) => Object.freeze({ format: "AXGAME1" as const, startSceneId,
    inputActions: Object.freeze([Object.freeze({ id: "move", label: "Move", bindings: Object.freeze(["KeyW"]) })]),
    objectives: Object.freeze([Object.freeze({ id: "finish", label: "Finish", winWhen: "completed" as const })]),
    hud: Object.freeze({ text: "Finish", bindingDataId: null }),
    audio: Object.freeze({ musicAssetId: null, captionsEnabled: true, captionDataId: null }) });

test("AX-APP-584 performs structural native Play readiness without mutating authoring", () => {
    const ready = project(game()), before = JSON.stringify(ready);
    assert.deepEqual(composeNativePlayReadinessProblems(ready), Object.freeze([]));
    assert.equal(JSON.stringify(ready), before);
    const problems = composeNativePlayReadinessProblems(project(game(missing)));
    assert.equal(problems.length, 1);
    assert.match(problems[0]!.message, /Start Scene is missing/u);
});

test("production Play capture publishes readiness to Problems before lifecycle handlers", async () => {
    const source = await import("node:fs/promises").then(module => module.readFile("src/app/main.ts", "utf8"));
    assert.match(source, /composeNativePlayReadinessProblems\(projectUi\.workspace\.project\)/u);
    assert.match(source, /replaceWorkbenchProblems\(workbenchProblems, problems\)[\s\S]*stopImmediatePropagation/u);
    assert.match(source, /addEventListener\("click", nativePlayPreflight, \{ capture: true \}\)/u);
});
