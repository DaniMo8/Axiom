import assert from "node:assert/strict";
import test from "node:test";
import { canonicalizeProjectValue, decodeCanonicalProjectValue } from "../src/project/project-canonical.ts";
const limits = { maximumDepth: 8, maximumNodes: 100, maximumStringCodeUnits: 64, maximumOutputBytes: 1024 };
test("AX-PRJ-003 produces stable ordered JCS-domain text without source mutation", () => {
    const source = { z: 3, a: [true, null, -0, 1e+30, "😀"] };
    const before = JSON.stringify(source);
    assert.equal(canonicalizeProjectValue(source, limits), '{"a":[true,null,0,1e+30,"😀"],"z":3}');
    assert.equal(JSON.stringify(source), before);
    const reordered = Object.assign(Object.create(null), { a: [true, null, 0, 1e+30, "😀"], z: 3 });
    assert.equal(canonicalizeProjectValue(reordered, limits), canonicalizeProjectValue(source, limits));
});
test("AX-PRJ-003 follows RFC 8785 UTF-16 property ordering and number serialization", () => {
    const source = { "€": "Euro Sign", "\r": "Carriage Return", "דּ": "Hebrew Letter Dalet With Dagesh",
        "1": "One", "😀": "Emoji: Grinning Face", "\u0080": "Control", "ö": "Latin Small Letter O With Diaeresis",
        numbers: [333333333.33333329, 1e30, 4.50, 2e-3, 1e-27] };
    const expected = '{"\\r":"Carriage Return","1":"One","numbers":[333333333.3333333,1e+30,4.5,0.002,1e-27],'
        + '"":"Control","ö":"Latin Small Letter O With Diaeresis","€":"Euro Sign",'
        + '"😀":"Emoji: Grinning Face","דּ":"Hebrew Letter Dalet With Dagesh"}';
    assert.equal(canonicalizeProjectValue(source, { ...limits, maximumNodes: 200, maximumOutputBytes: 4096 }), expected);
});
test("AX-PRJ-003 rejects hostile types, Unicode, descriptors, arrays, cycles, and prototypes without invoking getters", () => {
    let getterCalls = 0;
    const accessor = Object.defineProperty({}, "x", { enumerable: true, get() { getterCalls += 1; return 1; } });
    const hole = new Array(1);
    const adorned = [1];
    Object.defineProperty(adorned, "hidden", { value: 2 });
    const cycle: unknown[] = [];
    cycle.push(cycle);
    const cases: unknown[] = [undefined, 1n, Symbol("x"), () => 1, Number.NaN, Infinity, "\ud800", "\udc00", accessor,
        hole, adorned, cycle, new Date(0), { x: undefined }];
    for (const value of cases)
        assert.throws(() => canonicalizeProjectValue(value, limits));
    assert.equal(getterCalls, 0);
});
test("AX-PRJ-003 enforces depth, node, string, byte, and configuration limits", () => {
    assert.throws(() => canonicalizeProjectValue([[[1]]], { ...limits, maximumDepth: 2 }), /structure/);
    assert.throws(() => canonicalizeProjectValue([1, 2, 3], { ...limits, maximumNodes: 3 }), /structure/);
    assert.throws(() => canonicalizeProjectValue("abcd", { ...limits, maximumStringCodeUnits: 3 }), /string/);
    assert.throws(() => canonicalizeProjectValue("😀😀", { ...limits, maximumOutputBytes: 5 }), /byte/);
    assert.throws(() => canonicalizeProjectValue({}, { ...limits, maximumDepth: 0 }), /limits/);
});
test("AX-PRJ-004 accepts exact canonical UTF-8 and returns independent owned data", () => {
    const bytes = new TextEncoder().encode('{"a":[1,"😀"],"b":true}');
    const decoded = decodeCanonicalProjectValue(bytes, limits) as {
        a: unknown[];
        b: boolean;
    };
    assert.deepEqual(decoded, { a: [1, "😀"], b: true });
    decoded.a[0] = 99;
    assert.equal(new TextDecoder().decode(bytes), '{"a":[1,"😀"],"b":true}');
});
test("AX-PRJ-004 rejects BOM, malformed UTF-8/JSON, whitespace, key order, duplicates, and noncanonical numbers", () => {
    const encoder = new TextEncoder();
    const cases = [new Uint8Array([0xef, 0xbb, 0xbf, 0x7b, 0x7d]), new Uint8Array([0xc3, 0x28]), encoder.encode('{'),
        encoder.encode('{ "a":1}'), encoder.encode('{"b":1,"a":2}'), encoder.encode('{"a":1,"a":2}'), encoder.encode("-0"),
        encoder.encode("1.0")];
    for (const bytes of cases)
        assert.throws(() => decodeCanonicalProjectValue(bytes, limits));
});
