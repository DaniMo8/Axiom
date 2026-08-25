import assert from "node:assert/strict";
import { mkdtemp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { formatAxiomSources } from "../tools/source-formatter.mjs";
test("TOOL-FMT-001 wraps only scanner token boundaries and is idempotent", async () => {
    const root = await mkdtemp(join(tmpdir(), "axiom-format-"));
    try {
        for (const directory of ["src", "tools", "tests", "experiments"])
            await mkdir(join(root, directory));
        const long = "export function value(a:number,b:number){return "
            + "Math.max(a,b)+Math.min(a,b)+".repeat(5)
            + "0;}\n";
        await writeFile(join(root, "src", "value.ts"), long);
        const dry = await formatAxiomSources(root);
        assert.equal(dry.beforeLongLineCount, 1);
        assert.equal((await readFile(join(root, "src", "value.ts"), "utf8")), long);
        const written = await formatAxiomSources(root, true);
        assert.equal(written.changedFileCount, 1);
        assert.equal(written.afterLongLineCount, 0);
        const once = await readFile(join(root, "src", "value.ts"), "utf8");
        const twice = await formatAxiomSources(root, true);
        assert.equal(twice.changedFileCount, 0);
        assert.equal(await readFile(join(root, "src", "value.ts"), "utf8"), once);
    }
    finally {
        await rm(root, { recursive: true, force: true });
    }
});
test("TOOL-FMT-001 preserves indivisible long string tokens for explicit exemption", async () => {
    const root = await mkdtemp(join(tmpdir(), "axiom-format-"));
    try {
        for (const directory of ["src", "tools", "tests", "experiments"])
            await mkdir(join(root, directory));
        const literal = `export const bytes = "${"x".repeat(180)}";\n`;
        await writeFile(join(root, "src", "literal.ts"), literal);
        const report = await formatAxiomSources(root, true);
        assert.equal(report.afterLongLineCount, 1);
        assert.equal(report.remaining[0].path, "src/literal.ts");
        assert.match(await readFile(join(root, "src", "literal.ts"), "utf8"), new RegExp("x{180}"));
    }
    finally {
        await rm(root, { recursive: true, force: true });
    }
});
test("TOOL-FMT-001 never changes multiline template or regular-expression token interiors", async () => {
    const root = await mkdtemp(join(tmpdir(), "axiom-format-"));
    try {
        for (const directory of ["src", "tools", "tests", "experiments"])
            await mkdir(join(root, directory));
        const source
        = "export const shader = `first line\\n" + "x".repeat(175) + ";a=b/c\\nlast line`;\nexport const pattern = /" + "a".repeat(170) + "\\/b/u;\n";
        await writeFile(join(root, "src", "literal.ts"), source);
        await formatAxiomSources(root, true);
        const formatted = await readFile(join(root, "src", "literal.ts"), "utf8");
        assert.match(formatted, new RegExp("x{175};a=b/c"));
        assert.match(formatted, new RegExp("a{170}\\\\/b"));
    }
    finally {
        await rm(root, { recursive: true, force: true });
    }
});
test("TOOL-FMT-001 never separates a generic type name from its arguments", async () => {
    const root = await mkdtemp(join(tmpdir(), "axiom-format-"));
    try {
        for (const directory of ["src", "tools", "tests", "experiments"])
            await mkdir(join(root, directory));
        const source = `class Values { readonly constants: Record<string, number> = { ${Array.from({ length: 30 }, (_, index) => `VALUE_${index}: ${index}`).join(", ")} }; }\n`;
        await writeFile(join(root, "tests", "generic.test.ts"), source);
        const report = await formatAxiomSources(root, true);
        assert.equal(report.afterLongLineCount, 0);
        const formatted = await readFile(join(root, "tests", "generic.test.ts"), "utf8");
        assert.match(formatted, /Record<string, number>/u);
        assert.doesNotMatch(formatted, /Record\s*\n\s*</u);
    }
    finally {
        await rm(root, { recursive: true, force: true });
    }
});
