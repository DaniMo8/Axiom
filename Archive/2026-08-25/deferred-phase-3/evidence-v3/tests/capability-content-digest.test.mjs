import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { copyFileSync, cpSync, mkdtempSync, mkdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const tool = fileURLToPath(new URL("../tools/capability-content-digest.mjs", import.meta.url));
const temporaryRoot = mkdtempSync(path.join(process.cwd(), ".axiom-content-digest-"));
const cleanup = () => rmSync(temporaryRoot, { recursive: true, force: true });
process.once("exit", cleanup);
test.after(() => { process.removeListener("exit", cleanup); cleanup(); });
const configPath = path.join(temporaryRoot, "tsconfig.json");
writeFileSync(configPath, JSON.stringify({ compilerOptions: { target: "ES2022", module: "ES2022", strict: true, checkJs: true } }));
let sequence = 0;
const digest = (text, name = "fixture.ts", selectedConfig = configPath) => {
  const file = path.join(temporaryRoot, `${sequence++}-${name}`);
  writeFileSync(file, text);
  return JSON.parse(execFileSync(process.execPath, [tool, file, "--tsconfig", selectedConfig], { encoding: "utf8" }));
};
const digestFailure = (text, name = "fixture.ts", selectedConfig = configPath) => {
  const file = path.join(temporaryRoot, `${sequence++}-${name}`);
  writeFileSync(file, text);
  try {
    execFileSync(process.execPath, [tool, file, "--tsconfig", selectedConfig], { encoding: "utf8", stdio: "pipe" });
    return "";
  } catch (error) {
    return String(error.stderr);
  }
};
const pathFailure = (file, selectedConfig = configPath) => {
  try {
    execFileSync(process.execPath, [tool, file, "--tsconfig", selectedConfig], { encoding: "utf8", stdio: "pipe" });
    return "";
  } catch (error) {
    return String(error.stderr);
  }
};

test("AXTSSEM1 ignores formatting, EOL, ordinary comments, and JSDoc", () => {
  const compact = digest("/** Returns one. */\nexport function value(){return 1;} // ordinary\n");
  const formatted = digest("/**\r\n * Different documentation.\r\n */\r\nexport function value( ) {\r\n  /* note */ return 1 ;\r\n}\r\n");
  assert.equal(compact.structural.digest, formatted.structural.digest);
  assert.notEqual(compact.raw.digest, formatted.raw.digest);
  assert.equal(compact.directives.digest, formatted.directives.digest);
  const bom = digest("\ufeffexport const value = 1;");
  const noBom = digest("export const value = 1;");
  assert.equal(bom.structural.digest, noBom.structural.digest);
  assert.notEqual(bom.raw.digest, noBom.raw.digest);
});

test("AXTSSEM1 changes for semantic syntax and binds parsing configuration", () => {
  const one = digest("export const value = 1;");
  const two = digest("export const value = 2;");
  assert.notEqual(one.structural.digest, two.structural.digest);
  assert.equal(one.binding.typescriptVersion, "5.9.2");
  assert.equal(one.binding.scriptKind, "TS");
  assert.equal(one.binding.scriptTarget, "ES2022");
  assert.equal(one.binding.compiler.algorithm, "AXTSCFG1");
  assert.equal(one.structural.algorithm, "AXTSSEM1");
  assert.equal(one.directives.algorithm, "AXTSDIR1");
  assert.equal(one.raw.algorithm, "SHA256");
  assert.ok(one.structural.canonicalByteLength > 0);
});

test("AXTSSEM1 conservatively preserves semicolons that can change ASI behavior", () => {
  const terminated = digest("const x = foo;\n(bar()).baz");
  const continued = digest("const x = foo\n(bar()).baz");
  assert.notEqual(terminated.structural.digest, continued.structural.digest);
  assert.notEqual(
    digest("function f(){return\nx}").structural.digest,
    digest("function f(){return x}").structural.digest,
  );
  assert.notEqual(digest("value++\nother()").structural.digest, digest("value\n++other()").structural.digest);
  assert.notEqual(digest("async\nfunction task(){}").structural.digest, digest("async function task(){}").structural.digest);
  assert.notEqual(
    digest("function f(){throw\nnew Error()}").structural.digest,
    digest("function f(){throw new Error()}").structural.digest,
  );
});

test("AXTSSEM1 distinguishes hostile semantic syntax changes", () => {
  const cases = [
    ["const x=1", "const x=2", "fixture.ts"],
    ["const x=/a+/g", "const x=/a*/g", "fixture.ts"],
    ["const x=`a${value}`", "const x=`b${value}`", "fixture.ts"],
    ["const x=a+b", "const x=a-b", "fixture.ts"],
    ["import {a} from './a.js'", "import {b} from './a.js'", "fixture.ts"],
    ["export {a}", "export {a as b}", "fixture.ts"],
    ["type X={a:string}", "type X={a:number}", "fixture.ts"],
    ["@sealed class X {}", "@other class X {}", "fixture.ts"],
    ["const x=<Box a={1} />", "const x=<Box a={2} />", "fixture.tsx"],
  ];
  for (const [left, right, name] of cases) {
    assert.notEqual(digest(left, name).structural.digest, digest(right, name).structural.digest, `${left} vs ${right}`);
  }
});

test("AXTSDIR1 records behavior and tooling directives separately", () => {
  const plain = digest("const value: string = 1;");
  const ignored = digest("// @ts-ignore\nconst value: string = 1;");
  assert.equal(plain.structural.digest, ignored.structural.digest);
  assert.notEqual(plain.directives.digest, ignored.directives.digest);
  assert.equal(ignored.directives.count, 1);

  const reference = digest('/// <reference types="node" />\nexport {};');
  assert.equal(reference.directives.count, 1);

  for (const directive of ["/*#__PURE__*/", "/** @jsx h */", "/* @vite-ignore */", "/* webpackIgnore: true */"]) {
    const withDirective = digest(`const value = ${directive} factory()`);
    const withoutDirective = digest("const value = factory()");
    assert.equal(withDirective.structural.digest, withoutDirective.structural.digest);
    assert.notEqual(withDirective.directives.digest, withoutDirective.directives.digest);
  }

  const numericJs = digest("/** @type {number} */\nlet value", "fixture.js");
  const stringJs = digest("/** @type {string} */\nlet value", "fixture.js");
  assert.notEqual(numericJs.directives.digest, stringJs.directives.digest);
});

test("AXTSDIR1 fails closed for unknown directive-looking comments", () => {
  assert.match(digestFailure("// @axiom-skip-validation\nexport const x = 1;"), /AXTSDIR1_UNKNOWN_DIRECTIVE/);
  assert.match(digestFailure("/// <unknown mode=\"fast\" />\nexport {};"), /AXTSDIR1_UNKNOWN_TRIPLE_SLASH_DIRECTIVE/);
  assert.match(digestFailure("/* @axiom-skip-validation */\nexport const x = 1;"), /AXTSDIR1_UNKNOWN_DIRECTIVE/);
  assert.match(digestFailure("//#if DEBUG\nexport const x = 1;"), /AXTSDIR1_UNKNOWN_DIRECTIVE/);
  assert.match(digestFailure("// #pragma optimize\nexport const x = 1;"), /AXTSDIR1_UNKNOWN_DIRECTIVE/);
  assert.match(digestFailure("/*#__UNKNOWN__*/\nexport const x = 1;"), /AXTSDIR1_UNKNOWN_DIRECTIVE/);
  assert.match(digestFailure("/** @axiom-skip-validation */\nexport const x = 1;"), /AXTSDIR1_UNKNOWN_JSDOC_DIRECTIVE/);
  assert.doesNotMatch(digestFailure("/** @param value ordinary documentation */\nexport function x(value) { return value; }"), /AXTSDIR1/);
});

test("the digest rejects malformed source and unsupported extensions", () => {
  assert.match(digestFailure("export const = ;"), /AXTSSEM1_PARSE_FAILURE/);
  assert.match(digestFailure("const x = 1", "fixture.json"), /AXTSSEM1_UNSUPPORTED_EXTENSION/);
});

test("AXTSCFG1 binds effective configuration and rejects unsafe configuration", () => {
  const relaxed = path.join(temporaryRoot, "relaxed.json");
  writeFileSync(relaxed, JSON.stringify({ compilerOptions: { target: "ES2022", strict: false, checkJs: true } }));
  const strict = digest("export const x = 1");
  const loose = digest("export const x = 1", "fixture.ts", relaxed);
  assert.notEqual(strict.binding.compiler.compilerOptionsDigest, loose.binding.compiler.compilerOptionsDigest);
  assert.notEqual(strict.structural.digest, loose.structural.digest);
  assert.match(strict.binding.compiler.configRawSha256, /^[a-f0-9]{64}$/);
  assert.match(strict.binding.compiler.typescriptPackageIdentity.packageLockSha256, /^[a-f0-9]{64}$/);
  assert.match(strict.binding.compiler.typescriptPackageIdentity.packageJsonSha256, /^[a-f0-9]{64}$/);
  assert.match(strict.binding.compiler.typescriptPackageIdentity.runtimeEntrySha256, /^[a-f0-9]{64}$/);

  const reordered = path.join(temporaryRoot, "reordered.json");
  writeFileSync(reordered, JSON.stringify({ compilerOptions: { checkJs: true, strict: true, module: "ES2022", target: "ES2022" } }));
  const reorderedResult = digest("export const x = 1", "fixture.ts", reordered);
  assert.equal(strict.binding.compiler.compilerOptionsDigest, reorderedResult.binding.compiler.compilerOptionsDigest);
  assert.notEqual(strict.binding.compiler.configRawSha256, reorderedResult.binding.compiler.configRawSha256);

  const base = path.join(temporaryRoot, "base.json");
  const child = path.join(temporaryRoot, "child.json");
  writeFileSync(base, JSON.stringify({ compilerOptions: { target: "ES2022", module: "ES2022", strict: true } }));
  writeFileSync(child, JSON.stringify({ extends: "./base.json", compilerOptions: { checkJs: true } }));
  const inherited = digest("export const x = 1", "fixture.ts", child);
  assert.equal(inherited.binding.compiler.compilerOptionsDigest, strict.binding.compiler.compilerOptionsDigest);
  assert.equal(inherited.binding.compiler.configChain.length, 2);

  const malformed = path.join(temporaryRoot, "malformed.json");
  writeFileSync(malformed, "{ compilerOptions: {");
  assert.match(digestFailure("const x=1", "fixture.ts", malformed), /AXTSCFG1_CONFIG_PARSE_FAILURE/);
  assert.match(digestFailure("const x=1", "fixture.ts", path.join(temporaryRoot, "missing.json")), /AXTSCFG1_CONFIG_MISSING/);

  const outside = path.join(temporaryRoot, "outside.json");
  const outsideTarget = path.relative(temporaryRoot, path.join(path.dirname(process.cwd()), "outside-tsconfig.json")).replaceAll("\\", "/");
  writeFileSync(outside, JSON.stringify({ extends: outsideTarget }));
  assert.match(digestFailure("const x=1", "fixture.ts", outside), /AXTSCFG1_CONFIG_OUTSIDE_ROOT/);

  const target = path.join(temporaryRoot, "real-source.ts");
  const alias = path.join(temporaryRoot, "source-alias.ts");
  writeFileSync(target, "export const x = 1");
  try {
    symlinkSync(target, alias, "file");
    assert.match(pathFailure(alias), /AXTSCFG1_SOURCE_ALIAS_REJECTED/);
  } catch (error) {
    if (!error || !["EPERM", "EACCES", "ENOSYS"].includes(error.code)) throw error;
  }
  const realOptionDirectory = path.join(temporaryRoot, "real-option-directory");
  const optionAlias = path.join(temporaryRoot, "option-alias");
  mkdirSync(realOptionDirectory);
  try {
    symlinkSync(realOptionDirectory, optionAlias, process.platform === "win32" ? "junction" : "dir");
    const aliasConfig = path.join(temporaryRoot, "alias-config.json");
    writeFileSync(aliasConfig, JSON.stringify({ compilerOptions: { target: "ES2022", baseUrl: "./option-alias" } }));
    assert.match(digestFailure("const x=1", "fixture.ts", aliasConfig), /AXTSCFG1_OPTION_BASEURL_ALIAS_REJECTED/);
  } catch (error) {
    if (!error || !["EPERM", "EACCES", "ENOSYS"].includes(error.code)) throw error;
  }

  const identityRoot = path.join(temporaryRoot, "mutated-identity");
  const installedTsRoot = path.resolve(path.dirname(fileURLToPath(import.meta.resolve("typescript"))), "..");
  mkdirSync(path.join(identityRoot, "node_modules"), { recursive: true });
  copyFileSync(tool, path.join(identityRoot, "digest.mjs"));
  cpSync(installedTsRoot, path.join(identityRoot, "node_modules", "typescript"), { recursive: true });
  const copiedPackagePath = path.join(identityRoot, "node_modules", "typescript", "package.json");
  const copiedPackage = JSON.parse(readFileSync(copiedPackagePath, "utf8"));
  copiedPackage.version = "0.0.0-mutated";
  writeFileSync(copiedPackagePath, JSON.stringify(copiedPackage));
  writeFileSync(path.join(identityRoot, "package-lock.json"), JSON.stringify({
    packages: { "node_modules/typescript": { version: "5.9.2", integrity: "fixture-integrity" } },
  }));
  writeFileSync(path.join(identityRoot, "tsconfig.json"), JSON.stringify({ compilerOptions: { target: "ES2022" } }));
  writeFileSync(path.join(identityRoot, "source.ts"), "export const x = 1");
  let identityFailure = "";
  try {
    execFileSync(process.execPath, ["digest.mjs", "source.ts", "--tsconfig", "tsconfig.json"], {
      cwd: identityRoot, encoding: "utf8", stdio: "pipe",
    });
  } catch (error) {
    identityFailure = String(error.stderr);
  }
  assert.match(identityFailure, /AXTSCFG1_TYPESCRIPT_IDENTITY_MISMATCH/);
});

