import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "node:fs/promises";
test("AX-APP-158 event authoring and active readiness ports are unique and accessible", async () => {
    const html = await readFile("index.html", "utf8");
    for (const id of ["event-node-list", "event-node-add", "event-node-type", "event-node-target", "event-node-payload", "event-node-apply",
        "event-node-delete", "event-authoring-status", "project-readiness-status", "project-readiness-blockers"])
        assert.equal((html.match(new RegExp(`id="${id}"`, "gu")) ?? []).length, 1);
    assert.match(html, /id="event-node-list"[^>]*role="listbox"/u);
    assert.match(html, /id="project-readiness-status"[^>]*role="status"/u);
});
test("AX-APP-184 exposes entity and readiness deep-link controls", async () => {
    const html = await readFile("index.html", "utf8"), source = await readFile("src/app/event-authoring-ui.ts", "utf8");
    assert.match(html, /id="event-node-target-reveal"/u);
    assert.match(source, /setEventAuthoringNavigator/u);
    assert.match(source, /dataset\["readinessDomain"\]/u);
});
test("AX-APP-158-160 use candidate compilation and expose blockers without demo branches", async () => {
    const source = await readFile("src/app/event-authoring-ui.ts", "utf8");
    assert.match(source, /compileAuthoredEventProgram\(frozen\)/u);
    assert.match(source, /validateAndStageEventEffect/u);
    assert.match(source, /Project not ready/u);
    assert.match(source, /Capability providers require project configuration/u);
    assert.equal(/\b(?:fps|rts|rpg|bowling)\b|demo-fixture/iu.test(source), false);
    assert.match(source, /removeEventListener/u);
    assert.match(source, /destroyAuthoredEventProgram/u);
});
test("AX-APP-159 makes restored project-defined node types selectable", async () => {
    const source = await readFile("src/app/event-authoring-ui.ts", "utf8");
    assert.match(source, /restoredTypes/u);
    assert.match(source, /state\.type!\.append\(option\)/u);
});
test("AX-APP-351 exposes a frozen generic Event edit command receipt", async () => {
    const source = await readFile("src/app/event-authoring-ui.ts", "utf8");
    assert.match(source, /export function applyEventAuthoringEdit/u);
    assert.match(source, /export function applyEventAuthoringEdges/u);
    assert.match(source, /compileAuthoredEventProgram\(Object\.freeze\(candidate\)\)/u);
    assert.match(source, /\[list, "keydown", onGraphKey\]/u);
    assert.match(source, /applyEventAuthoringEdges\(facade/u);
    assert.match(source, /dataset\["eventPort"\] = "source"/u);
    assert.match(source, /dataset\["eventPort"\] = "target"/u);
    assert.match(source, /dataset\["graphDepth"\]/u);
    assert.match(source, /pendingPortNodeId/u);
    assert.match(source, /outgoing edges/u);
    assert.match(source, /validateAndStageEventEffect\(state\.catalog!/u);
    assert.match(source, /commitCandidate\(state, candidate, candidatePayloads, nodeId/u);
    assert.match(source, /operation: \+\+state\.operation/u);
    assert.match(source, /return Object\.freeze/u);
});
