namespace CounterQuote.Api.Models;

public class QuoteLineItem
{
    public string Id { get; set; } = Guid.NewGuid().ToString("N")[..8];
    public string Category { get; set; } = ""; // Material, Edge, Corner, Cutout, Other
    public string Description { get; set; } = "";
    public double Quantity { get; set; }
    public string Unit { get; set; } = ""; // sq ft, lin ft, each
    public decimal UnitPrice { get; set; }
    public decimal Subtotal { get; set; }
    public string? Note { get; set; }
}

public class CountertopConfiguration
{
    public string ShapeType { get; set; } = "Rectangle"; // Rectangle, LShape, UShape

    // Rectangle dimensions
    public double Length { get; set; } = 96.0;
    public double Depth { get; set; } = 25.5;

    // L-Shape dimensions
    public double LengthA { get; set; } = 108.0; // Main run length
    public double DepthA { get; set; } = 25.5;  // Main run depth
    public double LengthB { get; set; } = 72.0;  // Return run length
    public double DepthB { get; set; } = 25.5;  // Return run depth
    public string ReturnSide { get; set; } = "Right"; // Right or Left

    // U-Shape dimensions
    public double BackWidth { get; set; } = 120.0; // Back main run width
    public double BackDepth { get; set; } = 25.5;
    public double LeftLength { get; set; } = 84.0; // Left wing length
    public double LeftDepth { get; set; } = 25.5;
    public double RightLength { get; set; } = 84.0; // Right wing length
    public double RightDepth { get; set; } = 25.5;

    // Exposed edges list: indicates which edge indexes are exposed (true) or wall (false)
    public List<bool>? ExposedEdges { get; set; }

    // Specifications
    public string Material { get; set; } = "Granite"; // Granite, Quartz, Marble
    public string EdgeProfile { get; set; } = "Eased"; // Eased, Beveled, HalfBullnose, FullBullnose, Ogee
    public string CornerTreatment { get; set; } = "Standard"; // Standard, Radius, Clipped
    public int? CornerCount { get; set; } // If null, auto-calculated from detected exposed corners

    public SinkSpecification Sink { get; set; } = new();

    public decimal WastePercentage { get; set; } = 10.0m; // Default waste allowance %
}

public class QuoteResultDto
{
    public bool IsValid { get; set; } = true;
    public List<string> ValidationErrors { get; set; } = new();
    public List<string> ValidationWarnings { get; set; } = new();
    public GeometryResult Geometry { get; set; } = new();

    public string Material { get; set; } = "";
    public decimal MaterialPricePerSqFt { get; set; }

    public string EdgeProfile { get; set; } = "";
    public decimal EdgePricePerLinearFt { get; set; }

    public string CornerTreatment { get; set; } = "";
    public decimal CornerPricePerUnit { get; set; }
    public int CornerCount { get; set; }
    public int EligibleCornerCount { get; set; }

    public string SinkType { get; set; } = "";
    public decimal SinkCutoutPrice { get; set; }
    public int SinkCount { get; set; }
    public int FaucetHoleCount { get; set; }
    public decimal FaucetHolePrice { get; set; }

    public decimal WastePercentage { get; set; }
    public double NetAreaSqFt { get; set; }
    public double BillableAreaSqFt { get; set; }
    public double ExposedLinearFt { get; set; }
    public double WallLinearFt { get; set; }

    public decimal MaterialSubtotal { get; set; }
    public decimal EdgeSubtotal { get; set; }
    public decimal CornerSubtotal { get; set; }
    public decimal SinkSubtotal { get; set; }
    public decimal TotalEstimatedPrice { get; set; }

    public List<QuoteLineItem> LineItems { get; set; } = new();
}

public class PricingCatalogDto
{
    public Dictionary<string, decimal> Materials { get; set; } = new();
    public Dictionary<string, decimal> EdgeProfiles { get; set; } = new();
    public Dictionary<string, decimal> CornerTreatments { get; set; } = new();
    public Dictionary<string, decimal> SinkCutouts { get; set; } = new();
    public decimal ExtraFaucetHolePrice { get; set; } = 15.0m;
    public Dictionary<string, decimal> DefaultWastePercentages { get; set; } = new();
}
