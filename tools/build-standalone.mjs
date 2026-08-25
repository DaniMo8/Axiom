import { createHash } from "node:crypto";
import { mkdir, mkdtemp, readFile, rename, rm, writeFile } from "node:fs/promises";
import { dirname, isAbsolute, relative, resolve, sep } from "node:path";
import { posix } from "node:path";
const MAX_ASSET_BYTES = 268435456;
function inside(root,
path) { const value = relative(root, path); return value === "" || !value.startsWith(`..${sep}`) && value !== ".." && !isAbsolute(value); }
function moduleKey(path) { return `axiom/${path.replaceAll("\\", "/")}`; }
function rewriteModule(source, path, known) {
    const current = path.replaceAll("\\", "/");
    let rewritten = source.replace(/(["'])(\.\.?\/[^"']+\.js)\1/gu, (_match, quote, specifier) => {
        const target = posix.normalize(posix.join(posix.dirname(current), specifier));
        if (!known.has(target))
            throw new Error(`standalone import is outside production manifest: ${current} -> ${specifier}`);
        return `${quote}${moduleKey(target)}${quote}`;
    });
    return rewritten;
}
/** AX-TOOL-BLD-001 */
export async function buildStandaloneAxiom(workspace, outputPath, hashPath, manifestPath, options = Object.freeze({})) {
    if (typeof workspace !== "string" || workspace.length
        < 1 || typeof outputPath !== "string" || outputPath.length < 1 || hashPath !== undefined && (typeof hashPath !== "string" || hashPath.length < 1)
        || manifestPath !== undefined && (typeof manifestPath !== "string" || manifestPath.length < 1))
        throw new TypeError("standalone build paths are invalid");
    if (options === null || typeof options !== "object" || !Object.isFrozen(options)
        || Object.keys(options).some(key => key !== "signal"))
        throw new TypeError("standalone build options must be a frozen exact record");
    const signal = options.signal;
    if (signal !== undefined && (signal === null || typeof signal !== "object" || typeof signal.aborted !== "boolean"))
        throw new TypeError("standalone build signal is invalid");
    const root
    = resolve(workspace), output = resolve(root, outputPath), hashOutput = hashPath === undefined ? undefined : resolve(root, hashPath), manifestOutput
    = manifestPath === undefined ? undefined : resolve(root, manifestPath), outputs = [output, hashOutput, manifestOutput].filter(Boolean);
    if (outputs.some(path => !inside(root, path)) || new Set(outputs).size !== outputs.length)
        throw new RangeError("standalone output escapes workspace");
    const abort = () => {
        if (signal?.aborted === true) {
            const error = new Error("standalone build aborted");
            error.name = "AbortError";
            throw error;
        }
    }, compose = async () => {
        abort();
        const records = [], readInput = async (id, encoding) => {
            const absolute = resolve(root, id);
            if (!inside(root, absolute))
                throw new RangeError("standalone input escapes workspace");
            const value = await readFile(absolute), bytes = Buffer.from(value);
            records.push(Object.freeze({ id: id.replaceAll("\\", "/"), bytes: bytes.byteLength,
                sha256: createHash("sha256").update(bytes).digest("hex") }));
            return encoding === "utf8" ? bytes.toString("utf8") : bytes;
        }, manifestText = await readInput("production-modules.json", "utf8"), manifest = JSON.parse(manifestText);
        if (!Array.isArray(manifest.modules) || manifest.modules.length < 1)
            throw new TypeError("production module manifest is invalid");
        const paths = manifest.modules.map(value => {
            if (typeof value !== "string" || !value.endsWith(".ts"))
                throw new TypeError("production module path is invalid");
            return `dist/${value.slice(0, -3)}.js`;
        }).sort(), known = new Set(paths), imports = {};
        if (known.size !== paths.length)
            throw new TypeError("production module manifest contains duplicates");
        for (const path of paths) {
            abort();
            const source = await readInput(path, "utf8"), rewritten = rewriteModule(source, path, known);
            imports[moduleKey(path)] = `data:text/javascript;base64,${Buffer.from(rewritten, "utf8").toString("base64")}`;
        }
        const index = await readInput("index.html", "utf8"), bodyMatch = /<body>([\s\S]*?)<script>[\s\S]*?<\/script>\s*<\/body>/u.exec(index);
        if (bodyMatch === null)
            throw new Error("index composition is unsupported");
        const css = (await readInput("styles.css", "utf8")).replaceAll("</style", "<\\/style"), encodedAssets = {};
        if (Buffer.byteLength(JSON.stringify(encodedAssets)) > MAX_ASSET_BYTES)
            throw new RangeError("standalone assets exceed 256 MiB");
        const importMap = JSON.stringify({
            imports
        }), bootstrap = `let encoded=${JSON.stringify(encodedAssets)},sources=new Map();globalThis.__axiomEmbeddedFetcher=async url=>{
    if(typeof url!=="string"||!Object.hasOwn(encoded,url))throw new RangeError("embedded asset URL is invalid");let source=sources.get(url);
    if(source===undefined){const binary=atob(encoded[url]),bytes=new Uint8Array(binary.length);for(let index=0;index<binary.length;index+=1)
    bytes[index]=binary.charCodeAt(index);source=bytes;sources.set(url,source);delete encoded[url];}return new Response(source,{status:200,headers:{"content-length":
    String(source.byteLength),"content-type":"model/gltf-binary"}});};import(${JSON.stringify(moduleKey("dist/src/app/main.js"))}).catch(error=>
    {document.getElementById("diagnostics").textContent=\`Engine startup failed: \${error instanceof Error?error.message:"unknown error"}\`;});`;
        const html = `<!doctype html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">\n<link rel="icon" href="data:,">\n<title>Axiom 3D Engine</title>\n<style>${css}</style>\n<script type="importmap">${importMap}</script>\n</head>\n<body>${bodyMatch[1]}<script type="module">${bootstrap}</script>\n</body>\n</html>\n`, bytes = Buffer.from(html, "utf8");
        records.sort((left, right) => left.id < right.id ? -1 : left.id > right.id ? 1 : 0);
        const canonicalInputs = `${JSON.stringify(records)}\n`, inputSha256 = createHash("sha256").update(canonicalInputs).digest("hex"), sha256 = createHash("sha256").update(bytes).digest("hex");
        return { bytes, sha256, inputSha256, moduleCount: paths.length, records };
    };
    abort();
    const first = await compose(), second = await compose();
    abort();
    if (!first.bytes.equals(second.bytes) || first.inputSha256 !== second.inputSha256)
        throw new Error("independent standalone builds are not reproducible");
    const witness = Object.freeze({ schema: "axiom.reproducibility.v1", target: "standalone-html",
        cspProfile: "inline-direct-file", independentBuilds: 2, moduleCount: first.moduleCount,
        artifactBytes: first.bytes.byteLength, artifactSha256: first.sha256, inputSha256: first.inputSha256,
        inputs: first.records }), witnessBytes
        = Buffer.from(`${JSON.stringify(witness)}\n`, "utf8"), hashBytes = Buffer.from(`${first.sha256}  ${output.split(/[\\/]/u).at(-1)}\n`, "utf8");
    await mkdir(dirname(output), { recursive: true });
    const staging = await mkdtemp(resolve(dirname(output), ".axiom-export-"));
    try {
        const stagedHtml
        = resolve(staging, "artifact.html"), stagedHash = resolve(staging, "artifact.sha256"), stagedManifest = resolve(staging, "manifest.json");
        await writeFile(stagedHtml, first.bytes);
        if (hashOutput !== undefined)
            await writeFile(stagedHash, hashBytes);
        if (manifestOutput !== undefined)
            await writeFile(stagedManifest, witnessBytes);
        abort();
        const validation = await readFile(stagedHtml), validationText = validation.toString("utf8");
        if (!validation.equals(first.bytes) || createHash("sha256").update(validation).digest("hex") !== first.sha256
            || !validationText.includes('type="importmap"') || !validationText.includes("__axiomEmbeddedFetcher")
            || /(?:src|href)=["']https?:/iu.test(validationText))
            throw new Error("staged standalone validation failed");
        abort();
        const targets = [{ target: output, staged: stagedHtml, backup: resolve(staging, "prior.html") }];
        if (hashOutput !== undefined)
            targets.unshift({ target: hashOutput, staged: stagedHash, backup: resolve(staging, "prior.sha256") });
        if (manifestOutput !== undefined)
            targets.unshift({ target: manifestOutput, staged: stagedManifest, backup: resolve(staging, "prior.manifest.json") });
        const backedUp = [], published = [];
        try {
            for (const target of targets) {
                await mkdir(dirname(target.target), { recursive: true });
                try {
                    await rename(target.target, target.backup);
                    backedUp.push(target);
                }
                catch (error) {
                    if (error?.code !== "ENOENT")
                        throw error;
                }
                abort();
            }
            for (const target of targets) {
                await rename(target.staged, target.target);
                published.push(target);
                abort();
            }
        }
        catch (publicationError) {
            let rollbackError;
            for (const target of [...published].reverse())
                try {
                    await rm(target.target, { force: true });
                }
                catch (error) {
                    rollbackError ??= error;
                }
            for (const target of [...backedUp].reverse())
                try {
                    await rename(target.backup, target.target);
                }
                catch (error) {
                    rollbackError ??= error;
                }
            if (rollbackError !== undefined)
                throw new AggregateError([publicationError, rollbackError], "standalone publication and rollback failed");
            throw publicationError;
        }
    }
    finally {
        await rm(staging, { recursive: true, force: true });
    }
    return Object.freeze({ bytes: first.bytes.byteLength, sha256: first.sha256, moduleCount: first.moduleCount,
        inputSha256: first.inputSha256, reproducible: true });
}
/** AX-TOOL-BLD-002 */
export async function verifyStandaloneRelease(workspace, outputPath, hashPath, manifestPath) {
    if ([workspace, outputPath, hashPath, manifestPath].some(value => typeof value !== "string" || value.length < 1))
        throw new TypeError("standalone verification paths are invalid");
    const root = resolve(workspace), output = resolve(root,
    outputPath), hashOutput = resolve(root, hashPath), manifestOutput = resolve(root, manifestPath), paths = [output, hashOutput, manifestOutput];
    if (paths.some(path => !inside(root, path)) || new Set(paths).size !== paths.length)
        throw new RangeError("standalone verification path escapes workspace or collides");
    const [bytes, hashText, manifestText] = await Promise.all([readFile(output), readFile(hashOutput, "utf8"), readFile(manifestOutput, "utf8")]),
    manifest = JSON.parse(manifestText), sha256 = createHash("sha256").update(bytes).digest("hex"), filename = output.split(/[\\/]/u).at(-1);
    if (hashText !== `${sha256}  ${filename}\n` || manifest.schema !== "axiom.reproducibility.v1" || manifest.target !== "standalone-html"
        || manifest.independentBuilds !== 2 || manifest.artifactBytes !== bytes.byteLength || manifest.artifactSha256 !== sha256
        || !Number.isInteger(manifest.moduleCount) || manifest.moduleCount < 1 || !Array.isArray(manifest.inputs))
        throw new Error("standalone release evidence is contradictory");
    const records = [], seen = new Set();
    for (const record of manifest.inputs) {
        if (record === null || typeof record !== "object" || typeof record.id !== "string" || record.id.length < 1 || seen.has(record.id)
            || !Number.isInteger(record.bytes) || record.bytes < 0 || !/^[0-9a-f]{64}$/u.test(record.sha256))
            throw new Error("standalone release input record is invalid");
        seen.add(record.id);
        const input = resolve(root, record.id);
        if (!inside(root, input))
            throw new RangeError("standalone release input escapes workspace");
        const inputBytes = await readFile(input), inputHash = createHash("sha256").update(inputBytes).digest("hex");
        if (inputBytes.byteLength !== record.bytes || inputHash !== record.sha256)
            throw new Error(`standalone release input is stale: ${record.id}`);
        records.push({ id: record.id, bytes: record.bytes, sha256: record.sha256 });
    }
    const ids = records.map(record => record.id);
    if (ids.some((id, index) => index > 0 && ids[index - 1] >= id))
        throw new Error("standalone release inputs are not canonically sorted");
    const inputSha256 = createHash("sha256").update(`${JSON.stringify(records)}\n`).digest("hex"), text = bytes.toString("utf8");
    if (manifest.inputSha256 !== inputSha256 || !text.includes('type="importmap"') || !text.includes("__axiomEmbeddedFetcher")
        || /(?:src|href)=["']https?:/iu.test(text))
        throw new Error("standalone release reproducibility verification failed");
    return Object.freeze({ bytes: bytes.byteLength, sha256, moduleCount: manifest.moduleCount, inputSha256,
        inputCount: records.length, reproducible: true });
}
if (import.meta.url === new URL(`file:///${process.argv[1]?.replaceAll("\\", "/")}`).href) {
    const result = process.argv.includes("--verify")
        ? await verifyStandaloneRelease(process.cwd(), "axiom-standalone.html", "axiom-standalone.sha256", "axiom-standalone.manifest.json")
        : await buildStandaloneAxiom(process.cwd(), "axiom-standalone.html", "axiom-standalone.sha256", "axiom-standalone.manifest.json");
    console.log(JSON.stringify(result));
}
