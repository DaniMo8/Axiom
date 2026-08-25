import assert from "node:assert/strict";
import test from "node:test";
import { createNewProjectEnvelope, decodeProjectFile, encodeProjectFile } from "../src/project/project-document.ts";
const projectId = "017f22e2-79b0-7cc3-98c4-dc0c0c07398f", sceneId = "017f22e2-79b0-7000-8000-000000000001";
test("AX-PRJ-018 creates the exact independent frozen initial project", () => {
    const project = createNewProjectEnvelope(projectId, sceneId, "Opening 😀");
    assert.equal(project.revision, 0);
    assert.equal(project.scenes.length, 1);
    assert.equal(project.scenes[0]!.name, "Opening 😀");
    assert.deepEqual(project.scenes[0]!.payload, { roots: [] });
    assert.deepEqual(project.extensions["axiom.project"], { name: "Opening 😀", createdWith: "0.1.0" });
    assert.ok(Object.isFrozen(project) && Object.isFrozen(project.scenes) && Object.isFrozen(project.scenes[0]!.payload));
});
test("AX-PRJ-018 rejects malformed/duplicate IDs and invalid Unicode/name boundaries", () => {
    for (const args of [["bad", sceneId, "Name"], [projectId, projectId, "Name"], [projectId, sceneId, ""],
        [projectId, sceneId, "x".repeat(257)], [projectId, sceneId, "\ud800"]])
        assert.throws(() => createNewProjectEnvelope(...args as [
            string,
            string,
            string
        ]));
    assert.equal(createNewProjectEnvelope(projectId, sceneId, "x".repeat(256)).scenes[0]!.name.length, 256);
});
test("AX-PRJ-019/020 round-trip deterministic canonical bytes with independent ownership", () => {
    const project = createNewProjectEnvelope(projectId, sceneId, "Project");
    const first = encodeProjectFile(project), second = encodeProjectFile(project), decoded = decodeProjectFile(first);
    assert.deepEqual(first, second);
    assert.equal(new TextDecoder().decode(first)[0], "{");
    assert.deepEqual(decoded, project);
    first.fill(0);
    assert.equal(decoded.projectId, projectId);
    assert.ok(Object.isFrozen(decoded));
});
test("AX-PRJ-020 rejects BOM, whitespace, duplicate/noncanonical JSON, malformed schema, and byte limits", () => {
    const candidates = [new Uint8Array([0xef, 0xbb, 0xbf, 0x7b, 0x7d]), new TextEncoder().encode(" {\"a\":1}"),
        new TextEncoder().encode("{\"a\":1,\"a\":2}"), new TextEncoder().encode("{}"), new Uint8Array(1),
        new Uint8Array(67108865)];
    for (const bytes of candidates)
        assert.throws(() => decodeProjectFile(bytes));
});
test("AX-PRJ-019 rejects caller-mutated and accessor-bearing envelope aliases", () => {
    const source = JSON.parse(new TextDecoder().decode(encodeProjectFile(createNewProjectEnvelope(projectId, sceneId, "Project"))));
    source.revision = -1;
    assert.throws(() => encodeProjectFile(source));
    let calls = 0;
    Object.defineProperty(source, "revision", { enumerable: true, get() { calls += 1; return 0; } });
    assert.throws(() => encodeProjectFile(source));
    assert.equal(calls, 0);
});
