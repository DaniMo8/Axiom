# WINHANDLE01 isolated experimental attempt

The source-only candidate builds reproducibly with .NET SDK 9.0.306 using disposable output and intermediate directories outside candidate authority. No native dependency was downloaded.

Focused test result: **failed** (2 passed, 1 failed). Malformed leaf, UNC authority, hardlink/reparse alias, stale prior, replay, and worker-termination refusal checks passed. The valid handle-relative publish returned reconciliation state `foreign` with Win32 error 87 (`ERROR_INVALID_PARAMETER`) from `SetFileInformationByHandle`; no rename occurred. The likely remaining issue is exact variable-tail `FILE_RENAME_INFO` buffer sizing/alignment. This attempt is retained as negative evidence and is not eligible for lifecycle transition.

The full-adapter benchmark was not run because the correctness gate failed. No power-loss claim is made. The candidate remains `contracted`, production-importable remains false, and strict durable-publication consumers must decline it.
