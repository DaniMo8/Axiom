import assert from "node:assert/strict";
import test from "node:test";
import { createShallowWaterTile, destroyShallowWaterTile, readShallowWaterSnapshot, setShallowWaterActivity } from "../src/environment/shallow-water.ts";
import { createSandHeightfield, destroySandHeightfield, readSandHeightfieldSnapshot, setSandActivity } from "../src/environment/sand-heightfield.ts";
test("AX-WAT-007 publishes idempotent absolute water activity", () => {
    const owner = createShallowWaterTile(1, 100);
    setShallowWaterActivity(owner, .4);
    assert.equal(readShallowWaterSnapshot(owner).totalDepth, 40);
    setShallowWaterActivity(owner, .4);
    assert.equal(readShallowWaterSnapshot(owner).totalDepth, 40);
    setShallowWaterActivity(owner, 0);
    assert.equal(readShallowWaterSnapshot(owner).totalDepth, 0);
    assert.throws(() => setShallowWaterActivity(owner, 2));
    destroyShallowWaterTile(owner);
});
test("AX-SND-007 publishes idempotent absolute sand activity", () => {
    const owner = createSandHeightfield(1, 32, 100);
    setSandActivity(owner, .25);
    assert.equal(readSandHeightfieldSnapshot(owner).totalHeight, 25);
    setSandActivity(owner, .25);
    assert.equal(readSandHeightfieldSnapshot(owner).totalHeight, 25);
    setSandActivity(owner, 0);
    assert.equal(readSandHeightfieldSnapshot(owner).totalHeight, 0);
    assert.throws(() => setSandActivity(owner, -1));
    destroySandHeightfield(owner);
});
