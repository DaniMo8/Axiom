import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
    commitComposition, destroyComposition, issueSource, prepareComposition,
    releaseComposition, sourceStatus, type SourceOwner,
} from "./prepare-atomic-composition.ts";

interface Fixture {
    projectId: string;
    game: SourceOwner;
    scene: SourceOwner;
    asset: SourceOwner;
    data: SourceOwner;
    blob: SourceOwner;
    failpoints: unknown;
}
function fixture(projectId = "project-v3"): Fixture {
    const game = issueSource(projectId, "game"), scene = issueSource(projectId, "scene");
    const asset = issueSource(projectId, "asset"), data = issueSource(projectId, "data");
    const blob = issueSource(projectId, "blob");
    return { projectId, game, scene, asset, data, blob, failpoints: undefined };
}
function statuses(value: ReturnType<typeof fixture>): string[] {
    return [value.game, value.scene, value.asset, value.data, value.blob].map(sourceStatus);
}

test("v3 terminal reservation supports release, commit, replay fencing and idempotent destroy", () => {
    const released = fixture(), release = prepareComposition(released);
    assert.deepEqual(statuses(released), Array(5).fill("reserved"));
    releaseComposition(release);
    assert.deepEqual(statuses(released), Array(5).fill("live"));
    assert.throws(() => releaseComposition(release), /unavailable/u);
    const committed = fixture("project-commit"), preparation = prepareComposition(committed);
    const owner = commitComposition(preparation);
    assert.deepEqual(statuses(committed), Array(5).fill("consumed"));
    assert.throws(() => commitComposition(preparation), /unavailable/u);
    destroyComposition(owner);
    destroyComposition(owner);
});

test("all phase failpoints leave every source live", () => {
    for (const phase of ["afterSnapshot", "afterValidation", "afterRegistration"] as const) {
        const value = fixture(`project-${phase}`);
        value.failpoints = { [phase]: true };
        assert.throws(() => prepareComposition(value), new RegExp(`failpoint:${phase}`, "u"));
        assert.deepEqual(statuses(value), Array(5).fill("live"));
    }
});

test("request and failpoint accessors are rejected without invocation or reservation", () => {
    const value = fixture("project-getter"), requestGetter = { count: 0 }, failGetter = { count: 0 };
    Object.defineProperty(value, "game", { enumerable: true, get() { requestGetter.count++; return value.game; } });
    assert.throws(() => prepareComposition(value), /accessors/u);
    assert.equal(requestGetter.count, 0);
    const second = fixture("project-fail-getter"), failpoints = {};
    Object.defineProperty(failpoints, "afterSnapshot", {
        enumerable: true, get() { failGetter.count++; return true; },
    });
    second.failpoints = failpoints;
    assert.throws(() => prepareComposition(second), /failpoint/u);
    assert.equal(failGetter.count, 0);
    assert.deepEqual(statuses(second), Array(5).fill("live"));
});

test("Proxy trap throw and reentrancy complete before any reservation", () => {
    const value = fixture("project-proxy"), observations: string[][] = [];
    const proxy = new Proxy(value, {
        ownKeys(target) {
            observations.push(statuses(target));
            throw new Error("proxy-trap");
        },
    });
    assert.throws(() => prepareComposition(proxy), /proxy-trap/u);
    assert.deepEqual(observations, [Array(5).fill("live")]);
    assert.deepEqual(statuses(value), Array(5).fill("live"));
    const recursive = fixture("project-recursive-proxy");
    let recursiveFailure = "";
    const recursiveProxy = new Proxy(recursive, {
        ownKeys(target) {
            try { prepareComposition(target); }
            catch (error) { recursiveFailure = (error as Error).message; }
            throw new Error("recursive-proxy-trap");
        },
    });
    assert.throws(() => prepareComposition(recursiveProxy), /recursive-proxy-trap/u);
    assert.match(recursiveFailure, /reentrant/u);
    assert.deepEqual(statuses(recursive), Array(5).fill("live"));
    const retry = prepareComposition(recursive);
    releaseComposition(retry);
    assert.deepEqual(statuses(recursive), Array(5).fill("live"));
});

test("foreign, wrong-domain, cross-Project and stale sources reserve nothing", () => {
    const foreign = fixture("project-foreign");
    (foreign as unknown as Record<string, unknown>)["game"] = Object.freeze({});
    assert.throws(() => prepareComposition(foreign), /not live/u);
    assert.deepEqual(statuses({ ...foreign, game: foreign.scene } as ReturnType<typeof fixture>),
        Array(5).fill("live"));
    const wrong = fixture("project-wrong");
    (wrong as unknown as Record<string, unknown>)["game"] = wrong.scene;
    assert.throws(() => prepareComposition(wrong), /relationship/u);
    assert.deepEqual(statuses({ ...wrong, game: wrong.scene } as ReturnType<typeof fixture>),
        Array(5).fill("live"));
    const cross = fixture("project-cross"), other = issueSource("other-project", "blob");
    (cross as unknown as Record<string, unknown>)["blob"] = other;
    assert.throws(() => prepareComposition(cross), /relationship/u);
    assert.equal(sourceStatus(other), "live");
    const stale = fixture("project-stale"), first = prepareComposition(stale);
    assert.throws(() => prepareComposition(stale), /not live/u);
    releaseComposition(first);
});

test("terminal reservation tail contains only unrolled assignments and return", () => {
    const path = new URL("./prepare-atomic-composition.ts", import.meta.url) as unknown as string;
    const source = readFileSync(path, "utf8");
    const start = source.indexOf('    game.status = "reserved";');
    const end = source.indexOf("\n}", start);
    assert.ok(start >= 0 && end > start);
    const tail = source.slice(start, end).trim().split(/\r?\n/u).map(line => line.trim());
    assert.deepEqual(tail, [
        'game.status = "reserved";', 'scene.status = "reserved";', 'asset.status = "reserved";',
        'data.status = "reserved";', 'blob.status = "reserved";', "return preparation;",
    ]);
});

test("sourceStatus rejects a foreign owner instead of invoking scalar accessors", () => {
    let count = 0;
    const foreign = Object.defineProperty({}, "status", { get() { count++; return "live"; } });
    assert.throws(() => sourceStatus(foreign as SourceOwner));
    assert.equal(count, 0);
});
