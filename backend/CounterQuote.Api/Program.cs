using System.Text.Json;
using CounterQuote.Api.Data;
using CounterQuote.Api.Models;
using CounterQuote.Api.Services;
using Microsoft.EntityFrameworkCore;

var builder = WebApplication.CreateBuilder(args);

string dataFolder = Path.GetFullPath(builder.Configuration["DataFolder"] ?? "data", builder.Environment.ContentRootPath);
Directory.CreateDirectory(dataFolder);
builder.Services.AddDbContext<AppDbContext>(options =>
    options.UseSqlite($"Data Source={Path.Combine(dataFolder, "app.db")}"));

builder.Services.AddSingleton<GeometryService>();
builder.Services.AddSingleton<PricingService>();

builder.Services.AddControllers();
builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen();

var app = builder.Build();

using (var scope = app.Services.CreateScope())
{
    var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
    var geom = scope.ServiceProvider.GetRequiredService<GeometryService>();
    var pricing = scope.ServiceProvider.GetRequiredService<PricingService>();
    var jsonOpts = new JsonSerializerOptions { PropertyNamingPolicy = JsonNamingPolicy.CamelCase };

    db.Database.Migrate();

    if (!db.Jobs.Any())
    {
        // Sample 1: Kitchen Island / Counter (Rectangle with undermount sink)
        var kitchenConfig = new CountertopConfiguration
        {
            ShapeType = "Rectangle",
            Length = 96.0,
            Depth = 25.5,
            Material = "Granite",
            EdgeProfile = "Beveled",
            CornerTreatment = "Radius",
            CornerCount = 2,
            Sink = new SinkSpecification { SinkType = "Undermount", WidthInches = 30, DepthInches = 18, FaucetHoles = 1 },
            WastePercentage = 10.0m
        };
        var kitchenGeom = geom.CalculateGeometry(kitchenConfig);
        var kitchenQuote = pricing.CalculateQuote(kitchenConfig, kitchenGeom);

        // Sample 2: Master Bath L-Shape Vanity
        var bathConfig = new CountertopConfiguration
        {
            ShapeType = "LShape",
            LengthA = 108.0,
            DepthA = 24.0,
            LengthB = 72.0,
            DepthB = 24.0,
            ReturnSide = "Right",
            Material = "Quartz",
            EdgeProfile = "Eased",
            CornerTreatment = "Standard",
            CornerCount = 3,
            Sink = new SinkSpecification { SinkType = "Undermount", WidthInches = 21, DepthInches = 15, FaucetHoles = 3 },
            WastePercentage = 15.0m
        };
        var bathGeom = geom.CalculateGeometry(bathConfig);
        var bathQuote = pricing.CalculateQuote(bathConfig, bathGeom);

        db.Jobs.AddRange(
            new Job
            {
                CustomerName = "Sample: Kitchen",
                CustomerEmail = "sarah.kitchen@example.com",
                CustomerPhone = "(555) 234-5678",
                ProjectAddress = "742 Evergreen Terrace, Springfield",
                Notes = "Client wants Santa Cecilia or Steel Grey Granite with eased/beveled edge.",
                Material = "Granite",
                ShapeType = "Rectangle",
                DimensionsSummary = "96\" × 25.5\"",
                ConfigurationJson = JsonSerializer.Serialize(kitchenConfig, jsonOpts),
                EdgeProfile = kitchenQuote.EdgeProfile,
                CornerTreatment = kitchenQuote.CornerTreatment,
                CornerCount = kitchenQuote.CornerCount,
                SinkType = kitchenQuote.SinkType,
                SinkCount = kitchenQuote.SinkCount,
                FaucetHoleCount = kitchenQuote.FaucetHoleCount,
                WastePercentage = kitchenQuote.WastePercentage,
                NetAreaSqFt = kitchenQuote.NetAreaSqFt,
                BillableAreaSqFt = kitchenQuote.BillableAreaSqFt,
                ExposedLinearFt = kitchenQuote.ExposedLinearFt,
                EstimatedTotal = kitchenQuote.TotalEstimatedPrice,
                QuoteBreakdownJson = JsonSerializer.Serialize(kitchenQuote.LineItems, jsonOpts),
                Status = "Quoted",
                CreatedDate = DateTime.UtcNow,
                UpdatedDate = DateTime.UtcNow
            },
            new Job
            {
                CustomerName = "Sample: Bathroom",
                CustomerEmail = "mark.bathroom@example.com",
                CustomerPhone = "(555) 876-5432",
                ProjectAddress = "100 Elm Street, Suite 4B",
                Notes = "Calacatta Quartz L-Shape master vanity with single undermount prep and 3-hole widespread faucet.",
                Material = "Quartz",
                ShapeType = "LShape",
                DimensionsSummary = "108\" × 24\" + 72\" × 24\"",
                ConfigurationJson = JsonSerializer.Serialize(bathConfig, jsonOpts),
                EdgeProfile = bathQuote.EdgeProfile,
                CornerTreatment = bathQuote.CornerTreatment,
                CornerCount = bathQuote.CornerCount,
                SinkType = bathQuote.SinkType,
                SinkCount = bathQuote.SinkCount,
                FaucetHoleCount = bathQuote.FaucetHoleCount,
                WastePercentage = bathQuote.WastePercentage,
                NetAreaSqFt = bathQuote.NetAreaSqFt,
                BillableAreaSqFt = bathQuote.BillableAreaSqFt,
                ExposedLinearFt = bathQuote.ExposedLinearFt,
                EstimatedTotal = bathQuote.TotalEstimatedPrice,
                QuoteBreakdownJson = JsonSerializer.Serialize(bathQuote.LineItems, jsonOpts),
                Status = "Quoted",
                CreatedDate = DateTime.UtcNow,
                UpdatedDate = DateTime.UtcNow
            });
        db.SaveChanges();
    }
}

app.UseSwagger();
app.UseSwaggerUI();
app.MapControllers();
app.Run();
