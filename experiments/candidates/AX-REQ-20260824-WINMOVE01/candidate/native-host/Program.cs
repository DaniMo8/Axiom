using System.Diagnostics;
using System.Runtime.InteropServices;
using System.Security.Cryptography;
using System.Text.Json;
using Microsoft.Win32.SafeHandles;

internal sealed record Request(string OperationId, string StagedPath, string DestinationPath,
    string StagedSha256, string? DestinationSha256);
internal sealed record Receipt(string Format, string OperationId, string Status, string? PriorDestinationSha256,
    string FinalDestinationSha256, string StagedSha256, string StagedIdentity, string? DestinationIdentity,
    uint Flags, int NativeError, double ElapsedMs);

internal static class Program
{
    private const uint ReplaceExisting = 0x1, WriteThrough = 0x8;
    private const int FileIdInfo = 18;

    [StructLayout(LayoutKind.Sequential)]
    private struct FileId { public ulong VolumeSerialNumber; public Guid Id; }

    [DllImport("kernel32.dll", CharSet = CharSet.Unicode, SetLastError = true)]
    [return: MarshalAs(UnmanagedType.Bool)]
    private static extern bool MoveFileExW(string existing, string destination, uint flags);
    [DllImport("kernel32.dll", SetLastError = true)]
    [return: MarshalAs(UnmanagedType.Bool)]
    private static extern bool FlushFileBuffers(SafeFileHandle handle);
    [DllImport("kernel32.dll", SetLastError = true)]
    [return: MarshalAs(UnmanagedType.Bool)]
    private static extern bool GetFileInformationByHandleEx(SafeFileHandle handle, int infoClass,
        out FileId info, uint size);

    private static string Hash(string path)
    {
        using var stream = new FileStream(path, FileMode.Open, FileAccess.Read, FileShare.Read);
        return Convert.ToHexString(SHA256.HashData(stream)).ToLowerInvariant();
    }

    private static string Hash(FileStream stream)
    {
        stream.Position = 0;
        var value = Convert.ToHexString(SHA256.HashData(stream)).ToLowerInvariant();
        stream.Position = 0;
        return value;
    }

    private static string Identity(FileStream stream)
    {
        if (!GetFileInformationByHandleEx(stream.SafeFileHandle, FileIdInfo, out var value,
            (uint)Marshal.SizeOf<FileId>())) throw new IOException("file identity unavailable",
                Marshal.GetExceptionForHR(Marshal.GetHRForLastWin32Error()));
        return $"{value.VolumeSerialNumber:x16}:{value.Id:N}";
    }

    private static void Fence(string path)
    {
        var full = Path.GetFullPath(path);
        if (!Path.IsPathFullyQualified(full) || full.Length > 32767) throw new IOException("path is invalid");
        for (var current = new FileInfo(full).Directory; current is not null; current = current.Parent)
            if ((current.Attributes & FileAttributes.ReparsePoint) != 0) throw new IOException("reparse path rejected");
        if (File.Exists(full) && (File.GetAttributes(full) & FileAttributes.ReparsePoint) != 0)
            throw new IOException("reparse file rejected");
    }

    private static Receipt Publish(Request request)
    {
        var watch = Stopwatch.StartNew();
        if (!OperatingSystem.IsWindows()) throw new PlatformNotSupportedException();
        var staged = Path.GetFullPath(request.StagedPath);
        var destination = Path.GetFullPath(request.DestinationPath);
        Fence(staged); Fence(destination);
        if (!StringComparer.OrdinalIgnoreCase.Equals(Path.GetPathRoot(staged), Path.GetPathRoot(destination)))
            throw new IOException("cross-volume move rejected");
        using var source = new FileStream(staged, FileMode.Open, FileAccess.ReadWrite, FileShare.Read);
        var sourceId = Identity(source);
        var sourceHash = Hash(source);
        if (!StringComparer.Ordinal.Equals(sourceHash, request.StagedSha256)) throw new IOException("staged hash is stale");
        string? destinationId = null, destinationHash = null;
        if (File.Exists(destination))
        {
            using var prior = new FileStream(destination, FileMode.Open, FileAccess.Read, FileShare.Read);
            destinationId = Identity(prior); destinationHash = Hash(destination);
            if (destinationId == sourceId) throw new IOException("source and destination alias");
        }
        if (!StringComparer.Ordinal.Equals(destinationHash, request.DestinationSha256))
            throw new IOException("destination hash is stale");
        if (!FlushFileBuffers(source.SafeFileHandle)) throw new IOException("FlushFileBuffers failed",
            Marshal.GetExceptionForHR(Marshal.GetHRForLastWin32Error()));
        if (Identity(source) != sourceId || Hash(source) != sourceHash) throw new IOException("staged authority changed");
        source.Dispose();
        var flags = ReplaceExisting | WriteThrough;
        var moved = MoveFileExW(staged, destination, flags);
        var nativeError = moved ? 0 : Marshal.GetLastWin32Error();
        var finalHash = File.Exists(destination) ? Hash(destination) : "";
        var published = !File.Exists(staged) && finalHash == sourceHash;
        if (!published) throw new IOException($"outcome-unknown:{nativeError}:staged={File.Exists(staged)}:final={finalHash}");
        return new Receipt("AXWINMOVE1", request.OperationId, "published", destinationHash, finalHash,
            sourceHash, sourceId, destinationId, flags, nativeError, watch.Elapsed.TotalMilliseconds);
    }

    public static async Task Main()
    {
        while (await Console.In.ReadLineAsync() is { } line)
        {
            try
            {
                var request = JsonSerializer.Deserialize<Request>(line) ?? throw new InvalidDataException("request missing");
                Console.WriteLine(JsonSerializer.Serialize(Publish(request)));
            }
            catch (Exception error)
            {
                Console.WriteLine(JsonSerializer.Serialize(new { Format = "AXWINMOVEERROR1", Status = "declined",
                    Error = error.Message }));
            }
        }
    }
}
