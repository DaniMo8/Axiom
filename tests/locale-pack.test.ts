import test from "node:test";
import assert from "node:assert/strict";
import { createLocalePack, destroyLocalePack, formatLocalizedMessage, pseudoLocalizeText, readLocalePackSnapshot } from "../src/localization/locale-pack.ts";
const messages = Object.freeze([Object.freeze({ id: "ui.greeting", value: "Hello {name}" }), Object.freeze({ id: "ui.items",
        value: Object.freeze({ countKey: "count", one: "{count} item", other: "{count} items" }) })]);
test("AX-LOC-001–005 format text/plurals, diagnostics, pseudo locales, and lifecycle", () => {
    const pack = createLocalePack("en-au", "ltr", messages);
    assert.equal(pack.locale, "en-AU");
    assert.equal(formatLocalizedMessage(pack, "ui.greeting", Object.freeze({ name: "Axiom" })), "Hello Axiom");
    assert.equal(formatLocalizedMessage(pack, "ui.items", Object.freeze({ count: 1 })), "1 item");
    assert.equal(formatLocalizedMessage(pack, "ui.items", Object.freeze({ count: 2 })), "2 items");
    assert.match(pseudoLocalizeText("Open {name}", "ltr"), /^⟦/u);
    assert.match(pseudoLocalizeText("Open", "rtl"), /^\u2067/u);
    assert.equal(readLocalePackSnapshot(pack).messageCount, 2);
    destroyLocalePack(pack);
    destroyLocalePack(pack);
    assert.equal(pack.byteLength, 0);
});
test("AX-LOC-001 rejects hostile templates, duplicates, accessors, and Unicode", () => {
    assert.throws(() => createLocalePack("en", "ltr", Object.freeze([Object.freeze({ id: "bad", value: "{missing" })])), /token/u);
    assert.throws(() => createLocalePack("en",
    "ltr", Object.freeze([Object.freeze({ id: "same", value: "a" }), Object.freeze({ id: "same", value: "b" })])), /definition/u);
    assert.throws(() => createLocalePack("en", "ltr", Object.freeze([Object.freeze({ id: "bad", value: "\ud800" })])), /template/u);
});
test("AX-LOC-002 requires exact frozen variables and contains missing IDs", () => {
    const pack = createLocalePack("en", "ltr", messages), before = readLocalePackSnapshot(pack);
    assert.throws(() => formatLocalizedMessage(pack, "ui.greeting", Object.freeze({ name: "A", extra: true })), /match/u);
    assert.equal(readLocalePackSnapshot(pack).generation, before.generation);
    assert.throws(() => formatLocalizedMessage(pack, "missing", Object.freeze({})), /missing/u);
    assert.equal(readLocalePackSnapshot(pack).missingFormatCount, 1);
    destroyLocalePack(pack);
});
test("AX-LOC-003 preserves variables and validates direction and length", () => {
    const output = pseudoLocalizeText("Camera {axis}", "ltr");
    assert.match(output, /\{axis\}/u);
    assert.throws(() => pseudoLocalizeText("x", "sideways" as "ltr"), /invalid/u);
    assert.throws(() => pseudoLocalizeText("x".repeat(8193), "ltr"), /invalid/u);
});
