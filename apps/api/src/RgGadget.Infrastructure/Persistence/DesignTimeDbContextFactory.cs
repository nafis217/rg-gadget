using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Design;

namespace RgGadget.Infrastructure.Persistence;

/// <summary>
/// Used only by `dotnet ef` to create migrations against SQL Server (the app itself may run on
/// the in-memory provider in Development). No database connection is opened when adding migrations.
/// </summary>
public class DesignTimeDbContextFactory : IDesignTimeDbContextFactory<RgGadgetDbContext>
{
    public RgGadgetDbContext CreateDbContext(string[] args)
    {
        var conn = Environment.GetEnvironmentVariable("ConnectionStrings__DefaultConnection")
            ?? "Server=localhost,1433;Database=RgGadgetDb;User Id=sa;Password=design-time;TrustServerCertificate=True";
        var options = new DbContextOptionsBuilder<RgGadgetDbContext>().UseSqlServer(conn).Options;
        return new RgGadgetDbContext(options);
    }
}
