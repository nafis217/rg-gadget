using System.Text.Json;
using RgGadget.Application.Interfaces;
using RgGadget.Domain.Entities;
using RgGadget.Infrastructure.Persistence;

namespace RgGadget.Infrastructure.Services;

public class AuditService : IAuditService
{
    private readonly RgGadgetDbContext _db;

    public AuditService(RgGadgetDbContext db) => _db = db;

    public async Task LogAsync(
        Guid? actorUserId,
        string? actorEmail,
        string action,
        string entityType,
        string entityId,
        object? before = null,
        object? after = null,
        string? ipAddress = null,
        CancellationToken ct = default)
    {
        _db.AuditLogs.Add(new AuditLog
        {
            ActorUserId = actorUserId,
            ActorEmail = actorEmail,
            Action = action,
            EntityType = entityType,
            EntityId = entityId,
            BeforeJson = before == null ? null : JsonSerializer.Serialize(before),
            AfterJson = after == null ? null : JsonSerializer.Serialize(after),
            IpAddress = ipAddress
        });
        await _db.SaveChangesAsync(ct);
    }
}

public class LocalFileStorageService : IFileStorageService
{
    private static readonly HashSet<string> AllowedExtensions = [".jpg", ".jpeg", ".png", ".webp", ".gif", ".pdf"];
    private readonly string _basePath;

    public LocalFileStorageService(string? basePath = null)
    {
        _basePath = basePath ?? Path.Combine(Directory.GetCurrentDirectory(), "storage");
        Directory.CreateDirectory(_basePath);
    }

    public async Task<string> UploadAsync(Stream content, string fileName, string contentType, CancellationToken ct = default)
    {
        // Only allow raster images / PDF: an attacker-chosen extension like .html or .svg
        // would otherwise be served back from /uploads as active content (stored XSS).
        var safeExt = Path.GetExtension(fileName).ToLowerInvariant();
        if (!AllowedExtensions.Contains(safeExt))
            throw new InvalidOperationException($"File type '{safeExt}' is not allowed.");
        var storedName = $"{Guid.NewGuid():N}{safeExt}";
        var fullPath = Path.Combine(_basePath, storedName);
        await using var fs = File.Create(fullPath);
        await content.CopyToAsync(fs, ct);
        return $"/uploads/{storedName}";
    }

    public Stream? OpenRead(string fileUrl)
    {
        // GetFileName strips any directory components, so "../" cannot escape the storage folder.
        var fullPath = Path.Combine(_basePath, Path.GetFileName(fileUrl));
        return File.Exists(fullPath) ? File.OpenRead(fullPath) : null;
    }

    public Task DeleteAsync(string fileUrl, CancellationToken ct = default)
    {
        var fileName = Path.GetFileName(fileUrl);
        var fullPath = Path.Combine(_basePath, fileName);
        if (File.Exists(fullPath)) File.Delete(fullPath);
        return Task.CompletedTask;
    }
}

