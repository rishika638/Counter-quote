using CounterQuote.Api.Models;

namespace CounterQuote.Api.Services;

public class PricingService
{
    // Configurable prototype fabrication rates (illustrative estimates based on industry benchmarks)
    private static readonly Dictionary<string, decimal> MaterialRates = new(StringComparer.OrdinalIgnoreCase)
    {
        { "Granite", 55.00m },
        { "Quartz", 70.00m },
        { "Marble", 85.00m }
    };

    private static readonly Dictionary<string, decimal> EdgeProfileRates = new(StringComparer.OrdinalIgnoreCase)
    {
        { "Eased", 0.00m },             // Standard included edge
        { "Beveled", 12.00m },          // 1/4" or 1/2" 45° bevel upgrade
        { "Half Bullnose", 15.00m },    // Demi-bullnose rounded top
        { "HalfBullnose", 15.00m },
        { "Full Bullnose", 20.00m },    // Full 180° radius roundover
        { "FullBullnose", 20.00m },
        { "Ogee", 28.00m }              // Classical decorative S-profile
    };

    private static readonly Dictionary<string, decimal> CornerTreatmentRates = new(StringComparer.OrdinalIgnoreCase)
    {
        { "Standard", 0.00m },
        { "Eased", 0.00m },
        { "Radius", 25.00m },
        { "Clipped", 20.00m }
    };

    private static readonly Dictionary<string, decimal> SinkCutoutRates = new(StringComparer.OrdinalIgnoreCase)
    {
        { "None", 0.00m },
        { "Undermount", 225.00m },   // Machine cutout + wet-polished exposed inner rim
        { "DropIn", 120.00m },       // Top-mount unpolished cutout
        { "Drop-In", 120.00m },
        { "Cooktop", 150.00m },      // Precision cooktop opening
        { "Farmhouse", 275.00m }     // Apron-front custom cutout + polished side returns
    };

    private const decimal AdditionalFaucetHoleFee = 15.00m;

    public PricingCatalogDto GetPricingCatalog() => new()
    {
        Materials = new Dictionary<string, decimal>(MaterialRates),
        EdgeProfiles = new Dictionary<string, decimal>(EdgeProfileRates),
        CornerTreatments = new Dictionary<string, decimal>(CornerTreatmentRates),
        SinkCutouts = new Dictionary<string, decimal>(SinkCutoutRates),
        ExtraFaucetHolePrice = AdditionalFaucetHoleFee,
        DefaultWastePercentages = new Dictionary<string, decimal>(StringComparer.OrdinalIgnoreCase)
        {
            { "Rectangle", 10.0m },
            { "LShape", 15.0m },
            { "UShape", 20.0m }
        }
    };

    public QuoteResultDto CalculateQuote(
        CountertopConfiguration config,
        GeometryResult geometry)
    {
        var result = new QuoteResultDto
        {
            Geometry = geometry,
            IsValid = geometry.IsValid,
            ValidationErrors = new List<string>(geometry.ValidationErrors),
            ValidationWarnings = new List<string>(geometry.ValidationWarnings)
        };

        if (config == null)
        {
            result.IsValid = false;
            result.ValidationErrors.Add("Configuration cannot be null.");
            return result;
        }

        // Validate all pricing inputs before calculating any amounts.
        var inputErrors = ValidatePricingConfiguration(config);

        if (inputErrors.Count > 0)
        {
            result.IsValid = false;
            result.ValidationErrors.AddRange(inputErrors);
            return result;
        }

        if (!geometry.IsValid)
            return result;

        // 1. Material & Area calculation

        // 1. Material & Area calculation
        string materialKey = string.IsNullOrWhiteSpace(config.Material)
            ? "Granite"
            : config.Material.Trim();

        decimal materialRate = MaterialRates[materialKey];

        decimal wastePct = config.WastePercentage;
        double netAreaSqFt = geometry.NetAreaSqFt;
        double wasteFactor = 1.0 + ((double)wastePct / 100.0);
        double billableAreaSqFt = Math.Round(netAreaSqFt * wasteFactor, 2);
        decimal materialSubtotal = Math.Round((decimal)billableAreaSqFt * materialRate, 2);

        result.Material = materialKey;
        result.MaterialPricePerSqFt = materialRate;
        result.WastePercentage = wastePct;
        result.NetAreaSqFt = netAreaSqFt;
        result.BillableAreaSqFt = billableAreaSqFt;
        result.MaterialSubtotal = materialSubtotal;

        result.LineItems.Add(new QuoteLineItem
        {
            Category = "Material",
            Description = $"{materialKey} Stone Fabrication (includes cutting, digital templating & eased edge)",
            Quantity = billableAreaSqFt,
            Unit = "sq ft",
            UnitPrice = materialRate,
            Subtotal = materialSubtotal,
            Note = $"Net area: {netAreaSqFt:F2} sq ft + {wastePct:0.#}% slab yield allowance"
        });

        // 2. Edge Profile Upgrade
        string edgeKey = string.IsNullOrWhiteSpace(config.EdgeProfile)
            ? "Eased"
            : config.EdgeProfile.Trim();

        decimal edgeRate = EdgeProfileRates[edgeKey];

        double exposedLinearFt = geometry.ExposedLinearFeet;
        decimal edgeSubtotal = Math.Round((decimal)exposedLinearFt * edgeRate, 2);

        result.EdgeProfile = edgeKey;
        result.EdgePricePerLinearFt = edgeRate;
        result.ExposedLinearFt = exposedLinearFt;
        result.WallLinearFt = geometry.WallLinearFeet;
        result.EdgeSubtotal = edgeSubtotal;

        if (edgeRate > 0)
        {
            result.LineItems.Add(new QuoteLineItem
            {
                Category = "Edge",
                Description = $"{edgeKey} Edge Profile Upgrade",
                Quantity = exposedLinearFt,
                Unit = "lin ft",
                UnitPrice = edgeRate,
                Subtotal = edgeSubtotal,
                Note = $"Finished on {exposedLinearFt:F1} linear feet of exposed countertop perimeter"
            });
        }
        else
        {
            result.LineItems.Add(new QuoteLineItem
            {
                Category = "Edge",
                Description = $"{edgeKey} Edge Profile",
                Quantity = exposedLinearFt,
                Unit = "lin ft",
                UnitPrice = 0.00m,
                Subtotal = 0.00m,
                Note = "Standard eased edge included in base fabrication rate"
            });
        }

        // 3. Corner Treatment
        string cornerKey = string.IsNullOrWhiteSpace(config.CornerTreatment)
            ? "Standard"
            : config.CornerTreatment.Trim();

        decimal cornerRate = CornerTreatmentRates[cornerKey];

        int eligibleCorners = Math.Max(0, geometry.DetectedExposedCorners);

        int requestedCorners = config.CornerCount ?? eligibleCorners;

        // Clamp to the complete valid range, INCLUDING when eligibleCorners is zero.
        int cornerCount = Math.Clamp(
            requestedCorners,
            0,
            eligibleCorners
        );

        decimal cornerSubtotal = Math.Round(cornerCount * cornerRate, 2);

        result.CornerTreatment = cornerKey;
        result.CornerPricePerUnit = cornerRate;
        result.CornerCount = cornerCount;
        result.EligibleCornerCount = eligibleCorners;
        result.CornerSubtotal = cornerSubtotal;

        if (cornerRate > 0 && cornerCount > 0)
        {
            result.LineItems.Add(new QuoteLineItem
            {
                Category = "Corner",
                Description = $"{cornerKey} Corner Treatment",
                Quantity = cornerCount,
                Unit = "corners",
                UnitPrice = cornerRate,
                Subtotal = cornerSubtotal,
                Note = $"Machined & polished radius/chamfer on {cornerCount} eligible exposed corners"
            });
        }

        // 4. Sink Cutout & Faucet Holes
        string sinkKey = string.IsNullOrWhiteSpace(config.Sink?.SinkType)
            ? "None"
            : config.Sink.SinkType.Trim();

        decimal sinkRate = SinkCutoutRates[sinkKey];

        int sinkCount = string.Equals(sinkKey, "None", StringComparison.OrdinalIgnoreCase) ? 0 : 1;
        decimal sinkCutoutFee = sinkRate * sinkCount;

        int faucetHoles = config.Sink?.FaucetHoles ?? 0;

        // Faucet holes are billable only when a sink/cutout exists.
        int billableExtraHoles = sinkCount > 0
            ? Math.Max(0, faucetHoles - 1)
            : 0;

        decimal faucetFee = billableExtraHoles * AdditionalFaucetHoleFee;

        decimal totalSinkSubtotal = sinkCutoutFee + faucetFee;

        result.SinkType = sinkKey;
        result.SinkCutoutPrice = sinkRate;
        result.SinkCount = sinkCount;
        result.FaucetHoleCount = faucetHoles;
        result.FaucetHolePrice = AdditionalFaucetHoleFee;
        result.SinkSubtotal = totalSinkSubtotal;

        if (sinkCount > 0)
        {
            result.LineItems.Add(new QuoteLineItem
            {
                Category = "Cutout",
                Description = $"{sinkKey} Sink Cutout & Preparation",
                Quantity = sinkCount,
                Unit = "unit",
                UnitPrice = sinkRate,
                Subtotal = sinkCutoutFee,
                Note = sinkKey switch
                {
                    "Undermount" => "Includes precision CNC cutout, internal profile grinding, and hand water-polishing",
                    "Farmhouse" => "Includes apron-front clearance routing and polished rim returns",
                    "Cooktop" => "Drop-in cooktop opening with corner stress-relief radius",
                    _ => "Standard top-mount drop-in cutout"
                }
            });

            if (billableExtraHoles > 0)
            {
                result.LineItems.Add(new QuoteLineItem
                {
                    Category = "Cutout",
                    Description = "Additional Faucet / Accessory Core Drill Holes",
                    Quantity = billableExtraHoles,
                    Unit = "holes",
                    UnitPrice = AdditionalFaucetHoleFee,
                    Subtotal = faucetFee,
                    Note = $"{faucetHoles} total holes requested (1st hole included with cutout)"
                });
            }
        }

        // Final total
        result.TotalEstimatedPrice = result.MaterialSubtotal + result.EdgeSubtotal + result.CornerSubtotal + result.SinkSubtotal;

        return result;
    }
    private static List<string> ValidatePricingConfiguration(
    CountertopConfiguration config)
{
    var errors = new List<string>();

    // Material
    if (!string.IsNullOrWhiteSpace(config.Material) &&
        !MaterialRates.ContainsKey(config.Material.Trim()))
    {
        errors.Add(
            $"Unsupported material '{config.Material}'. " +
            $"Supported materials: {string.Join(", ", MaterialRates.Keys)}."
        );
    }

    // Edge profile
    if (!string.IsNullOrWhiteSpace(config.EdgeProfile) &&
        !EdgeProfileRates.ContainsKey(config.EdgeProfile.Trim()))
    {
        errors.Add(
            $"Unsupported edge profile '{config.EdgeProfile}'. " +
            $"Supported profiles: {string.Join(", ", EdgeProfileRates.Keys)}."
        );
    }

    // Corner treatment
    if (!string.IsNullOrWhiteSpace(config.CornerTreatment) &&
        !CornerTreatmentRates.ContainsKey(config.CornerTreatment.Trim()))
    {
        errors.Add(
            $"Unsupported corner treatment '{config.CornerTreatment}'."
        );
    }

    // Waste allowance
    if (config.WastePercentage < 0 || config.WastePercentage > 30)
    {
        errors.Add(
            "Waste percentage must be between 0% and 30%."
        );
    }

    // Corner count
    if (config.CornerCount.HasValue && config.CornerCount.Value < 0)
    {
        errors.Add("Corner count cannot be negative.");
    }

    // Sink type
    string sinkType = string.IsNullOrWhiteSpace(config.Sink?.SinkType)
        ? "None"
        : config.Sink.SinkType.Trim();

    if (!SinkCutoutRates.ContainsKey(sinkType))
    {
        errors.Add(
            $"Unsupported sink type '{sinkType}'. " +
            $"Supported types: {string.Join(", ", SinkCutoutRates.Keys)}."
        );
    }

    // Faucet holes
    if (config.Sink != null && config.Sink.FaucetHoles < 0)
    {
        errors.Add("Faucet hole count cannot be negative.");
    }

    return errors;
}


}
