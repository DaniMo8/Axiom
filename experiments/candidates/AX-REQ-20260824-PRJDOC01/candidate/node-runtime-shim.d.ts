declare module "node:child_process" {
    interface SpawnSyncOptionsCandidate {
        readonly encoding: "utf8";
        readonly windowsHide: boolean;
    }
    interface SpawnSyncResultCandidate {
        readonly status: number | null;
        readonly stdout: string;
        readonly stderr: string;
    }
    export function spawnSync(command: string, args: readonly string[],
    options: SpawnSyncOptionsCandidate): SpawnSyncResultCandidate;
}

declare module "node:process" {
    export const argv: readonly string[];
    export const execPath: string;
}
