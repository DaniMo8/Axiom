import { createHash } from "node:crypto";
import { open, realpath } from "node:fs/promises";
import path from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";
import ts from "typescript";

export const STRUCTURAL_ALGORITHM = "AXTSSEM1";
export const DIRECTIVE_ALGORITHM = "AXTSDIR1";
export const TYPESCRIPT_VERSION = "5.9.2";
export const CONFIG_ALGORITHM = "AXTSCFG1";
const KNOWN_LINE_DIRECTIVES = [
  /^@ts-(?:check|nocheck|ignore|expect-error)\b/,
  /^eslint(?:-env|-disable|-enable|-disable-next-line|-disable-line)?\b/,
  /^prettier-ignore\b/,
  /^istanbul ignore (?:file|next|if|else)\b/,
  /^(?:webpack|vite)-ignore\b/,
  /^# sourceMappingURL=/,
  /^# sourceURL=/,
];
const KNOWN_BLOCK_DIRECTIVES = [
  /^[@#]__(?:PURE|NO_SIDE_EFFECTS)__\b/,
  /^@(?:jsx|jsxFrag|jsxImportSource|jsxRuntime)\b/,
  /^@vite-ignore\b/,
  /^webpackIgnore\s*:/,
  /^istanbul ignore (?:file|next|if|else)\b/,
];
const JSDOC_DOCUMENTATION_TAGS = new Set([
  "abstract", "access", "alias", "arg", "argument", "author", "borrows", "callback", "class", "classdesc",
  "constant", "constructor", "copyright", "default", "defaultvalue", "deprecated", "description", "enum", "event",
  "example", "exports", "extends", "external", "file", "fileoverview", "fires", "function", "generator", "global",
  "hideconstructor", "ignore", "implements", "import", "inheritdoc", "inner", "instance", "interface", "kind", "lends",
  "license", "listens", "member", "memberof", "method", "mixes", "mixin", "module", "name", "namespace",
  "overload", "override", "package", "param", "private", "property", "protected", "public", "readonly", "requires", "returns",
  "satisfies", "see", "since", "static", "summary", "template", "this", "throws", "todo", "tutorial", "type", "typedef",
  "variation", "version", "virtual", "yield", "yields",
]);

function sha256(bytes) {
  return createHash("sha256").update(bytes).digest("hex");
}

function scriptKindFor(fileName) {
  switch (path.extname(fileName).toLowerCase()) {
    case ".js": return ts.ScriptKind.JS;
    case ".jsx": return ts.ScriptKind.JSX;
    case ".mjs": return ts.ScriptKind.JS;
    case ".cjs": return ts.ScriptKind.JS;
    case ".tsx": return ts.ScriptKind.TSX;
    case ".mts": return ts.ScriptKind.TS;
    case ".cts": return ts.ScriptKind.TS;
    case ".ts": return ts.ScriptKind.TS;
    default: throw new Error(`AXTSSEM1_UNSUPPORTED_EXTENSION: ${fileName}`);
  }
}

function normalizeDirective(comment, kind) {
  const jsdoc = kind === ts.SyntaxKind.MultiLineCommentTrivia && comment.startsWith("/**");
  let body = kind === ts.SyntaxKind.SingleLineCommentTrivia
    ? comment.slice(2)
    : comment.slice(2, -2);
  body = body.trim();
  if (body.startsWith("/")) {
    if (!/^\/\s*<(?:reference|amd-module|amd-dependency)\b[^>]*\/>\s*$/.test(body)) {
      throw new Error(`AXTSDIR1_UNKNOWN_TRIPLE_SLASH_DIRECTIVE: ${body}`);
    }
    return `triple-slash:${body}`;
  }
  if (KNOWN_LINE_DIRECTIVES.some((pattern) => pattern.test(body))) {
    return `tool:${body}`;
  }
  const blockBody = body.replace(/^\*\s?/gm, "").trim();
  if (kind === ts.SyntaxKind.MultiLineCommentTrivia && KNOWN_BLOCK_DIRECTIVES.some((pattern) => pattern.test(blockBody))) {
    return `tool:${blockBody}`;
  }
  if (jsdoc) {
    const tags = [...blockBody.matchAll(/(?:^|\n)\s*@([A-Za-z][\w-]*)\b/g)].map((match) => match[1]);
    const unknown = tags.find((tag) => !JSDOC_DOCUMENTATION_TAGS.has(tag));
    if (unknown !== undefined) throw new Error(`AXTSDIR1_UNKNOWN_JSDOC_DIRECTIVE: @${unknown}`);
    if (tags.length > 0) return `jsdoc-tagged:${blockBody}`;
  }
  // Directive-shaped line comments are rejected. JSDoc annotations remain
  // ordinary documentation because they occur in /** ... */ comments.
  if ((kind === ts.SyntaxKind.SingleLineCommentTrivia || !jsdoc)
      && /^(?:@|#|eslint\b|prettier\b|istanbul\b|webpack\b|vite\b)/.test(blockBody)) {
    throw new Error(`AXTSDIR1_UNKNOWN_DIRECTIVE: ${body}`);
  }
  return null;
}

function canonicalBytes(value) {
  return Buffer.from(JSON.stringify(value), "utf8");
}

function withinRoot(candidate, root) {
  const relative = path.relative(root, candidate);
  return relative === "" || (!relative.startsWith(`..${path.sep}`) && relative !== ".." && !path.isAbsolute(relative));
}

function samePath(left, right) {
  const normalize = (value) => process.platform === "win32" ? path.normalize(value).toLowerCase() : path.normalize(value);
  return normalize(left) === normalize(right);
}

async function physicalPath(candidate, root, label) {
  const lexical = path.resolve(candidate);
  if (!withinRoot(lexical, root)) throw new Error(`AXTSCFG1_${label}_OUTSIDE_ROOT: ${lexical}`);
  let physical;
  try { physical = await realpath(lexical); } catch { throw new Error(`AXTSCFG1_${label}_MISSING: ${lexical}`); }
  if (!samePath(lexical, physical)) throw new Error(`AXTSCFG1_${label}_ALIAS_REJECTED: ${lexical} -> ${physical}`);
  if (!withinRoot(physical, root)) throw new Error(`AXTSCFG1_${label}_OUTSIDE_ROOT: ${physical}`);
  return physical;
}

function sameStat(left, right) {
  return left.dev === right.dev && left.ino === right.ino && left.size === right.size
    && left.mtimeMs === right.mtimeMs && left.ctimeMs === right.ctimeMs;
}

async function readStableFile(candidate, root, label) {
  const physical = await physicalPath(candidate, root, label);
  const handle = await open(physical, "r");
  try {
    const before = await handle.stat();
    const bytes = await handle.readFile();
    const after = await handle.stat();
    const postRealpath = await realpath(physical);
    if (!samePath(physical, postRealpath) || !sameStat(before, after)) {
      throw new Error(`AXTSCFG1_${label}_IDENTITY_DRIFT`);
    }
    return { physical, bytes, stat: after };
  } finally {
    await handle.close();
  }
}

async function validateProspectivePath(candidate, root, label) {
  const lexical = path.resolve(candidate);
  if (!withinRoot(lexical, root)) throw new Error(`AXTSCFG1_${label}_OUTSIDE_ROOT: ${lexical}`);
  let existing = lexical;
  while (true) {
    try {
      const physical = await realpath(existing);
      if (!samePath(existing, physical)) throw new Error(`AXTSCFG1_${label}_ALIAS_REJECTED: ${existing} -> ${physical}`);
      if (!withinRoot(physical, root)) throw new Error(`AXTSCFG1_${label}_OUTSIDE_ROOT: ${physical}`);
      return;
    } catch (error) {
      if (error instanceof Error && error.message.startsWith("AXTSCFG1_")) throw error;
      const parent = path.dirname(existing);
      if (parent === existing) throw new Error(`AXTSCFG1_${label}_NO_EXISTING_PARENT: ${lexical}`);
      existing = parent;
    }
  }
}

async function validateCompilerOptionPaths(options, root, configDirectory) {
  const scalar = ["baseUrl", "rootDir", "outDir", "declarationDir", "sourceRoot", "mapRoot", "tsBuildInfoFile"];
  const arrays = ["typeRoots", "rootDirs"];
  for (const key of scalar) {
    if (typeof options[key] === "string") {
      const candidate = path.isAbsolute(options[key]) ? options[key] : path.resolve(configDirectory, options[key]);
      await validateProspectivePath(candidate, root, `OPTION_${key.toUpperCase()}`);
    }
  }
  for (const key of arrays) {
    if (Array.isArray(options[key])) {
      for (const value of options[key]) {
        const candidate = path.isAbsolute(value) ? value : path.resolve(configDirectory, value);
        await validateProspectivePath(candidate, root, `OPTION_${key.toUpperCase()}`);
      }
    }
  }
  const pathsBase = typeof options.baseUrl === "string" ? options.baseUrl : configDirectory;
  if (options.paths && typeof options.paths === "object") {
    for (const targets of Object.values(options.paths)) {
      if (!Array.isArray(targets)) throw new Error("AXTSCFG1_OPTION_PATHS_INVALID");
      for (const target of targets) {
        const prefix = target.split("*")[0];
        await validateProspectivePath(path.resolve(pathsBase, prefix || "."), root, "OPTION_PATHS");
      }
    }
  }
}

function canonicalize(value, root) {
  if (Array.isArray(value)) return value.map((item) => canonicalize(item, root));
  if (value !== null && typeof value === "object") {
    return Object.fromEntries(Object.keys(value).sort().map((key) => [key, canonicalize(value[key], root)]));
  }
  if (typeof value === "string" && path.isAbsolute(value)) {
    if (!withinRoot(value, root)) throw new Error(`AXTSCFG1_OPTION_PATH_OUTSIDE_ROOT: ${value}`);
    return `$ROOT/${path.relative(root, value).split(path.sep).join("/")}`;
  }
  if (typeof value === "string" || typeof value === "number" || typeof value === "boolean" || value === null) return value;
  throw new Error("AXTSCFG1_UNSUPPORTED_COMPILER_OPTION_VALUE");
}

async function readConfigChain(configPath, root, seen = new Set()) {
  const resolved = await physicalPath(configPath, root, "CONFIG");
  if (seen.has(resolved)) throw new Error(`AXTSCFG1_CONFIG_CYCLE: ${resolved}`);
  seen.add(resolved);
  const { bytes: raw } = await readStableFile(resolved, root, "CONFIG");
  let parsed;
  try { parsed = ts.parseConfigFileTextToJson(resolved, raw.toString("utf8")); }
  catch (error) {
    throw new Error(`AXTSCFG1_CONFIG_PARSE_FAILURE: ${error instanceof Error ? error.message : "unknown parser failure"}`);
  }
  if (parsed.error) throw new Error(`AXTSCFG1_CONFIG_PARSE_FAILURE: ${ts.flattenDiagnosticMessageText(parsed.error.messageText, " ")}`);
  const chain = [];
  if (parsed.config?.extends !== undefined) {
    if (typeof parsed.config.extends !== "string" || !parsed.config.extends.startsWith(".")) {
      throw new Error("AXTSCFG1_UNSUPPORTED_EXTENDS: only relative project-local extends are supported");
    }
    let parent = path.resolve(path.dirname(resolved), parsed.config.extends);
    if (path.extname(parent) === "") parent += ".json";
    chain.push(...await readConfigChain(parent, root, seen));
  }
  chain.push({ path: path.relative(root, resolved).split(path.sep).join("/"), rawSha256: sha256(raw), byteLength: raw.byteLength });
  return chain;
}

async function loadCompilerBinding(configPath, root) {
  const resolved = await physicalPath(configPath, root, "CONFIG");
  const chain = await readConfigChain(resolved, root);
  const loaded = ts.readConfigFile(resolved, ts.sys.readFile);
  if (loaded.error) throw new Error(`AXTSCFG1_CONFIG_PARSE_FAILURE: ${ts.flattenDiagnosticMessageText(loaded.error.messageText, " ")}`);
  const effective = ts.parseJsonConfigFileContent(loaded.config, ts.sys, path.dirname(resolved), undefined, resolved);
  if (effective.errors.length > 0) {
    throw new Error(`AXTSCFG1_CONFIG_INVALID: ${ts.flattenDiagnosticMessageText(effective.errors[0].messageText, " ")}`);
  }
  const postConfig = await readStableFile(resolved, root, "CONFIG");
  if (postConfig.bytes.byteLength !== chain.at(-1).byteLength
      || sha256(postConfig.bytes) !== chain.at(-1).rawSha256) throw new Error("AXTSCFG1_CONFIG_IDENTITY_DRIFT");
  const options = { ...effective.options };
  delete options.configFilePath;
  await validateCompilerOptionPaths(options, root, path.dirname(resolved));
  const canonicalOptions = canonicalize(options, root);
  const optionBytes = canonicalBytes(canonicalOptions);
  const lockPath = path.join(root, "package-lock.json");
  const { bytes: lockRaw } = await readStableFile(lockPath, root, "PACKAGE_LOCK");
  const lock = JSON.parse(lockRaw.toString("utf8"));
  const lockedTs = lock.packages?.["node_modules/typescript"];
  const runtimeEntry = await realpath(fileURLToPath(import.meta.resolve("typescript")));
  const packageRoot = await realpath(path.resolve(path.dirname(runtimeEntry), ".."));
  if (!withinRoot(packageRoot, root)) throw new Error(`AXTSCFG1_TYPESCRIPT_PACKAGE_OUTSIDE_ROOT: ${packageRoot}`);
  const packageJsonPath = path.join(packageRoot, "package.json");
  const [{ bytes: runtimeBytes }, { bytes: packageJsonBytes }] = await Promise.all([
    readStableFile(runtimeEntry, root, "TYPESCRIPT_RUNTIME"),
    readStableFile(packageJsonPath, root, "TYPESCRIPT_PACKAGE"),
  ]);
  const packageJson = JSON.parse(packageJsonBytes.toString("utf8"));
  if (lockedTs?.version !== TYPESCRIPT_VERSION || lockedTs.integrity === undefined
      || ts.version !== TYPESCRIPT_VERSION || packageJson.version !== TYPESCRIPT_VERSION) {
    throw new Error("AXTSCFG1_TYPESCRIPT_IDENTITY_MISMATCH");
  }
  const identity = {
    version: ts.version,
    integrity: lockedTs.integrity,
    packageLockSha256: sha256(lockRaw),
    packageJsonSha256: sha256(packageJsonBytes),
    runtimeEntrySha256: sha256(runtimeBytes),
    runtimeEntryPath: path.relative(root, runtimeEntry).split(path.sep).join("/"),
    packageRootPath: path.relative(root, packageRoot).split(path.sep).join("/"),
  };
  const identityBytes = canonicalBytes(identity);
  return {
    target: effective.options.target ?? ts.ScriptTarget.ES5,
    binding: {
      algorithm: CONFIG_ALGORITHM,
      configPath: path.relative(root, resolved).split(path.sep).join("/"),
      configRawSha256: chain.at(-1).rawSha256,
      configChain: chain,
      compilerOptionsDigest: sha256(optionBytes),
      compilerOptionsCanonicalByteLength: optionBytes.byteLength,
      typescriptPackageIdentity: identity,
      typescriptPackageIdentityDigest: sha256(identityBytes),
    },
  };
}

function digestTypeScriptJavaScript(sourceBytes, fileName, compiler) {
  if (ts.version !== TYPESCRIPT_VERSION) {
    throw new Error(`AXTSSEM1_TYPESCRIPT_VERSION_MISMATCH: expected ${TYPESCRIPT_VERSION}, received ${ts.version}`);
  }
  const raw = Buffer.from(sourceBytes);
  const sourceText = new TextDecoder("utf-8", { fatal: true }).decode(raw);
  const scriptKind = scriptKindFor(fileName);
  const parsed = ts.createSourceFile(fileName, sourceText, compiler.target, false, scriptKind);
  if (parsed.parseDiagnostics.length > 0) {
    const first = parsed.parseDiagnostics[0];
    throw new Error(`AXTSSEM1_PARSE_FAILURE: ${ts.flattenDiagnosticMessageText(first.messageText, " ")}`);
  }

  const languageVariant = scriptKind === ts.ScriptKind.JSX || scriptKind === ts.ScriptKind.TSX
    ? ts.LanguageVariant.JSX
    : ts.LanguageVariant.Standard;
  const encodeNode = (node) => {
    const children = node.getChildren(parsed).filter((child) => !ts.SyntaxKind[child.kind].startsWith("JSDoc"));
    if (children.length === 0) return [ts.SyntaxKind[node.kind], node.getText(parsed)];
    return [ts.SyntaxKind[node.kind], children.map(encodeNode)];
  };
  const syntaxTree = encodeNode(parsed);

  const directiveScanner = ts.createScanner(compiler.target, false, languageVariant, sourceText);
  const directives = [];
  for (let kind = directiveScanner.scan(); kind !== ts.SyntaxKind.EndOfFileToken; kind = directiveScanner.scan()) {
    if (kind === ts.SyntaxKind.SingleLineCommentTrivia || kind === ts.SyntaxKind.MultiLineCommentTrivia) {
      const directive = normalizeDirective(directiveScanner.getTokenText(), kind);
      if (directive !== null) directives.push(directive);
    } else if (kind === ts.SyntaxKind.ShebangTrivia) {
      directives.push(`shebang:${directiveScanner.getTokenText().slice(2).trim()}`);
    }
  }

  const binding = {
    typescriptVersion: TYPESCRIPT_VERSION,
    scriptKind: ts.ScriptKind[scriptKind],
    scriptTarget: ts.ScriptTarget[compiler.target],
    compiler: compiler.binding,
  };
  const structuralCanonical = canonicalBytes({ algorithm: STRUCTURAL_ALGORITHM, ...binding, syntaxTree });
  const directiveCanonical = canonicalBytes({ algorithm: DIRECTIVE_ALGORITHM, ...binding, directives });
  return {
    structural: {
      algorithm: STRUCTURAL_ALGORITHM,
      digest: sha256(structuralCanonical),
      canonicalByteLength: structuralCanonical.byteLength,
    },
    directives: {
      algorithm: DIRECTIVE_ALGORITHM,
      digest: sha256(directiveCanonical),
      canonicalByteLength: directiveCanonical.byteLength,
      count: directives.length,
    },
    raw: { algorithm: "SHA256", digest: sha256(raw), byteLength: raw.byteLength },
    binding,
  };
}

async function main() {
  const fileName = process.argv[2];
  const configIndex = process.argv.indexOf("--tsconfig");
  const configPath = configIndex < 0 ? undefined : process.argv[configIndex + 1];
  if (!fileName || !configPath) {
    throw new Error("Usage: node tools/capability-content-digest.mjs <file.ts|file.js> --tsconfig <tsconfig.json>");
  }
  const root = await realpath(process.cwd());
  const source = await readStableFile(fileName, root, "SOURCE");
  const compiler = await loadCompilerBinding(configPath, root);
  process.stdout.write(`${JSON.stringify(digestTypeScriptJavaScript(source.bytes, source.physical, compiler), null, 2)}\n`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((error) => { console.error(error instanceof Error ? error.message : error); process.exitCode = 1; });
}

