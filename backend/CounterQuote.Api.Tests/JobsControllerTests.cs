using CounterQuote.Api.Controllers;
using CounterQuote.Api.Data;
using CounterQuote.Api.Models;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;

namespace CounterQuote.Api.Tests;

public class JobsControllerTests : IDisposable
{
    private readonly SqliteConnection _connection = new("Data Source=:memory:");

    public JobsControllerTests()
    {
        _connection.Open();
        using AppDbContext db = CreateDb();
        db.Database.Migrate();
    }

    public void Dispose() => _connection.Dispose();

    private AppDbContext CreateDb() => new(new DbContextOptionsBuilder<AppDbContext>().UseSqlite(_connection).Options);

    [Fact]
    public async Task Created_job_can_be_read_back()
    {
        using (AppDbContext db = CreateDb())
            await new JobsController(db).Create(new Job { CustomerName = "Rivera", Material = "Quartz" });

        using AppDbContext readDb = CreateDb();
        Job job = Assert.Single(await new JobsController(readDb).GetAll());
        Assert.Equal("Rivera", job.CustomerName);
        Assert.Equal("Quartz", job.Material);
    }

    [Fact]
    public async Task Updating_a_job_saves_the_changes_and_keeps_its_created_date()
    {
        using AppDbContext db = CreateDb();
        db.Jobs.Add(new Job { CustomerName = "Rivera", Material = "Quartz", CreatedDate = new DateTime(2026, 1, 2) });
        db.SaveChanges();
        int id = db.Jobs.Single().Id;

        await new JobsController(db).Update(id, new Job { CustomerName = "Rivera", Material = "Marble" });

        using AppDbContext readDb = CreateDb();
        Job job = readDb.Jobs.Single();
        Assert.Equal("Marble", job.Material);
        Assert.Equal(new DateTime(2026, 1, 2), job.CreatedDate);
    }

    private const string Design = "{\"version\":1,\"pieces\":[]}";

    [Fact]
    public async Task Design_and_quote_round_trip()
    {
        using (AppDbContext db = CreateDb())
            await new JobsController(db).Create(new Job { CustomerName = "Rivera", DesignJson = Design, QuoteTotal = 2195.50m, AreaSqFt = 31.61m });

        using AppDbContext readDb = CreateDb();
        Job job = Assert.Single(await new JobsController(readDb).GetAll());
        Assert.Equal(Design, job.DesignJson);
        Assert.Equal(2195.50m, job.QuoteTotal);
        Assert.Equal(31.61m, job.AreaSqFt);
        Assert.Equal(DateTimeKind.Utc, job.UpdatedDate.Kind);
        Assert.Equal(job.CreatedDate, job.UpdatedDate);
    }

    [Fact]
    public async Task Updating_moves_the_updated_date_but_not_the_created_date()
    {
        using AppDbContext db = CreateDb();
        DateTime created = new(2026, 1, 2, 0, 0, 0, DateTimeKind.Utc);
        db.Jobs.Add(new Job { CustomerName = "Rivera", CreatedDate = created, UpdatedDate = created });
        db.SaveChanges();
        int id = db.Jobs.Single().Id;

        await new JobsController(db).Update(id, new Job { CustomerName = "Rivera", DesignJson = Design, QuoteTotal = 100 });

        using AppDbContext readDb = CreateDb();
        Job job = readDb.Jobs.Single();
        Assert.Equal(created, job.CreatedDate);
        Assert.True(job.UpdatedDate > created);
        Assert.Equal(100m, job.QuoteTotal);
    }

    [Theory]
    [InlineData("{not json")]
    [InlineData("[1, 2]")]
    public async Task Invalid_design_is_rejected(string designJson)
    {
        using AppDbContext db = CreateDb();
        ActionResult<Job> result = await new JobsController(db).Create(new Job { CustomerName = "Rivera", DesignJson = designJson });

        Assert.Null(result.Value);
        Assert.Empty(db.Jobs);
    }

    [Fact]
    public async Task Negative_totals_are_rejected()
    {
        using AppDbContext db = CreateDb();
        ActionResult<Job> result = await new JobsController(db).Create(new Job { CustomerName = "Rivera", QuoteTotal = -1 });
        Assert.Null(result.Value);
    }

    [Fact]
    public void Sample_jobs_have_valid_designs()
    {
        foreach (Job job in SampleJobs.Create())
        {
            using var doc = System.Text.Json.JsonDocument.Parse(job.DesignJson);
            Assert.Equal(1, doc.RootElement.GetProperty("version").GetInt32());
            Assert.True(job.QuoteTotal > 0);
        }
    }
}
