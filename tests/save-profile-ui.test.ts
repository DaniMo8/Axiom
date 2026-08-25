import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "node:fs/promises";
import { destroySaveProfileUi, initializeSaveProfileUi, refreshSaveProfileUi } from "../src/app/save-profile-ui.ts";
import { createSaveProfileAuthority, destroySaveProfileAuthority } from "../src/game-data/save-profile-authority.ts";
class Element extends EventTarget {
    value = "";
    textContent = "";
    placeholder = "";
    type = "";
    disabled = false;
    children: Element[] = [];
    append(...items: Element[]): void { this.children.push(...items); }
    replaceChildren(...items: Element[]): void { this.children = items; }
}
const settle = async (): Promise<void> => { await new Promise(resolve => setTimeout(resolve, 0)); };
test("AX-SPU-001–003 save, load, delete and release borrowed authority", async () => {
    const prior = globalThis.document;
    Object.defineProperty(globalThis, "document", { value: { createElement: () => new Element() }, configurable: true });
    try {
        const digest = async () => new Uint8Array(32), validator = (value: unknown, version: number) => {
            if ((value as {
                schemaVersion?: number;
            }).schemaVersion !== version)
                throw new TypeError("invalid");
            return value;
        }, authority = createSaveProfileAuthority(2, 1, validator, digest), root = new Element();
        let loaded: unknown = null;
        const ui = initializeSaveProfileUi(root as unknown as HTMLElement,
        authority, () => Object.freeze({ schemaVersion: 1, hp: 8 }), () => Object.freeze([]), value => { loaded = value; }, () => 100);
        root.children[0]!.value = "manual.one";
        root.children[1]!.dispatchEvent(new Event("click"));
        await settle();
        assert.equal(authority.count, 1);
        const row = root.children[2]!.children[0]!;
        assert.match(row.children[0]!.textContent, /save version 1/u);
        row.children[1]!.dispatchEvent(new Event("click"));
        await settle();
        assert.deepEqual(loaded, { hp: 8, schemaVersion: 1 });
        refreshSaveProfileUi(ui);
        root.children[2]!.children[0]!.children[2]!.dispatchEvent(new Event("click"));
        await settle();
        assert.equal(authority.count, 0);
        destroySaveProfileUi(ui);
        assert.equal(ui.closed, true);
        assert.equal(authority.closed, false);
        destroySaveProfileAuthority(authority);
    }
    finally {
        Object.defineProperty(globalThis, "document", { value: prior, configurable: true });
    }
});
test("Save profiles are mounted to ordinary Data state in production", async () => {
    const [html, main] = await Promise.all([readFile("index.html", "utf8"), readFile("src/app/main.ts", "utf8")]);
    assert.match(html, /id="save-profile-root"/u);
    assert.match(main, /createSaveProfileAuthority\(8, 1/u);
    assert.match(main, /data: readDataAuthoringSnapshot\(dataAuthoringUi\)/u);
    assert.match(main, /replaceDataAuthoringSnapshot\(dataAuthoringUi, record\.data\)/u);
    assert.match(main, /destroySaveProfileUi\(saveProfileUi\)/u);
});
