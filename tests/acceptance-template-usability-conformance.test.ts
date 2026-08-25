import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
test("template runtime owner transitions always replace readiness claims", async () => {
    const main = await readFile("src/app/main.ts", "utf8");
    const adopt = main.indexOf("componentPlayOwner = nextComponentPlayOwner");
    const adoptNavigation = main.indexOf("navigationPlayOwner = nextNavigationPlayOwner", adopt);
    const adoptCombat = main.indexOf("combatPlayOwner = nextCombatPlayOwner", adoptNavigation);
    const publishLive = main.indexOf("replaceEngineCapabilityRegistry(engineCapabilityRegistry, Object.freeze([", adopt);
    const publishBaseline = main.indexOf("else replaceEngineCapabilityRegistry(engineCapabilityRegistry, Object.freeze([", publishLive);
    const destroy = main.indexOf("destroyComponentPlayOwner(previousComponentPlayOwner)", publishBaseline);
    const refresh = main.indexOf("refreshProjectTemplateUi(projectTemplateUi)", destroy);
    assert.ok(adopt >= 0 && publishLive > adopt, "new owner must be adopted before its capabilities are published");
    assert.ok(adoptNavigation > adopt && publishLive > adoptNavigation, "navigation claims must be derived from the adopted navigation owner");
    assert.match(main, /navigationPlayOwner\.capabilities\.map/u);
    assert.ok(adoptCombat > adoptNavigation && publishLive > adoptCombat, "combat claims must be derived from the adopted combat owner");
    assert.match(main, /id: "combat\.damage"[\s\S]*id: "combat\.weapon"/u);
    assert.ok(publishBaseline > publishLive, "RTS/RPG/bowling must restore baseline claims after FPS owner teardown");
    assert.ok(destroy > publishBaseline, "the prior owner must remain live until replacement claims are published");
    assert.ok(refresh > destroy, "readiness UI must refresh after either capability publication branch");
});
test("template Create automation is callable, awaitable and cross-surface fenced", async () => {
    const [templates, main] = await Promise.all([
        readFile("src/app/project-template-ui.ts", "utf8"),
        readFile("src/app/main.ts", "utf8"),
    ]);
    assert.match(templates, /readonly busy: boolean/u);
    assert.match(templates, /ProjectTemplateOperationReceipt/u);
    assert.match(templates, /awaitProjectTemplateOperation/u);
    assert.match(templates, /export async function requestProjectTemplateCreate/u);
    assert.match(templates, /setProjectTemplateBusyPublisher/u);
    assert.match(main, /setProjectTemplateBusyPublisher\(projectTemplateUi, busy => setProjectUiExternalBusy\(projectUi, busy\)\)/u);
});
test("agent Save/Open acceptance is callable and awaitable with owned bytes", async () => {
    const project = await readFile("src/app/project-ui.ts", "utf8");
    assert.match(project, /export interface ProjectUi \{[\s\S]*readonly workspace:[\s\S]*readonly closed:/u);
    assert.equal(/export interface ProjectUi \{[\s\S]{0,300}readonly busy:/u.test(project), false);
    assert.match(project, /ProjectUiOperationReceipt/u);
    assert.match(project, /copyProjectUiOperationReceipt/u);
    assert.match(project, /requestProjectUiSave\(ui: ProjectUi\): Promise<ProjectUiOperationReceipt>/u);
    assert.match(project, /requestProjectUiOpen\(ui: ProjectUi, bytes: Uint8Array\): Promise<ProjectUiOperationReceipt>/u);
    assert.match(project, /awaitProjectUiOperation\(ui: ProjectUi\): Promise<ProjectUiOperationReceipt \| null>/u);
    assert.match(project, /state\.requestOpen\(bytes\.slice\(\)\)/u);
});
test("door and scene-transition claims have production routing and public behavior receipts", async () => {
    const [flow, transition, main] = await Promise.all([
        readFile("src/gameplay/flow-presentation-play-owner.ts", "utf8"),
        readFile("src/gameplay/scene-transition-play-owner.ts", "utf8"),
        readFile("src/app/main.ts", "utf8"),
    ]);
    assert.match(flow, /ports\.setDoorOpen\(triggerEntityId, true\)/u);
    assert.match(transition, /await activateMultiSceneRuntime\(targetSceneId, ports\)/u);
    assert.match(main, /\["event\.door", "event\.objective"\]\.map/u);
    assert.match(main, /id: "flow\.scene-transition"/u);
    assert.match(main, /flowPresentationPlayOwner\.activate\(trigger\.id, true\)/u);
    assert.match(main, /const receipt = flowPresentationPlayOwner\.activate\(trigger\.id, true\)/u);
    assert.match(main, /behavior\["doorOpen"\] = true/u);
    assert.match(main, /await sceneTransitionPlayOwner\.transition\(target\.id\)/u);
    assert.match(main, /const receipt = await sceneTransitionPlayOwner\.transition\(target\.id\)/u);
    assert.match(main, /behavior\["activeSceneId"\] = receipt\.activeSceneId/u);
    assert.match(await readFile("src/app/runtime-document-launch.ts",
    "utf8"), /readonly behavior: Readonly<Record<string, boolean \| number \| string \| null>>/u);
});
test("agent Play acceptance exposes callable launch and copied correlated receipt", async () => {
    const [launch, templates] = await Promise.all([
        readFile("src/app/runtime-document-launch.ts", "utf8"), readFile("src/app/project-template-ui.ts", "utf8"),
    ]);
    assert.match(launch, /RuntimeDocumentPlayReceipt/u);
    assert.match(launch, /composeRuntimeDocumentPlayReceipt/u);
    assert.match(templates, /export async function requestProjectTemplatePlay\(ui: ProjectTemplateUi\): Promise<RuntimeDocumentPlayReceipt>/u);
    assert.match(templates, /export function copyProjectTemplatePlayReceipt\(ui: ProjectTemplateUi\): RuntimeDocumentPlayReceipt \| null/u);
    assert.match(templates, /state\.busy \|\| !state\.report\.ready/u);
    assert.match(templates, /return state\.playReceipt === null \? null : Object\.freeze\(\{ \.\.\.state\.playReceipt, behavior: Object\.freeze/u);
});
test("RTS receipt credits only routed command, formation, production and fog behavior", async () => {
    const main = await readFile("src/app/main.ts", "utf8");
    assert.match(main, /createStrategyEconomyVisibilityOwner\(strategyTypes\)/u);
    for (const capability of ["strategy.production", "strategy.resources", "ui.fog-of-war", "ui.hud", "ui.minimap", "prefab.units"])
        assert.match(main, new RegExp(`id: "${capability.replace(".", "\\.")}"`, "u"));
    assert.match(main, /strategyCommandPlayOwner\.command\(10, 10\)/u);
    assert.match(main, /behavior\["strategyPendingUnits"\] = dispatch\.pendingCount/u);
    assert.match(main, /strategyEconomyVisibilityOwner\.enqueue\(/u);
    assert.match(main, /strategyEconomyVisibilityOwner\.frame\(1\)/u);
    assert.match(main, /behavior\["productionAccepted"\] = accepted/u);
    assert.match(main, /behavior\["fogVisibleCells"\] = frame\.fog\.visibleCount/u);
    assert.match(main, /behavior\["resourceAmount"\] = snapshot\.resourceAmount/u);
    assert.match(main, /behavior\["minimapContacts"\] = snapshot\.minimap\.length/u);
    assert.match(main, /behavior\["hudQueuedJobs"\] = snapshot\.queuedJobs/u);
    assert.match(main, /behavior\["prefabEntityCount"\] = prefab\.entityCount/u);
});
test("repeated RTS Play must not orphan the prior periodic tick owner", async () => {
    const main = await readFile("src/app/main.ts", "utf8"), play = main.indexOf("async template =>"), createTick = main
        .indexOf("strategyTickOwner = createStrategyTickOwner", play), destroyTick = main.indexOf("destroyStrategyTickOwner(strategyTickOwner)", play);
    assert.ok(play >= 0 && createTick > play);
    assert.ok(destroyTick > play && destroyTick < createTick, "Play must destroy the prior interval owner before replacing it");
});
test("RTS win/lose is routed to an exact public outcome and authored node receipt", async () => {
    const [owner, main] = await Promise.all([
        readFile("src/gameplay/strategy-outcome-play-owner.ts", "utf8"), readFile("src/app/main.ts", "utf8"),
    ]);
    assert.match(owner, /capabilities:[\s\S]*\["flow\.win-lose"\]/u);
    assert.match(owner, /outcome: won \? "win"[\s\S]*nodeId: won \? state\.success : state\.failure/u);
    assert.match(main, /strategyOutcomePlayOwner\.resolve\(true\)/u);
    assert.match(main, /behavior\["strategyOutcome"\] = outcome\.outcome/u);
    assert.match(main, /behavior\["strategyOutcomeNodeId"\] = outcome\.nodeId/u);
    assert.match(main, /id: "flow\.win-lose"/u);
});
test("final RTS interaction claims require each exact receipt field in production", async () => {
    const [owner, main] = await Promise.all([
        readFile("src/gameplay/strategy-interaction-play-owner.ts", "utf8"), readFile("src/app/main.ts", "utf8"),
    ]);
    for (const field of ["cameraX", "cameraZ", "zoom", "actionId", "selectedEntityId", "ownerId"])
        assert.match(owner, new RegExp(`readonly ${field}:`, "u"));
    assert.match(main, /strategyInteractionPlayOwner\.interact\(entity\.id\)/u);
    assert.match(main, /behavior\["strategyCameraZoom"\] = receipt\.zoom/u);
    assert.match(main, /behavior\["strategyInputAction"\] = receipt\.actionId/u);
    assert.match(main, /behavior\["strategySelectedEntityId"\] = receipt\.selectedEntityId/u);
    assert.match(main, /behavior\["strategyOwnerId"\] = receipt\.ownerId/u);
    for (const capability of ["camera.strategy", "input.strategy", "strategy.selection", "strategy.ownership"])
        assert.match(main, new RegExp(`id: "${capability.replace(".", "\\.")}"`, "u"));
});
test("RPG typed data and HUD claims map one-to-one to public receipt fields", async () => {
    const main = await readFile("src/app/main.ts", "utf8");
    assert.match(main, /rpgDataPlayOwner\.equipAndRead\(\)/u);
    assert.match(main, /behavior\["equippedItemId"\] = receipt\.equippedItemId/u);
    assert.match(main, /behavior\["health"\] = receipt\.health/u);
    assert.match(main, /behavior\["mana"\] = receipt\.mana/u);
    assert.match(main, /behavior\["hudText"\] = receipt\.hudText/u);
    for (const capability of ["data.equipment", "data.stats", "ui.hud"])
        assert.match(main, new RegExp(`id: "${capability.replace(".", "\\.")}"`, "u"));
    const rpgRegistry = main.slice(main.indexOf("if (rpgDataPlayOwner !== null) replaceEngineCapabilityRegistry"));
    assert.match(rpgRegistry.slice(0, rpgRegistry.indexOf("if (previousComponentPlayOwner")), /id: "flow\.scene-transition"/u);
});
test("RPG controller claims have callable public step receipts", async () => {
    const [owner, main] = await Promise.all([
        readFile("src/gameplay/component-play-owner.ts", "utf8"), readFile("src/app/main.ts", "utf8"),
    ]);
    assert.match(main, /\["input\.semantic-controller", "physics\.character-controller"\]/u);
    assert.match(owner, /readonly step: \(tick: number, deltaSeconds: number\) => PlayControllerSnapshot/u);
    assert.match(main, /componentPlayOwner\.step\(0, 1 \/ 60\)/u);
    assert.match(main, /behavior\["playerInputTick"\] = receipt\.tick/u);
    assert.match(main, /behavior\["characterGeneration"\] = receipt\.generation/u);
    const rpgRegistry = main.slice(main.indexOf("if (rpgDataPlayOwner !== null) replaceEngineCapabilityRegistry"));
    const exact = rpgRegistry.slice(0, rpgRegistry.indexOf("if (previousComponentPlayOwner"));
    assert.match(exact, /id: "input\.player"/u);
    assert.match(exact, /id: "physics\.character"/u);
});
test("RPG flow and animation receipts expose every exact effect including ending node", async () => {
    const main = await readFile("src/app/main.ts", "utf8");
    for (const mapping of [
        /behavior\["dialogue"\] = receipt\.dialogue/u, /behavior\["questActive"\] = receipt\.questActive/u,
        /behavior\["encounterActive"\] = receipt\.encounterActive/u, /behavior\["cinematic"\] = receipt\.cinematic/u,
        /behavior\["campaignFlag"\] = receipt\.campaignFlag/u, /behavior\["animationState"\] = receipt\.state/u,
        /behavior\["animationClipId"\] = receipt\.clipId/u,
    ])
        assert.match(main, mapping);
    assert.match(main, /behavior\["endingNodeId"\] = receipt\.endingNodeId/u);
    assert.match(main, /id: "flow\.ending"/u);
});
test("Bowling final-four claims expose exact correlated public identities", async () => {
    const [main, owner] = await Promise.all([
        readFile("src/app/main.ts", "utf8"), readFile("src/gameplay/bowling-round-play-owner.ts", "utf8"),
    ]);
    for (const mapping of [
        /behavior\["ballReleased"\] = receipt\.inputReleased/u,
        /behavior\["angularSpeed"\] = receipt\.angularSpeed/u,
        /behavior\["settled"\] = receipt\.settled/u,
        /behavior\["score"\] = receipt\.score/u,
        /behavior\["roundStatus"\] = receipt\.roundStatus/u,
        /behavior\["scorecard"\] = receipt\.scorecard/u,
        /behavior\["rackPrefabId"\] = receipt\.rackPrefabId/u,
        /behavior\["pinInstanceIds"\] = receipt\.pinInstanceIds/u,
        /behavior\["compoundBodyIds"\] = receipt\.compoundBodyIds/u,
        /behavior\["contactingPairs"\] = receipt\.contactingPairs/u,
        /behavior\["replayId"\] = receipt\.replayId/u,
        /behavior\["replayFrame"\] = receipt\.replayFrame/u,
        /behavior\["replayBytes"\] = receipt\.replayBytes/u,
    ])
        assert.match(main, mapping);
    for (const capability of ["data.derived-scoring", "event.round-flow", "input.ball", "physics.angular-body",
        "physics.settle-events", "ui.scorecard"])
        assert.match(main, new RegExp(`id: "${capability.replace(".", "\\.")}"`, "u"));
    for (const capability of ["physics.compound-collider", "physics.contact-events", "physics.replay", "prefab.rack"])
        assert.match(main, new RegExp(`id: "${capability.replace(".", "\\.")}"`, "u"));
    assert.match(owner, /complete \? scoreTenPinGame/u);
    assert.match(owner, /state\.rolls\.reduce/u);
    assert.equal(/scoreTenPinGame\(createTenPinScoringRuleAsset\(\), Object\.freeze\(\[10\]\)\)/u.test(owner), false);
    for (const exactEvidence of ["rackPrefabId", "pinInstanceIds", "compoundBodyIds", "contactingPairs", "replayId", "replayFrame"])
        assert.match(main, new RegExp(`behavior\\["${exactEvidence}"\\]`, "u"));
});
test("agent active-debug acceptance exposes callable frozen control receipts", async () => {
    const [debug, main] = await Promise.all([
        readFile("src/app/event-debug-ui.ts", "utf8"), readFile("src/app/main.ts", "utf8"),
    ]);
    assert.match(debug, /bindEventDebugUiToAuthoredNodes/u);
    assert.match(main, /bindEventDebugUiToAuthoredNodes\(eventDebugUi, copyRuntimeDocumentEventNodes\(candidate\), entry\.id\)/u);
    assert.match(debug, /setEventDebugUiBreakpoint\(owner: EventDebugUi[\s\S]*\): EventDebugControlReceipt/u);
    assert.match(debug, /seekEventDebugUi\(owner: EventDebugUi, eventId: string\): EventDebugControlReceipt/u);
    assert.match(debug, /stepEventDebugUi\(owner: EventDebugUi, context: EventDebugContext\): EventDebugReceipt/u);
    assert.match(debug, /return Object\.freeze\(\{ \.\.\.receipt \}\)/u);
});
