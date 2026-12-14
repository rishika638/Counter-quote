using System.Text.Json;
using CounterQuote.Api.Data;
using CounterQuote.Api.Models;
using CounterQuote.Api.Services;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace CounterQuote.Api.Controllers;

[ApiController]
[Route("api/jobs")]
public class JobsController(AppDbContext db, GeometryService geometryService, PricingService pricingService) : ControllerBase
{
    private static readonly JsonSerializerOptions JsonOpts = new() { PropertyNamingPolicy = JsonNamingPolicy.CamelCase };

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
        job.Id = 0;
        job.CreatedDate = DateTime.UtcNow;
        job.UpdatedDate = DateTime.UtcNow;

        EnrichJobCalculations(job);

        db.Jobs.Add(job);
        await db.SaveChangesAsync();
        return CreatedAtAction(nameof(Get), new { id = job.Id }, job);
    }

    [HttpPut("{id:int}")]
    public async Task<ActionResult<Job>> Update(int id, Job changes)
    {
        Job? job = await db.Jobs.FindAsync(id);
        if (job is null)
            return NotFound();

        changes.Id = id;
        changes.CreatedDate = job.CreatedDate;
        changes.UpdatedDate = DateTime.UtcNow;

        EnrichJobCalculations(changes);

        db.Entry(job).CurrentValues.SetValues(changes);
        await db.SaveChangesAsync();
        return job;
    }

    [HttpDelete("{id:int}")]
    public async Task<IActionResult> Delete(int id)
    {
        Job? job = await db.Jobs.FindAsync(id);
        if (job is null)
            return NotFound();

        db.Jobs.Remove(job);
        await db.SaveChangesAsync();
        return NoContent();
    }

    private void EnrichJobCalculations(Job job)
    {
        CountertopConfiguration? config = null;

        if (!string.IsNullOrWhiteSpace(job.ConfigurationJson))
        {
            try
            {
                config = JsonSerializer.Deserialize<CountertopConfiguration>(job.ConfigurationJson, JsonOpts);
            }
            catch
            {
                // Fall back to creating a default configuration from the job's fields
            }
        }

        if (config == null)
        {
            config = new CountertopConfiguration
            {
                ShapeType = string.IsNullOrWhiteSpace(job.ShapeType) ? "Rectangle" : job.ShapeType,
                Material = string.IsNullOrWhiteSpace(job.Material) ? "Granite" : job.Material,
                EdgeProfile = string.IsNullOrWhiteSpace(job.EdgeProfile) ? "Eased" : job.EdgeProfile,
                CornerTreatment = string.IsNullOrWhiteSpace(job.CornerTreatment) ? "Standard" : job.CornerTreatment,
                CornerCount = job.CornerCount,
                Sink = new SinkSpecification { SinkType = string.IsNullOrWhiteSpace(job.SinkType) ? "None" : job.SinkType, FaucetHoles = job.FaucetHoleCount },
                WastePercentage = job.WastePercentage > 0 ? job.WastePercentage : 10.0m
            };
            job.ConfigurationJson = JsonSerializer.Serialize(config, JsonOpts);
        }

        // Authoritatively run geometry & pricing
        var geometry = geometryService.CalculateGeometry(config);
        var quote = pricingService.CalculateQuote(config, geometry);

        job.ShapeType = config.ShapeType;
        job.Material = quote.Material;
        job.EdgeProfile = quote.EdgeProfile;
        job.CornerTreatment = quote.CornerTreatment;
        job.CornerCount = quote.CornerCount;
        job.SinkType = quote.SinkType;
        job.SinkCount = quote.SinkCount;
        job.FaucetHoleCount = quote.FaucetHoleCount;
        job.WastePercentage = quote.WastePercentage;

        job.NetAreaSqFt = quote.NetAreaSqFt;
        job.BillableAreaSqFt = quote.BillableAreaSqFt;
        job.ExposedLinearFt = quote.ExposedLinearFt;
        job.EstimatedTotal = quote.IsValid
            ? quote.TotalEstimatedPrice
            : 0m;
        job.QuoteBreakdownJson = JsonSerializer.Serialize(quote.LineItems, JsonOpts);

        // Invalid configurations must never retain a billable or approved status.
        if (!quote.IsValid)
        {
            job.Status = "Draft";
        }

        // Formulate readable dimension summary
        job.DimensionsSummary = config.ShapeType.ToLowerInvariant() switch
        {
            "rectangle" => $"{config.Length}\" × {config.Depth}\"",
            "lshape" or "l-shape" => $"{config.LengthA}\" × {config.DepthA}\" + {config.LengthB}\" × {config.DepthB}\"",
            "ushape" or "u-shape" => $"{config.BackWidth}\" × {config.BackDepth}\" with {config.LeftLength}\" & {config.RightLength}\" wings",
            _ => $"{quote.NetAreaSqFt:F1} sq ft"
        };
    }
}
