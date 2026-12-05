using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using RgGadget.Application.Interfaces;

namespace RgGadget.Api.Controllers;

[ApiController]
[Route("api/v1/uploads")]
[EnableRateLimiting("sensitive")]
public class UploadsController : ControllerBase
{
    private const long MaxBytes = 5 * 1024 * 1024;
    private readonly IFileStorageService _storage;

    public UploadsController(IFileStorageService storage) => _storage = storage;

    /// <summary>
    /// Uploads a bank-transfer receipt before checkout. Only JPEG/PNG/WebP/PDF up to 5 MB, verified by
    /// file signature (not just the extension). Files are never served publicly: only order staff can view them.
    /// </summary>
    [HttpPost("bank-proof")]
    [RequestSizeLimit(MaxBytes + 64 * 1024)]
    public async Task<IActionResult> UploadBankProof(IFormFile? file, CancellationToken ct)
    {
        if (file == null || file.Length == 0) return BadRequest(new { message = "Choose a receipt image to upload." });
        if (file.Length > MaxBytes) return BadRequest(new { message = "Receipts must be 5 MB or smaller." });

        var header = new byte[12];
        await using (var peek = file.OpenReadStream())
        {
            var read = await peek.ReadAtLeastAsync(header, header.Length, throwOnEndOfStream: false, ct);
            if (read < 4) return BadRequest(new { message = "That file is not a supported receipt." });
        }
        var ext = DetectExtension(header);
        if (ext == null) return BadRequest(new { message = "Upload a JPEG, PNG, WebP or PDF receipt." });

        await using var stream = file.OpenReadStream();
        var url = await _storage.UploadAsync(stream, $"receipt{ext}", file.ContentType, ct);
        return Ok(new { url });
    }

    private static string? DetectExtension(ReadOnlySpan<byte> h)
    {
        if (h[0] == 0xFF && h[1] == 0xD8 && h[2] == 0xFF) return ".jpg";
        if (h[0] == 0x89 && h[1] == 0x50 && h[2] == 0x4E && h[3] == 0x47) return ".png";
        if (h[0] == 0x25 && h[1] == 0x50 && h[2] == 0x44 && h[3] == 0x46) return ".pdf";
        if (h.Length >= 12 && h[0] == 0x52 && h[1] == 0x49 && h[2] == 0x46 && h[3] == 0x46
            && h[8] == 0x57 && h[9] == 0x45 && h[10] == 0x42 && h[11] == 0x50) return ".webp";
        return null;
    }
}
