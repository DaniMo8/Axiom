import assert from "node:assert/strict";
import test from "node:test";
import { compileItemCatalog,
copyItemDefinitions, decodeItemCatalog, destroyItemCatalog, encodeItemCatalog, queryItemDefinition } from "../src/game-data/item-catalog.ts";
const sword = Object.freeze({ id: "00000000000000000000000000000001", key: "weapon.sword", nameMessageKey: "item.sword.name",
    descriptionMessageKey: "item.sword.description", category: "weapon", tags: Object.freeze(["melee", "steel"]), stackLimit: 1,
    assetId: "00000000000000000000000000000002", data: Object.freeze({ damage: 12, "two-handed": false }) });
test("AX-ITM-001–006 compile, query and canonically roundtrip item metadata", () => {
    const catalog = compileItemCatalog(Object.freeze([sword]));
    assert.equal(queryItemDefinition(catalog, "weapon.sword")?.data["damage"], 12);
    const copy = decodeItemCatalog(encodeItemCatalog(catalog));
    assert.deepEqual(copyItemDefinitions(copy), [sword]);
    destroyItemCatalog(copy);
    destroyItemCatalog(catalog);
});
test("item catalog rejects duplicate keys and unsafe numeric metadata", () => {
    assert.throws(() => compileItemCatalog(Object.freeze([sword, Object.freeze({ ...sword, id: "00000000000000000000000000000003" })])));
    assert.throws(() => compileItemCatalog(Object.freeze([Object.freeze({ ...sword, data: Object.freeze({ damage: Infinity }) })])));
});
