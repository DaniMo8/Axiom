import assert from "node:assert/strict";
import test from "node:test";
import {
    commitCoLocatedComposition, copyCoLocatedBytes, destroyCoLocatedComposition,
    inspectCoLocatedBlobOwner, inspectCoLocatedComposition, inspectCoLocatedDomainOwner,
    issueCoLocatedBlobOwner, issueCoLocatedDomainOwner, prepareCoLocatedComposition,
    releaseCoLocatedComposition
} from "./co-located-native-project-composition.ts";
const projectId = "project:test", sha = "a".repeat(64);
function fixture() {
    const make = (domain: "game" | "scene" | "asset" | "data") => issueCoLocatedDomainOwner({
        projectId, domain, revision: 4, generation: 3, digest: sha,
        bytes: new Uint8Array([domain.length])
    });
    const game = make("game"), scene = make("scene"), asset = make("asset"), data = make("data");
    const blob = issueCoLocatedBlobOwner({
        projectId, generation: 5, digest: "b".repeat(64),
        bytes: new Uint8Array([9])
    });
    return {
        game, scene, asset, data, blob,
        request: { projectId, revision: 6, generation: 5, game, scene, asset, data, blob }
    };
}
test("co-located nominal authority jointly activates and is replay/destroy safe", () => {
    const f = fixture(), p = prepareCoLocatedComposition(f.request), owner = commitCoLocatedComposition(p);
    assert.equal(inspectCoLocatedComposition(owner).projectId, projectId);
    assert.deepEqual(copyCoLocatedBytes(owner, "blob"), new Uint8Array([9]));
    assert.throws(() => commitCoLocatedComposition(p), /committed/u);
    destroyCoLocatedComposition(owner); destroyCoLocatedComposition(owner);
    assert.throws(() => inspectCoLocatedComposition(owner), /inactive/u);
});
test("release restores every owner", () => {
    const f = fixture(), p = prepareCoLocatedComposition(f.request); releaseCoLocatedComposition(p);
    for(const owner of [f.game, f.scene, f.asset, f.data])
        assert.equal(inspectCoLocatedDomainOwner(owner), "live");
    assert.equal(inspectCoLocatedBlobOwner(f.blob), "live");
});
test("late Blob failure leaves all domains live", () => {
    const f = fixture(), foreign = issueCoLocatedBlobOwner({
        projectId: "other", generation: 5,
        digest: sha, bytes: new Uint8Array()
    });
    assert.throws(() => prepareCoLocatedComposition({ ...f.request, blob: foreign }), /relationship/u);
    for(const owner of [f.game, f.scene, f.asset, f.data])
        assert.equal(inspectCoLocatedDomainOwner(owner), "live");
});
test("post-registration failpoint cleans every owner and keeps composition inactive", () => {
    const f = fixture();
    assert.throws(() => prepareCoLocatedComposition({
        ...f.request,
        failpoints: { afterInactiveRegistration: true }
    }), /injected/u);
    for(const owner of [f.game, f.scene, f.asset, f.data])
        assert.equal(inspectCoLocatedDomainOwner(owner), "live");
    assert.equal(inspectCoLocatedBlobOwner(f.blob), "live");
});
test("cleanup reports aggregate failures while completing cleanup", () => {
    const f = fixture();
    assert.throws(() => prepareCoLocatedComposition({
        ...f.request, failpoints: {
            afterInactiveRegistration: true, cleanupDomains: true, cleanupBlob: true,
            cleanupComposition: true
        }
    }), (error: unknown) => error instanceof Error
        && /cleanup-domains,cleanup-blob,cleanup-composition/u.test(error.message));
    for(const owner of [f.game, f.scene, f.asset, f.data])
        assert.equal(inspectCoLocatedDomainOwner(owner), "live");
    assert.equal(inspectCoLocatedBlobOwner(f.blob), "live");
});
test("post-first-flip source is fixed assignments only", () => {
    const source = commitCoLocatedComposition.toString();
    const tail = source.slice(source.indexOf('game.status = "consumed"'));
    assert.equal(/WeakMap|\.get\(|for\s*\(|for\s+of|\.map\(|\.reduce\(|new\s|throw|Object\.|\[/.test(tail), false);
    const assignmentSequence = /game\.status = "consumed";\s*scene\.status = "consumed";\s*asset\.status = "consumed";/u;
    const activationSequence = /data\.status = "consumed";\s*blob\.status = "consumed";\s*composition\.active = true;/u;
    assert.match(tail, assignmentSequence);
    assert.match(tail, activationSequence);
    assert.match(tail, /state\.status = "committed";\s*return owner;/u);
});
