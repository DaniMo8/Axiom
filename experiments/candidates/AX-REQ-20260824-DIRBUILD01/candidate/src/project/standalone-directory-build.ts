export type Digest = (bytes: Uint8Array) => Promise<string>;

export interface BuildProduct {
  readonly path: string;
  readonly bytes: Uint8Array;
  readonly sha256: string;
  readonly reachable: true;
  readonly license: string;
}
export interface StandaloneDirectoryBuildInput {
  readonly ir: { readonly bytes: Uint8Array; readonly sha256: string; readonly digest: string;
    readonly capabilities: readonly {
      readonly contractId: string;
      readonly version: string;
      readonly evidenceHash: string;
    }[] };
  readonly runtime: { readonly bytes: Uint8Array; readonly sha256: string };
  readonly resources: readonly BuildProduct[];
  readonly sourcePackageHash: string;
  readonly outputRoot: string;
  readonly maximumOutputBytes: number;
}
export interface StandaloneDirectoryFile { readonly path: string; readonly role: string;
  readonly bytes: Uint8Array; readonly sha256: string; readonly integrity: string }
export interface StandaloneDirectoryBuildPlan { readonly format: "AXDIRBUILD1";
  readonly files: readonly StandaloneDirectoryFile[]; readonly totalBytes: number;
  readonly irSha256: string; readonly runtimeSha256: string; readonly sourcePackageHash: string;
  readonly ledgerDigest: string }

const SHA = /^[a-f0-9]{64}$/u, CONTRACT = /^AX-(?:[A-Z0-9]+-)+\d+$/u,
  SEMVER = /^(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)$/u,
  ASSET_SEGMENT = /^[a-z0-9](?:[a-z0-9._-]{0,62}[a-z0-9])?$/u,
  LICENSE_TOKEN = /^(?:[A-Za-z0-9][A-Za-z0-9.-]{0,62}|LicenseRef-[A-Za-z0-9][A-Za-z0-9.-]{0,52})$/u,
  RESERVED_SEGMENT = /^(?:con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\..*)?$/u;

function plainFrozen(value: object, keys: readonly string[]): void {
  if (!Object.isFrozen(value) || Object.getPrototypeOf(value) !== Object.prototype
      || Object.keys(value).sort().join("|") !== [...keys].sort().join("|"))
    throw new TypeError("directory build authority must be an exact frozen plain record");
  for (const key of keys) {
    const descriptor = Object.getOwnPropertyDescriptor(value, key);
    if (descriptor?.get !== undefined || descriptor?.set !== undefined)
      throw new TypeError("directory build authority cannot contain accessors");
  }
}
function bytes(value: Uint8Array): Uint8Array {
  if (!(value instanceof Uint8Array) || value.byteLength === 0 || value.byteLength > 67_108_864)
    throw new RangeError("directory build product bytes are invalid");
  return value.slice();
}
function canonical(value: unknown): Uint8Array {
  return new TextEncoder().encode(`${JSON.stringify(value)}\n`);
}
function validLicense(value: string): boolean {
  if (value.length === 0 || value.length > 127 || /\s{2,}|^\s|\s$/u.test(value)) return false;
  const tokens = value.replace(/[()]/gu, token => ` ${token} `).split(" ").filter(Boolean);
  let expectLicense = true, depth = 0;
  for (const token of tokens) {
    if (token === "(") {
      if (!expectLicense) return false;
      depth += 1;
    } else if (token === ")") {
      if (expectLicense || depth === 0) return false;
      depth -= 1;
    } else if (token === "AND" || token === "OR" || token === "WITH") {
      if (expectLicense) return false;
      expectLicense = true;
    } else {
      if (!expectLicense || !LICENSE_TOKEN.test(token)) return false;
      expectLicense = false;
    }
  }
  return !expectLicense && depth === 0;
}
function validResourcePath(value: string): boolean {
  if (value.length < 8 || value.length > 247 || value.includes("%")) return false;
  const segments = value.split("/");
  return segments[0] === "assets" && segments.length > 1
    && segments.slice(1).every(segment => ASSET_SEGMENT.test(segment) && !RESERVED_SEGMENT.test(segment));
}
function sri(hex: string): string {
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
  let out = "", index = 0;
  // SHA-256 is exactly 32 bytes. Decode three bytes at a time instead of constructing
  // eleven BigInts per product; this remains platform-independent.
  for (; index + 6 <= hex.length; index += 6) {
    const chunk = Number.parseInt(hex.slice(index, index + 6), 16);
    out += alphabet[(chunk >>> 18) & 63] + alphabet[(chunk >>> 12) & 63]
      + alphabet[(chunk >>> 6) & 63] + alphabet[chunk & 63];
  }
  const tail = Number.parseInt(hex.slice(index), 16);
  out += alphabet[(tail >>> 10) & 63] + alphabet[(tail >>> 4) & 63]
    + alphabet[(tail << 2) & 63] + "=";
  return `sha256-${out}`;
}
async function checkedDigest(value: Uint8Array, expected: string, digest: Digest): Promise<string> {
  if (!SHA.test(expected)) throw new TypeError("directory build expected digest is invalid");
  const actual = await digest(value.slice());
  if (!SHA.test(actual) || actual !== expected) throw new Error("directory build product digest mismatch");
  return actual;
}

export async function compileStandaloneDirectoryBuild(input: StandaloneDirectoryBuildInput,
  digest: Digest): Promise<StandaloneDirectoryBuildPlan> {
  plainFrozen(input, ["ir", "runtime", "resources", "sourcePackageHash", "outputRoot", "maximumOutputBytes"]);
  plainFrozen(input.ir, ["bytes", "sha256", "digest", "capabilities"]);
  plainFrozen(input.runtime, ["bytes", "sha256"]);
  if (!Object.isFrozen(input.resources) || !Object.isFrozen(input.ir.capabilities)
      || !SHA.test(input.sourcePackageHash) || !SHA.test(input.ir.digest)
      || !/^[A-Za-z0-9._-]{1,64}$/u.test(input.outputRoot)
      || !Number.isSafeInteger(input.maximumOutputBytes) || input.maximumOutputBytes < 1024
      || input.maximumOutputBytes > 536_870_912 || input.resources.length > 65_536)
    throw new TypeError("directory build bounds or identity are invalid");
  const irBytes = bytes(input.ir.bytes), runtimeBytes = bytes(input.runtime.bytes), seen = new Set<string>(),
    ownedResources = input.resources.map(resource => {
      plainFrozen(resource, ["path", "bytes", "sha256", "reachable", "license"]);
      if (!validResourcePath(resource.path) || resource.reachable !== true
          || !validLicense(resource.license) || seen.has(resource.path.toLowerCase()))
        throw new TypeError("directory build resource closure or path is invalid");
      seen.add(resource.path.toLowerCase());
      return { path: resource.path, bytes: bytes(resource.bytes), sha256: resource.sha256,
        license: resource.license };
    });
  await checkedDigest(irBytes, input.ir.sha256, digest);
  await checkedDigest(runtimeBytes, input.runtime.sha256, digest);
  let priorCapability = "";
  const capabilities = input.ir.capabilities.map(value => {
    plainFrozen(value, ["contractId", "version", "evidenceHash"]);
    if (!CONTRACT.test(value.contractId) || !SEMVER.test(value.version) || !SHA.test(value.evidenceHash)
        || priorCapability.localeCompare(value.contractId, "en") >= 0 && priorCapability !== "")
      throw new TypeError("directory build capability closure is invalid");
    priorCapability = value.contractId;
    return { contractId: value.contractId, version: value.version, evidenceHash: value.evidenceHash };
  });
  const payload: {
    path: string; role: string; bytes: Uint8Array; sha256: string; integrity: string; license: string;
  }[] = [];
  const add = (path: string, role: string, owned: Uint8Array, sha256: string, license: string): void => {
    payload.push({ path, role, bytes: owned, sha256, integrity: sri(sha256), license });
  };
  add("game.ir", "game-ir", irBytes, input.ir.sha256, "project-authored");
  add("runtime.mjs", "runtime", runtimeBytes, input.runtime.sha256, "project-owned");
  for (const resource of ownedResources) {
    await checkedDigest(resource.bytes, resource.sha256, digest);
    add(resource.path, "resource", resource.bytes, resource.sha256, resource.license);
  }
  payload.sort((a, b) => a.path.localeCompare(b.path, "en"));
  const runtimeIntegrity = sri(input.runtime.sha256), indexHtml = "<!doctype html><meta charset=utf-8>"
    + "<meta http-equiv=Content-Security-Policy content=\"default-src 'none';"
    + "script-src 'self';connect-src 'self'\"><title>Axiom game</title>"
    + "<main><h1>Loading game…</h1><p role=status></p></main>"
    + `<script type=module src=runtime.mjs integrity="${runtimeIntegrity}" crossorigin=anonymous></script>\n`;
  const indexBytes = new TextEncoder().encode(indexHtml),
    indexHash = await digest(indexBytes);
  if (!SHA.test(indexHash)) throw new Error("directory build digest adapter returned invalid output");
  add("index.html", "entry", indexBytes, indexHash, "project-owned");
  payload.sort((a, b) => a.path.localeCompare(b.path, "en"));
  const ledger = payload.map(({ path, role, sha256, integrity, bytes: productBytes }) =>
    ({ path, role, bytes: productBytes.byteLength, sha256, integrity }));
  const manifestBytes = canonical({ format: "AXDIRMAN1", irDigest: input.ir.digest,
    sourcePackageHash: input.sourcePackageHash, capabilities, files: ledger });
  const licensesBytes = canonical({ format: "AXDIRLICENSE1", licenses: payload.map(value =>
    ({ path: value.path, license: value.license })).sort((a, b) => a.path.localeCompare(b.path, "en")) });
  const reportBytes = canonical({ format: "AXDIRREPORT1", diagnostics: [],
    reachableResourceCount: input.resources.length,
    payloadBytes: payload.reduce((sum, value) => sum + value.bytes.byteLength, 0), deterministic: true,
    networkPolicy: "same-origin-only", sourceOutputSeparated: true });
  for (const [path, role, metadataBytes] of [["manifest.json", "manifest", manifestBytes],
    ["licenses.json", "licenses", licensesBytes], ["build-report.json", "report", reportBytes]] as const) {
    const hash = await digest(metadataBytes);
    if (!SHA.test(hash)) throw new Error("directory build digest adapter returned invalid output");
    add(path, role, metadataBytes, hash, "project-owned");
  }
  payload.sort((a, b) => a.path.localeCompare(b.path, "en"));
  const totalBytes = payload.reduce((sum, value) => sum + value.bytes.byteLength, 0);
  if (totalBytes > input.maximumOutputBytes) throw new RangeError("directory build exceeds explicit output budget");
  const outputLedger = payload.map(value => ({ path: value.path, role: value.role, bytes: value.bytes.byteLength,
    sha256: value.sha256, integrity: value.integrity })), ledgerDigest = await digest(canonical(outputLedger));
  if (!SHA.test(ledgerDigest)) throw new Error("directory build digest adapter returned invalid output");
  const files = Object.freeze(payload.map(value => Object.freeze({ path: value.path, role: value.role,
    bytes: value.bytes.slice(), sha256: value.sha256, integrity: value.integrity })));
  return Object.freeze({ format: "AXDIRBUILD1", files, totalBytes, irSha256: input.ir.sha256,
    runtimeSha256: input.runtime.sha256, sourcePackageHash: input.sourcePackageHash, ledgerDigest });
}
