using System.Diagnostics;
using System.Runtime.InteropServices;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using Microsoft.Win32.SafeHandles;

record HandshakeRequest(string Format, string RootPath, string ClientNonce, string ClaimedCandidateSha256,
    string ClaimedToolSha256, string ExpectedRootFileId, string ExpectedVolume, string ExpiresAt);
record AcquireRequest(string Format, string SessionId, string OperationId, string StagedLeaf, string DestinationLeaf, string? PriorSha256, string ExpiresAt);
record PublishRequest(string Format, string SessionId, string OperationId, string AuthorityId);
record ShutdownRequest(string Format, string SessionId);
record StatusRequest(string Format, string StatusHex);
record RootProbeRequest(string Format, string RootPath);
sealed record Identity(ulong Volume, string FileId, uint Links);
sealed record Session(string Id, string ClientNonce, string ServerNonce, string ClaimedCandidateSha256,
    string ClaimedToolSha256, DateTimeOffset ExpiresAt, SafeFileHandle Root, Identity RootIdentity,
    HashSet<string> ConsumedOperations) : IDisposable { public void Dispose() => Root.Dispose(); }
sealed record Authority(string Id, Session Session, string OperationId, string StagedLeaf, string DestinationLeaf,
    DateTimeOffset ExpiresAt, SafeFileHandle Staged, SafeFileHandle? Prior, Identity StagedIdentity, string StagedSha256,
    Identity? PriorIdentity, string? PriorSha256) : IDisposable { public void Dispose() { Staged.Dispose(); Prior?.Dispose(); } }

static class Program {
    const uint Read = 0x80000000, Write = 0x40000000, Delete = 0x00010000, ShareAll = 7, OpenExisting = 3;
    const uint BackupSemantics = 0x02000000, OpenReparsePoint = 0x00200000, WriteThrough = 0x80000000;
    const uint FileReadData = 1, ReadAttributes = 0x80, Synchronize = 0x00100000, NativeWriteThrough = 0x2,
        SyncNonAlert = 0x20, NonDirectory = 0x40;
    const int FileIdClass = 18, StandardClass = 1, AttributeTagClass = 9, RenameClass = 10, RenameExClass = 65,
        MaxSessions = 4, MaxAuthorities = 8;
    static readonly Dictionary<string, Session> Sessions = [];
    static readonly Dictionary<string, Authority> Authorities = [];
    sealed record NativeOpen(SafeFileHandle? Handle, int NtStatus, int IoStatus, bool Absent);
    [StructLayout(LayoutKind.Sequential)] struct FileIdInfo { public ulong Volume; public Guid FileId; }
    [StructLayout(LayoutKind.Sequential)] struct StandardInfo { public long AllocationSize, EndOfFile; public uint Links;
        [MarshalAs(UnmanagedType.Bool)] public bool DeletePending; [MarshalAs(UnmanagedType.Bool)] public bool Directory; }
    [StructLayout(LayoutKind.Sequential)] struct AttributeTagInfo { public uint Attributes, ReparseTag; }
    [StructLayout(LayoutKind.Sequential)] struct IoStatusBlock { public nint Status; public nuint Information; }
    [StructLayout(LayoutKind.Sequential)] struct UnicodeString { public ushort Length, MaximumLength; public nint Buffer; }
    [StructLayout(LayoutKind.Sequential)] struct ObjectAttributes { public uint Length; public nint RootDirectory, ObjectName;
        public uint Attributes; public nint SecurityDescriptor, SecurityQos; }
    [StructLayout(LayoutKind.Explicit, Size = 24)] struct AbiRenameOracle { [FieldOffset(0)] public byte Replace;
        [FieldOffset(8)] public nint RootDirectory; [FieldOffset(16)] public uint FileNameLength; [FieldOffset(20)] public char FileName; }
    [DllImport("kernel32", CharSet = CharSet.Unicode, SetLastError = true)] static extern SafeFileHandle CreateFileW(
        string name, uint access, uint share, nint security, uint creation, uint flags, nint template);
    [DllImport("kernel32", SetLastError = true)] static extern bool FlushFileBuffers(SafeFileHandle handle);
    [DllImport("kernel32", SetLastError = true)] static extern bool GetFileInformationByHandleEx(SafeFileHandle handle,
        int informationClass, nint information, uint size);
    [DllImport("kernel32", CharSet = CharSet.Unicode, SetLastError = true)] static extern bool GetVolumePathNameW(string name, StringBuilder path, uint size);
    [DllImport("kernel32", CharSet = CharSet.Unicode, SetLastError = true)] static extern bool GetVolumeInformationW(string root,
        StringBuilder? name, uint nameSize, out uint serial, out uint maxComponent, out uint flags, StringBuilder fs, uint fsSize);
    [DllImport("kernel32", CharSet = CharSet.Unicode, SetLastError = true)] static extern bool GetVolumeInformationByHandleW(
        SafeFileHandle root, StringBuilder? name, uint nameSize, out uint serial, out uint maxComponent, out uint flags,
        StringBuilder fs, uint fsSize);
    [DllImport("kernel32", CharSet = CharSet.Unicode)] static extern uint GetDriveTypeW(string root);
    [DllImport("ntdll.dll")] static extern int NtSetInformationFile(SafeFileHandle handle, ref IoStatusBlock io,
        nint information, uint length, int informationClass);
    [DllImport("ntdll.dll")] static extern int NtOpenFile(out SafeFileHandle handle, uint access,
        ref ObjectAttributes attributes, ref IoStatusBlock io, uint share, uint options);
    [DllImport("ntdll.dll")] static extern uint RtlNtStatusToDosError(int status);

    static void Exact(JsonElement root, params string[] names) { var actual = root.EnumerateObject().Select(v => v.Name).Order().ToArray();
        if (!actual.SequenceEqual(names.Order())) throw new InvalidDataException("schema"); }
    static DateTimeOffset Expiry(string text) { if (!DateTimeOffset.TryParseExact(text, "O", null,
            System.Globalization.DateTimeStyles.RoundtripKind, out var value) || value <= DateTimeOffset.UtcNow
            || value > DateTimeOffset.UtcNow.AddMinutes(5)) throw new InvalidDataException("expiry"); return value; }
    static void Token(string value, string label, int min = 16) { if (value.Length < min || value.Length > 128
            || value.Any(c => !char.IsAsciiLetterOrDigit(c) && c is not '-' and not '_')) throw new InvalidDataException(label); }
    static void Digest(string value, string label) { if (value.Length != 64 || value.Any(c => !Uri.IsHexDigit(c))) throw new InvalidDataException(label); }
    static void FileId(string value) { if (value.Length != 32 || value.Any(c => !Uri.IsHexDigit(c)))
            throw new InvalidDataException("expected-root-id"); }
    static void Leaf(string value) { if (value.Length is < 1 or > 240 || value is "." or ".."
            || value.IndexOfAny(['/', '\\', ':']) >= 0 || Path.GetFileName(value) != value) throw new InvalidDataException("invalid-leaf"); }
    static SafeFileHandle OpenRoot(string path) { var h = CreateFileW(path, Read, ShareAll, 0, OpenExisting,
            BackupSemantics | OpenReparsePoint, 0); if (h.IsInvalid) throw new IOException($"root-open:{Marshal.GetLastWin32Error()}"); return h; }
    static bool IsAbsent(int status) => unchecked((uint)status) is 0xC000000F or 0xC0000034 or 0xC000003A;
    static NativeOpen OpenRelative(SafeFileHandle root, string leaf, uint access, uint extraOptions = 0) {
        var bytes = Encoding.Unicode.GetBytes(leaf); var name = Marshal.AllocHGlobal(bytes.Length);
        var unicodePointer = Marshal.AllocHGlobal(Marshal.SizeOf<UnicodeString>());
        try { Marshal.Copy(bytes, 0, name, bytes.Length); Marshal.StructureToPtr(new UnicodeString {
                Length = (ushort)bytes.Length, MaximumLength = (ushort)bytes.Length, Buffer = name }, unicodePointer, false);
            var attributes = new ObjectAttributes { Length = (uint)Marshal.SizeOf<ObjectAttributes>(),
                RootDirectory = root.DangerousGetHandle(), ObjectName = unicodePointer, Attributes = 0x40 };
            var io = new IoStatusBlock(); var status = NtOpenFile(out var handle, access, ref attributes, ref io, ShareAll,
                OpenReparsePoint | SyncNonAlert | NonDirectory | extraOptions); var completion = unchecked((int)io.Status);
            if (status == 0 && completion == 0) return new(handle, status, completion, false);
            handle?.Dispose(); if (IsAbsent(status)) return new(null, status, completion, true);
            return new(null, status, completion, false);
        } finally { Marshal.FreeHGlobal(unicodePointer); Marshal.FreeHGlobal(name); }
    }
    static T Info<T>(SafeFileHandle handle, int kind) where T : struct { var size = Marshal.SizeOf<T>(); var memory = Marshal.AllocHGlobal(size);
        try { if (!GetFileInformationByHandleEx(handle, kind, memory, (uint)size)) throw new IOException($"file-info:{kind}:{Marshal.GetLastWin32Error()}");
            return Marshal.PtrToStructure<T>(memory); } finally { Marshal.FreeHGlobal(memory); } }
    static Identity Identify(SafeFileHandle handle) { var id = Info<FileIdInfo>(handle, FileIdClass); var standard = Info<StandardInfo>(handle, StandardClass);
        return new(id.Volume, id.FileId.ToString("N"), standard.Links); }
    static void NoReparse(SafeFileHandle handle, string label) { if ((Info<AttributeTagInfo>(handle, AttributeTagClass).Attributes & 0x400) != 0)
            throw new InvalidDataException($"{label}-reparse"); }
    static string Hash(SafeFileHandle handle) { using var borrowed = new SafeFileHandle(handle.DangerousGetHandle(), false);
        using var stream = new FileStream(borrowed, FileAccess.Read, 4096, false); stream.Position = 0;
        return Convert.ToHexString(SHA256.HashData(stream)).ToLowerInvariant(); }

    static object Handshake(HandshakeRequest request) {
        if (IntPtr.Size != 8 || !OperatingSystem.IsWindowsVersionAtLeast(10, 0, 16299)) throw new InvalidDataException("unsupported-platform");
        if (Sessions.Count >= MaxSessions) throw new InvalidDataException("session-capacity"); Token(request.ClientNonce, "client-nonce");
        Digest(request.ClaimedCandidateSha256, "candidate-hash"); Digest(request.ClaimedToolSha256, "tool-hash");
        FileId(request.ExpectedRootFileId); Token(request.ExpectedVolume, "expected-volume", 1);
        var expiry = Expiry(request.ExpiresAt);
        var rootPath = Path.GetFullPath(request.RootPath); if (rootPath.StartsWith("\\\\")) throw new InvalidDataException("remote-root");
        var volumePath = new StringBuilder(32768); if (!GetVolumePathNameW(rootPath, volumePath, (uint)volumePath.Capacity)) throw new IOException("volume-path");
        if (GetDriveTypeW(volumePath.ToString()) != 3) throw new InvalidDataException("local-fixed-required");
        var root = OpenRoot(rootPath); try { NoReparse(root, "root"); var identity = Identify(root); var fs = new StringBuilder(32);
            if (!GetVolumeInformationByHandleW(root, null, 0, out var serial, out _, out _, fs, (uint)fs.Capacity)
                || fs.ToString() != "NTFS") throw new InvalidDataException("handle-derived-ntfs-required");
            if (identity.FileId != request.ExpectedRootFileId.ToLowerInvariant() || identity.Volume.ToString() != request.ExpectedVolume)
                throw new InvalidDataException("expected-root-identity");
            var id = Convert.ToHexString(RandomNumberGenerator.GetBytes(16)).ToLowerInvariant();
            var serverNonce = Convert.ToHexString(RandomNumberGenerator.GetBytes(16)).ToLowerInvariant();
            Sessions.Add(id, new(id, request.ClientNonce, serverNonce, request.ClaimedCandidateSha256.ToLowerInvariant(),
                request.ClaimedToolSha256.ToLowerInvariant(), expiry, root, identity, []));
            root = new SafeFileHandle(0, false); return new { Format = "AXNTRENAMESESSION1", SessionId = id, request.ClientNonce,
                ServerNonce = serverNonce, ClaimedCandidateSha256 = request.ClaimedCandidateSha256.ToLowerInvariant(),
                ClaimedToolSha256 = request.ClaimedToolSha256.ToLowerInvariant(), MutationAuthority = "none-experimental-oracle",
                ProductionEligible = false,
                ExpiresAt = expiry.ToString("O"), Architecture = "x64", Filesystem = "NTFS", DriveType = "fixed", Root = identity,
                VolumeExact = identity.Volume.ToString(), HandleVolumeSerial = serial, MaxOutstanding = MaxAuthorities };
        } finally { root.Dispose(); }
    }
    static object Acquire(AcquireRequest request) {
        if (!Sessions.TryGetValue(request.SessionId, out var session) || session.ExpiresAt <= DateTimeOffset.UtcNow) throw new InvalidDataException("session");
        Token(request.OperationId, "operation-id", 1); Leaf(request.StagedLeaf); Leaf(request.DestinationLeaf);
        if (Authorities.Count >= MaxAuthorities || !session.ConsumedOperations.Add(request.OperationId))
            throw new InvalidDataException("operation-capacity-or-duplicate");
        var expiry = Expiry(request.ExpiresAt); if (expiry > session.ExpiresAt) throw new InvalidDataException("authority-outlives-session");
        SafeFileHandle? staged = null, prior = null;
        try { var stagedOpen = OpenRelative(session.Root, request.StagedLeaf, Read | Write | Delete | Synchronize, NativeWriteThrough);
            if (stagedOpen.Handle is null) throw new InvalidDataException(stagedOpen.Absent ? "staged-missing" :
                $"staged-open:0x{unchecked((uint)stagedOpen.NtStatus):x8}:0x{unchecked((uint)stagedOpen.IoStatus):x8}");
            staged = stagedOpen.Handle; NoReparse(staged, "staged");
            var stagedIdentity = Identify(staged); var stagedHash = Hash(staged);
            var priorOpen = OpenRelative(session.Root, request.DestinationLeaf, FileReadData | ReadAttributes | Delete | Synchronize);
            if (priorOpen.Handle is null && !priorOpen.Absent) throw new InvalidDataException(
                $"prior-open:0x{unchecked((uint)priorOpen.NtStatus):x8}:0x{unchecked((uint)priorOpen.IoStatus):x8}");
            prior = priorOpen.Handle;
            Identity? priorIdentity = null; string? priorHash = null; if (prior is not null) { NoReparse(prior, "prior"); priorIdentity = Identify(prior); priorHash = Hash(prior); }
            if (stagedIdentity.Volume != session.RootIdentity.Volume || stagedIdentity.Links != 1
                || (priorIdentity is not null && (priorIdentity.Volume != stagedIdentity.Volume || priorIdentity.Links != 1 || priorIdentity.FileId == stagedIdentity.FileId))
                || priorHash != request.PriorSha256) throw new InvalidDataException("identity-or-prior-fence");
            var id = Convert.ToHexString(RandomNumberGenerator.GetBytes(16)).ToLowerInvariant(); Authorities.Add(id,
                new(id, session, request.OperationId, request.StagedLeaf, request.DestinationLeaf, expiry, staged, prior,
                    stagedIdentity, stagedHash, priorIdentity, priorHash)); staged = null; prior = null;
            return new { Format = "AXNTRENAMEAUTH2", request.SessionId, request.OperationId, AuthorityId = id,
                session.ClientNonce, session.ServerNonce, session.ClaimedCandidateSha256, session.ClaimedToolSha256,
                MutationAuthority = "none-experimental-oracle", ProductionEligible = false, ExpiresAt = expiry.ToString("O"),
                Staged = stagedIdentity, StagedSha256 = stagedHash, Prior = priorIdentity, PriorSha256 = priorHash, request.DestinationLeaf };
        } finally { staged?.Dispose(); prior?.Dispose(); }
    }
    static string Classify(int status) => unchecked((uint)status) switch { 0 => "success-pending-reconciliation",
        0xC0000004 => "information-length-mismatch", 0xC000000D => "invalid-native-parameter", 0xC0000022 => "native-access-denied",
        0xC00000D4 => "cross-volume-refused", 0xC0000033 => "invalid-object-name", 0xC0000035 => "destination-collision",
        0x00000103 => "asynchronous-completion-unsupported", _ => "unknown-ntstatus-refused" };
    static object Publish(PublishRequest request) {
        var timer = Stopwatch.StartNew(); if (!Authorities.Remove(request.AuthorityId, out var authority)) throw new InvalidDataException("authority-or-replay");
        using (authority) {
            if (authority.Session.Id != request.SessionId || authority.OperationId != request.OperationId || authority.ExpiresAt <= DateTimeOffset.UtcNow)
                throw new InvalidDataException("authority-binding-or-expiry");
            if (!FlushFileBuffers(authority.Staged) || Identify(authority.Staged) != authority.StagedIdentity || Hash(authority.Staged) != authority.StagedSha256
                || (authority.Prior is not null && (Identify(authority.Prior) != authority.PriorIdentity || Hash(authority.Prior) != authority.PriorSha256)))
                throw new InvalidDataException("stale-authority");
            var name = Encoding.Unicode.GetBytes(authority.DestinationLeaf); const int tail = 20;
            if (Marshal.OffsetOf<AbiRenameOracle>(nameof(AbiRenameOracle.RootDirectory)).ToInt32() != 8
                || Marshal.OffsetOf<AbiRenameOracle>(nameof(AbiRenameOracle.FileNameLength)).ToInt32() != 16
                || Marshal.OffsetOf<AbiRenameOracle>(nameof(AbiRenameOracle.FileName)).ToInt32() != 20) throw new InvalidDataException("abi-layout");
            var memory = Marshal.AllocHGlobal(checked(tail + name.Length)); var io = new IoStatusBlock(); int status;
            try { for (var i = 0; i < tail; i++) Marshal.WriteByte(memory, i, 0);
                if (authority.Prior is null) Marshal.WriteByte(memory, 0, 1); else Marshal.WriteInt32(memory, 0, 3);
                Marshal.WriteIntPtr(memory, 8, authority.Session.Root.DangerousGetHandle()); Marshal.WriteInt32(memory, 16, name.Length);
                Marshal.Copy(name, 0, IntPtr.Add(memory, tail), name.Length); status = NtSetInformationFile(authority.Staged, ref io, memory,
                    (uint)(tail + name.Length), authority.Prior is null ? RenameClass : RenameExClass); } finally { Marshal.FreeHGlobal(memory); }
            var completion = unchecked((int)io.Status); var state = "foreign"; Identity? final = null, stagedLinkIdentity = null; string? finalHash = null, stagedHash = null;
            try { var finalOpen = OpenRelative(authority.Session.Root, authority.DestinationLeaf, FileReadData | ReadAttributes | Synchronize);
                if (finalOpen.Handle is null && !finalOpen.Absent) throw new IOException("final-open-foreign"); using var finalHandle = finalOpen.Handle;
                if (finalHandle is not null) { final = Identify(finalHandle); finalHash = Hash(finalHandle); }
                var stagedOpen = OpenRelative(authority.Session.Root, authority.StagedLeaf, FileReadData | ReadAttributes | Synchronize);
                if (stagedOpen.Handle is null && !stagedOpen.Absent) throw new IOException("staged-open-foreign"); using var stagedLink = stagedOpen.Handle;
                if (stagedLink is not null) { stagedLinkIdentity = Identify(stagedLink); stagedHash = Hash(stagedLink); }
                if (final == authority.StagedIdentity && finalHash == authority.StagedSha256 && stagedLink is null) state = "published";
                else if (final == authority.PriorIdentity && finalHash == authority.PriorSha256 && stagedLinkIdentity == authority.StagedIdentity
                    && stagedHash == authority.StagedSha256) state = "prior";
            } catch { state = "foreign"; }
            return new { Format = "AXNTRENAMERECEIPT2", request.SessionId, request.OperationId, request.AuthorityId,
                authority.Session.ClientNonce, authority.Session.ServerNonce,
                authority.Session.ClaimedCandidateSha256, authority.Session.ClaimedToolSha256,
                MutationAuthority = "none-experimental-oracle", ProductionEligible = false,
                State = state, NtStatus = $"0x{unchecked((uint)status):x8}", IoStatus = $"0x{unchecked((uint)completion):x8}",
                Classification = status == completion ? Classify(status) : "ntstatus-completion-mismatch", DiagnosticWin32 = RtlNtStatusToDosError(status),
                Prior = authority.PriorIdentity, Final = final, StagedLink = stagedLinkIdentity, authority.StagedIdentity, authority.StagedSha256,
                authority.PriorSha256, FinalSha256 = finalHash, StagedLinkSha256 = stagedHash,
                Scope = "observed-write-through-not-power-loss-proven", ElapsedMs = timer.Elapsed.TotalMilliseconds };
        }
    }
    static object Oracle() => new { Format = "AXNTRENAMEABI1", Architecture = RuntimeInformation.ProcessArchitecture.ToString(),
        Size = Marshal.SizeOf<AbiRenameOracle>(), ReplaceOffset = 0, RootOffset = Marshal.OffsetOf<AbiRenameOracle>(nameof(AbiRenameOracle.RootDirectory)).ToInt32(),
        LengthOffset = Marshal.OffsetOf<AbiRenameOracle>(nameof(AbiRenameOracle.FileNameLength)).ToInt32(),
        FileNameOffset = Marshal.OffsetOf<AbiRenameOracle>(nameof(AbiRenameOracle.FileName)).ToInt32(),
        CreateInformationClass = RenameClass, RetainedPriorInformationClass = RenameExClass,
        RetainedPriorFlags = "FILE_RENAME_REPLACE_IF_EXISTS|FILE_RENAME_POSIX_SEMANTICS",
        StagedNtOpenOption = "FILE_WRITE_THROUGH", StagedNtOpenOptionValue = NativeWriteThrough };
    static object Status(StatusRequest request) { if (request.StatusHex.Length != 10 || !request.StatusHex.StartsWith("0x")
            || !uint.TryParse(request.StatusHex[2..], System.Globalization.NumberStyles.HexNumber, null, out var value))
            throw new InvalidDataException("status-hex");
        return new { Format = "AXNTRENAMESTATUS1", StatusHex = $"0x{value:x8}", Classification = Classify(unchecked((int)value)),
            OpenClassification = IsAbsent(unchecked((int)value)) ? "documented-absence" : "failure-not-absence" }; }
    static object RootProbe(RootProbeRequest request) { var path = Path.GetFullPath(request.RootPath); using var root = OpenRoot(path);
        NoReparse(root, "root"); var identity = Identify(root); return new { Format = "AXNTRENAMEROOTPROBE1",
            RootFileId = identity.FileId, VolumeExact = identity.Volume.ToString(),
            MutationAuthority = "none-preflight-observation", ProductionEligible = false }; }
    static void Reap() { var now = DateTimeOffset.UtcNow;
        foreach (var pair in Authorities.Where(pair => pair.Value.ExpiresAt <= now).ToArray()) { Authorities.Remove(pair.Key); pair.Value.Dispose(); }
        foreach (var pair in Sessions.Where(pair => pair.Value.ExpiresAt <= now).ToArray()) {
            foreach (var authority in Authorities.Where(item => item.Value.Session.Id == pair.Key).ToArray()) {
                Authorities.Remove(authority.Key); authority.Value.Dispose(); }
            Sessions.Remove(pair.Key); pair.Value.Dispose(); }
    }
    static object Shutdown(ShutdownRequest request) { if (!Sessions.Remove(request.SessionId, out var session)) throw new InvalidDataException("session");
        foreach (var pair in Authorities.Where(p => p.Value.Session.Id == request.SessionId).ToArray()) { Authorities.Remove(pair.Key); pair.Value.Dispose(); }
        session.Dispose(); return new { Format = "AXNTRENAMESHUTDOWN1", request.SessionId, Status = "closed" }; }
    static T Decode<T>(string line) => JsonSerializer.Deserialize<T>(line) ?? throw new InvalidDataException("schema");
    static object Dispatch(string line) { using var document = JsonDocument.Parse(line); var root = document.RootElement;
        if (root.ValueKind != JsonValueKind.Object || !root.TryGetProperty("Format", out var formatValue)) throw new InvalidDataException("schema");
        return formatValue.GetString() switch {
            "AXNTRENAMEHANDSHAKE1" => Do(root, ["Format","RootPath","ClientNonce","ClaimedCandidateSha256",
                "ClaimedToolSha256","ExpectedRootFileId","ExpectedVolume","ExpiresAt"],
                () => Handshake(Decode<HandshakeRequest>(line))),
            "AXNTRENAMEACQUIRE2" => Do(root, ["Format","SessionId","OperationId","StagedLeaf","DestinationLeaf","PriorSha256","ExpiresAt"], () => Acquire(Decode<AcquireRequest>(line))),
            "AXNTRENAMEPUBLISH2" => Do(root, ["Format","SessionId","OperationId","AuthorityId"], () => Publish(Decode<PublishRequest>(line))),
            "AXNTRENAMESHUTDOWN1" => Do(root, ["Format","SessionId"], () => Shutdown(Decode<ShutdownRequest>(line))),
            "AXNTRENAMESTATUS1" => Do(root, ["Format","StatusHex"], () => Status(Decode<StatusRequest>(line))),
            "AXNTRENAMEROOTPROBE1" => Do(root, ["Format","RootPath"], () => RootProbe(Decode<RootProbeRequest>(line))),
            "AXNTRENAMEABI1" => Do(root, ["Format"], Oracle), _ => throw new InvalidDataException("unknown-format") }; }
    static object Do(JsonElement root, string[] names, Func<object> action) { Exact(root, names); return action(); }
    public static async Task Main() { while (await Console.In.ReadLineAsync() is { } line) { string? operation = null, session = null;
            try { if (Encoding.UTF8.GetByteCount(line) > 16384) throw new InvalidDataException("oversize"); using var document = JsonDocument.Parse(line);
                if (document.RootElement.TryGetProperty("OperationId", out var op)) operation = op.GetString();
                if (document.RootElement.TryGetProperty("SessionId", out var sid)) session = sid.GetString();
                Reap(); Console.WriteLine(JsonSerializer.Serialize(Dispatch(line)));
            } catch (Exception error) { Console.WriteLine(JsonSerializer.Serialize(new { Format = "AXNTRENAMEERROR2", SessionId = session,
                OperationId = operation, Status = "declined", Code = error.Message })); } }
        foreach (var authority in Authorities.Values) authority.Dispose(); foreach (var session in Sessions.Values) session.Dispose(); }
}
