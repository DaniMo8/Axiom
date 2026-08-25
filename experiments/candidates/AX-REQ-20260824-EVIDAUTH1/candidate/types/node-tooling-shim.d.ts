declare module "node:crypto" {
  interface Hash { update(value: string | ArrayBufferView): Hash; digest(encoding: "hex"): string; }
  export function createHash(algorithm: string): Hash;
}
declare module "node:fs/promises" {
  interface FileHandle { writeFile(value: string | ArrayBufferView): Promise<void>; sync(): Promise<void>; close(): Promise<void>; }
  export function lstat(path: string): Promise<{ isSymbolicLink(): boolean }>;
  export function mkdir(path: string, options?: { recursive?: boolean }): Promise<void>;
  export function open(path: string, flags: string): Promise<FileHandle>;
  export function readFile(path: string): Promise<EvidenceNodeBuffer>;
  export function readFile(path: string, encoding: "utf8"): Promise<string>;
  export function realpath(path: string): Promise<string>;
  export function rename(source: string, target: string): Promise<void>;
}
declare module "node:path" {
  export const sep: string;
  export function isAbsolute(path: string): boolean;
  export function relative(from: string, to: string): string;
  export function resolve(...parts: string[]): string;
}
declare module "node:perf_hooks" { export const performance: { now(): number }; }
interface EvidenceNodeBuffer extends Uint8Array<ArrayBuffer> {
  toString(encoding?: string): string;
}
declare const Buffer: {
  from(value: string | ArrayBufferView, encoding?: string): EvidenceNodeBuffer;
};
