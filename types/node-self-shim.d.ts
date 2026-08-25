declare module "node:test" {
  type TestBody = () => void | Promise<void>;
  const test: (name: string, body: TestBody) => void;
  export default test;
}

declare module "node:assert/strict" {
  interface StrictAssert {
    ok(value: unknown, message?: string): asserts value;
    equal(actual: unknown, expected: unknown, message?: string): void;
    strictEqual(actual: unknown, expected: unknown, message?: string): void;
    notEqual(actual: unknown, expected: unknown, message?: string): void;
    deepEqual(actual: unknown, expected: unknown, message?: string): void;
    notDeepEqual(actual: unknown, expected: unknown, message?: string): void;
    match(actual: string, expected: RegExp, message?: string): void;
    throws(block: () => unknown, expected?: unknown, message?: string): void;
    rejects(block: (() => Promise<unknown>) | Promise<unknown>, expected?: unknown, message?: string): Promise<void>;
  }
  const assert: StrictAssert;
  export default assert;
}

declare module "node:fs/promises" {
  interface SelfDirent {
    name: string;
    isDirectory(): boolean;
  }
  export function readFile(path: string): Promise<Uint8Array<ArrayBuffer>>;
  export function readFile(path: string, encoding: "utf8"): Promise<string>;
  export function writeFile(path: string, data: ArrayBufferView | string): Promise<void>;
  export function writeFile(path: string, data: ArrayBufferView | string,
    options: { encoding?: "utf8"; flag?: string }): Promise<void>;
  export function mkdir(path: string, options?: { recursive?: boolean }): Promise<void>;
  export function readdir(path: string, options: { withFileTypes: true }): Promise<SelfDirent[]>;
  export function rename(oldPath: string, newPath: string): Promise<void>;
  export function stat(path: string): Promise<unknown>;
}

declare module "node:crypto" {
  interface SelfHash {
    update(data: string | ArrayBufferView): SelfHash;
    digest(encoding: "hex"): string;
  }
  export function createHash(algorithm: string): SelfHash;
  export function hash(algorithm: "sha256", data: ArrayBufferView,
    outputEncoding: "hex"): string;
}

declare module "node:fs" {
  export function readFileSync(path: string, encoding: "utf8"): string;
  export function readFileSync(path: string): SelfNodeBuffer;
}

declare module "node:worker_threads" {
  interface SelfWorkerOptions {
    type?: "module";
    execArgv?: readonly string[];
  }
  export class Worker {
    constructor(filename: URL, options?: SelfWorkerOptions);
    on(event: "message", listener: (message: unknown) => void): this;
    on(event: "error", listener: (error: Error) => void): this;
    once(event: "error", listener: (error: Error) => void): this;
    off(event: "message", listener: (message: unknown) => void): this;
    off(event: "error", listener: (error: Error) => void): this;
    postMessage(message: unknown): void;
    terminate(): Promise<number>;
  }
}

interface SelfNodeBuffer extends Uint8Array<ArrayBuffer> {
  toString(encoding?: string): string;
  readUInt32LE(offset: number): number;
}

declare const process: {
  readonly env: Readonly<Record<string, string | undefined>>;
  exit(code?: number): never;
};
