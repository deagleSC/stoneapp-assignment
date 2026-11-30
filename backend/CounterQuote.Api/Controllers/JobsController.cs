using System.Text.Json;
using CounterQuote.Api.Data;
using CounterQuote.Api.Models;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace CounterQuote.Api.Controllers;

[ApiController]
[Route("api/jobs")]
public class JobsController(AppDbContext db) : ControllerBase
{
    [HttpGet]
    public async Task<List<Job>> GetAll() => await db.Jobs.AsNoTracking().OrderByDescending(j => j.Id).ToListAsync();

    [HttpGet("{id:int}")]
    public async Task<ActionResult<Job>> Get(int id)
    {
        Job? job = await db.Jobs.FindAsync(id);
        return job is null ? NotFound() : job;
    }

    [HttpPost]
    public async Task<ActionResult<Job>> Create(Job job)
    {
        if (Validate(job) is { } problem)
            return problem;

        job.Id = 0;
        job.CreatedDate = job.UpdatedDate = DateTime.UtcNow;
        db.Jobs.Add(job);
        await db.SaveChangesAsync();
        return CreatedAtAction(nameof(Get), new { id = job.Id }, job);
    }

    [HttpPut("{id:int}")]
    public async Task<ActionResult<Job>> Update(int id, Job changes)
    {
        if (Validate(changes) is { } problem)
            return problem;

        Job? job = await db.Jobs.FindAsync(id);
        if (job is null)
            return NotFound();

        changes.Id = id;
        changes.CreatedDate = job.CreatedDate;
        changes.UpdatedDate = DateTime.UtcNow;
        db.Entry(job).CurrentValues.SetValues(changes);
        await db.SaveChangesAsync();
        return job;
    }

    /// <summary>The design must be a JSON object (or empty), and totals can't be negative.</summary>
    private ActionResult? Validate(Job job)
    {
        if (!string.IsNullOrEmpty(job.DesignJson))
        {
            try
            {
                using JsonDocument doc = JsonDocument.Parse(job.DesignJson);
                if (doc.RootElement.ValueKind != JsonValueKind.Object)
                    ModelState.AddModelError(nameof(Job.DesignJson), "The design must be a JSON object.");
            }
            catch (JsonException)
            {
                ModelState.AddModelError(nameof(Job.DesignJson), "The design is not valid JSON.");
            }
        }
        if (job.QuoteTotal < 0)
            ModelState.AddModelError(nameof(Job.QuoteTotal), "The quote total can't be negative.");
        if (job.AreaSqFt < 0)
            ModelState.AddModelError(nameof(Job.AreaSqFt), "The area can't be negative.");

        return ModelState.IsValid ? null : ValidationProblem(ModelState);
    }
}
