# Windows authenticated native worker session research

Status: research and contract draft only. No experiment, verification, approval, publication, or adoption.

## Discovery result

`npm run catalog:validated` was attempted first and refused because AX-AST-135 production evidence is stale. Manual search
of the approved registry, request inputs, open candidates, and rejected/failed Windows work found no capability that both
launches an exact worker binary and transfers an exact retained filesystem root handle. AX-TOOL-CAP-031/EVIDAUTH1
authenticates evidence reviewers but owns no process or kernel handle authority. WINMOVE01, WINHANDLE01, and NTRENAME01
are filesystem mutation experiments; they do not authenticate their caller or launcher. This proposal is merge-linked
to NTRENAME01 and distinguished from EVIDAUTH1.

The request must not be canonically published until the validated catalog can rebuild and the recorded intent searches
can produce normal discovery/composition receipts.

## Primary Microsoft evidence

- Windows documents that inherited handles refer to the same kernel object with the same rights. It recommends
  `PROC_THREAD_ATTRIBUTE_HANDLE_LIST` to restrict inheritance to an explicit list:
  https://learn.microsoft.com/en-us/windows/win32/procthread/inheritance
- `UpdateProcThreadAttribute` requires listed handles to be inheritable and requires `bInheritHandles=TRUE`:
  https://learn.microsoft.com/en-us/windows/desktop/api/processthreadsapi/nf-processthreadsapi-updateprocthreadattribute
- `CreateProcess` should receive an explicit application name to avoid executable-name parsing ambiguity, and supports
  `STARTUPINFOEX` with extended attributes:
  https://learn.microsoft.com/en-us/windows/win32/api/processthreadsapi/nf-processthreadsapi-createprocessw
- Anonymous pipe endpoints can be inherited for private parent-child communication; the parent must prevent inheritance
  of its own opposite endpoints:
  https://learn.microsoft.com/en-us/windows/win32/procthread/creating-a-child-process-with-redirected-input-and-output
- A process can be created suspended, assigned to a job, and then resumed. Closing a job configured with
  `JOB_OBJECT_LIMIT_KILL_ON_JOB_CLOSE` terminates its associated processes:
  https://learn.microsoft.com/en-us/windows/win32/api/jobapi2/nf-jobapi2-assignprocesstojobobject
  and https://learn.microsoft.com/en-us/windows/win32/api/winnt/ns-winnt-jobobject_basic_limit_information
- `FILE_ID_INFO` combines a 64-bit volume serial and 128-bit file ID to identify an open file object:
  https://learn.microsoft.com/en-us/windows/win32/api/winbase/ns-winbase-file_id_info
- Named pipes can carry an explicit security descriptor and logon-SID DACL, and the server can query the client PID.
  Those controls are useful for a broker but add an independently attackable namespace and impersonation policy:
  https://learn.microsoft.com/en-us/windows/win32/ipc/named-pipe-security-and-access-rights and
  https://learn.microsoft.com/en-us/windows/win32/api/winbase/nf-winbase-getnamedpipeclientprocessid

## Selected smallest boundary

Select a parent-created worker session using explicit handle inheritance, not a named-pipe broker. The trusted Axiom
publication host already possesses the authenticated EVIDAUTH/release decision. It opens and verifies the worker and
root, creates private anonymous control pipes, then creates one suspended worker with an explicit handle list containing
only the child pipe endpoints and the exact root handle. This avoids treating a pipe name, PID, command line, environment
variable, or client-provided hash as authority.

The launcher opens the worker image for read while denying write/delete sharing, hashes that same handle once, records
its file ID/volume, retains it through process creation, passes a non-null exact `lpApplicationName`, and rechecks the
open image object after `CreateProcessW`. It opens the root itself from a contained publication-plan target, rejects
reparse/remote/non-NTFS roots, and derives root file ID, full volume identity, filesystem, and access from the retained
handle. Client assertions never select or bless either object.

The process starts suspended, is assigned to a one-process kill-on-close job, and resumes only after the parent has
closed every unintended inheritable duplicate. A nonce-bound hello and terminal receipt travel only through the private
inherited pipes. The parent binds the returned process handle/PID, worker and root object identities, envelope hash,
nonce, expiry, job identity, exact handle-list digest, and operation ID. One terminal receipt consumes the session.

`DuplicateHandle` into an unrelated pre-existing process is rejected for the initial scope because PID reuse, target
process authentication, and broker ACLs create a larger boundary. A named-pipe fallback is also rejected. If later
needed, it requires `FILE_FLAG_FIRST_PIPE_INSTANCE`, `PIPE_REJECT_REMOTE_CLIENTS`, an exact logon-SID DACL,
`GetNamedPipeClientProcessId` equality with the retained child process handle, and a separately reviewed impersonation
policy. It must never silently replace explicit inherited pipes.

## Contract

Proposed capability: `platform.windows-authenticated-native-worker-session`.

Proposed signature:

`createWindowsAuthenticatedNativeWorkerLauncher(platform): Launcher; launcher.launch(authenticatedEnvelope,
workerArtifact, containedRootTarget): WorkerSession; session.executeOne(frozenRequest): TerminalReceipt`

The authenticated envelope is supplied by the already-authenticated publication host and binds release-set/operation
identity, exact worker artifact hash and version, contained root target and expected handle identity, allowed worker
protocol/version, one nonce, issue/expiry time, and fallback refusal. This capability verifies the envelope binding; it
does not authenticate human actors or create publication authority.

Ownership is one launcher-owned worker image handle, root handle, process/thread handles, kill-on-close job, two private
pipe endpoints, one bounded request/receipt buffer, and one consumed operation record. The child borrows only explicitly
inherited duplicates. Every handle closes in reverse order; worker exit, timeout, broken pipe, parent death, unexpected
child process, or partial hello closes the job and returns no mutation authority.

Failure policy rejects stale/replayed/unauthenticated envelopes; worker hash/version/file-ID drift; executable reparse,
write/delete sharing, path or image substitution; unexpected inherited handles; root containment/ID/volume/filesystem/
reparse/access drift; process/job assignment failure; nonce/PID/protocol disagreement; oversize or extra fields; timeout;
foreign pipe data; or missing terminal reconciliation. It never falls back to command-line hashes, environment secrets,
named pipes, client-opened roots, unrestricted `bInheritHandles`, shell execution, or a persistent unauthenticated broker.

Threat model covers a same-user local process racing paths, connecting to guessed IPC names, replaying packets, passing
false hashes/IDs, or attempting handle confusion; mutable worker/root paths; accidental inheritable handles; worker crash
or compromise after launch; and parent interruption. It does not defend a compromised Axiom publication host, kernel,
administrator/debug privilege, stolen signing/review keys, or malicious bytes already approved under the expected hash.

Compatibility is Windows 10 1709+ x64 desktop, same session, local fixed NTFS, non-PPL parent/child, explicit
`STARTUPINFOEX`, and one worker. Nested-job incompatibility, AppContainer, service/session crossing, PPL, remote roots,
Wine, and non-Windows hosts decline.

Performance budget: warm resident-session `executeOne` overhead excluding the worker's mutation must be P95 <= 1 ms
over 300 samples after 50 warmups; cold launch must be reported separately with P50/P95/P99/max and must not be hidden
inside a changed EVIDAUTH baseline. Combined EVIDAUTH plus launcher plus NTRENAME must independently meet the existing
end-to-end publication budget before verification. Allocation is fixed and bounded: one child, one job, three inherited
handles (root, input, output), maximum 16 KiB frames, one operation, no queue, reconnect, retry, or polling loop.

Fallback: decline publication, retain staged bytes and journal evidence, and surface that the authenticated native worker
channel is unavailable. Do not invoke NTRENAME01 with self-asserted hashes or path-opened root authority.

## Experiment decision

No experiment is justified yet. The missing validated catalog prevents a canonical discovery receipt and request
publication, and the authenticated-envelope input must be independently reviewed before native code can honestly test
authority. A later isolated experiment should first prove hostile handle-list inheritance, image/root path swaps, job
assignment/parent death, pipe spoofing, replay/expiry, and complete cleanup, then benchmark cold launch and warm one-use
execution. It must remain outside production.
