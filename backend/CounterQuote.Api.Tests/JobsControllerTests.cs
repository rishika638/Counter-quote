using System.Text.Json;
using CounterQuote.Api.Controllers;
using CounterQuote.Api.Data;
using CounterQuote.Api.Models;
using CounterQuote.Api.Services;
using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;
using Xunit;

namespace CounterQuote.Api.Tests;

public class CountertopDomainAndApiTests : IDisposable
{
    private readonly SqliteConnection _connection = new("Data Source=:memory:");
    private readonly GeometryService _geometryService = new();
    private readonly PricingService _pricingService = new();
    private readonly JsonSerializerOptions _jsonOpts = new() { PropertyNamingPolicy = JsonNamingPolicy.CamelCase };

    public CountertopDomainAndApiTests()
    {
        _connection.Open();
        using AppDbContext db = CreateDb();
        db.Database.Migrate();
    }

    public void Dispose() => _connection.Dispose();

    private AppDbContext CreateDb() => new(new DbContextOptionsBuilder<AppDbContext>().UseSqlite(_connection).Options);

    private JobsController CreateController(AppDbContext db) => new(db, _geometryService, _pricingService);

    // ==========================================
    // 1. RECTANGLE GEOMETRY TESTS
    // ==========================================
    [Fact]
    public void Rectangle_Geometry_Calculates_Correct_Area_And_Perimeter()
    {
        var config = new CountertopConfiguration
        {
            ShapeType = "Rectangle",
            Length = 96.0,
            Depth = 25.5
        };

        var result = _geometryService.CalculateGeometry(config);

        Assert.True(result.IsValid);
        Assert.Empty(result.ValidationErrors);
        Assert.Equal(4, result.Vertices.Count);
        Assert.Equal(4, result.Edges.Count);

        // Net area: 96 * 25.5 = 2448 sq in = 17.0 sq ft
        Assert.Equal(2448.0, result.NetAreaSqInches);
        Assert.Equal(17.0, result.NetAreaSqFt);

        // Default exposed edges for rectangle: 3 exposed (Right 25.5 + Front 96 + Left 25.5 = 147"), 1 wall (Back 96")
        Assert.Equal(147.0, result.ExposedPerimeterInches);
        Assert.Equal(12.25, result.ExposedLinearFeet);
        Assert.Equal(8.0, result.WallLinearFeet);
        Assert.Equal(2, result.DetectedExposedCorners);
    }

    [Fact]
    public void Rectangle_Allows_Custom_Exposed_Edges()
    {
        var config = new CountertopConfiguration
        {
            ShapeType = "Rectangle",
            Length = 60.0,
            Depth = 36.0, // Kitchen island exposed on all 4 sides!
            ExposedEdges = new List<bool> { true, true, true, true }
        };

        var result = _geometryService.CalculateGeometry(config);

        Assert.True(result.IsValid);
        Assert.All(result.Edges, edge => Assert.True(edge.IsExposed));
        Assert.Equal(192.0, result.ExposedPerimeterInches); // 60 + 36 + 60 + 36 = 192" = 16.0 lin ft
        Assert.Equal(16.0, result.ExposedLinearFeet);
        Assert.Equal(0.0, result.WallLinearFeet);
        Assert.Equal(4, result.DetectedExposedCorners);
    }

    [Fact]
    public void Rectangle_Rejects_Invalid_Dimensions()
    {
        var config = new CountertopConfiguration
        {
            ShapeType = "Rectangle",
            Length = 8.0, // Less than minimum 12"
            Depth = 25.5
        };

        var result = _geometryService.CalculateGeometry(config);

        Assert.False(result.IsValid);
        Assert.Contains(result.ValidationErrors, e => e.Contains("Length must be at least 12"));
    }

    // ==========================================
    // 2. L-SHAPED GEOMETRY TESTS
    // ==========================================
    [Fact]
    public void LShape_Right_Return_Calculates_Accurate_Vertices_And_Area()
    {
        var config = new CountertopConfiguration
        {
            ShapeType = "LShape",
            LengthA = 108.0,
            DepthA = 24.0,
            LengthB = 72.0,
            DepthB = 24.0,
            ReturnSide = "Right"
        };

        var result = _geometryService.CalculateGeometry(config);

        Assert.True(result.IsValid);
        Assert.Equal(6, result.Vertices.Count);
        Assert.Equal(6, result.Edges.Count);

        // Area: Main run without corner = (108 - 24) * 24 = 84 * 24 = 2016 sq in
        // Return run full = 72 * 24 = 1728 sq in
        // Total = 2016 + 1728 = 3744 sq in = 26.0 sq ft
        Assert.Equal(3744.0, result.NetAreaSqInches);
        Assert.Equal(26.0, result.NetAreaSqFt);

        // Default exposed: edges 2, 3, 4, 5. Wall: edges 0, 1.
        // Wall perimeter: 108 + 72 = 180" = 15.0 lin ft
        Assert.Equal(15.0, result.WallLinearFeet);
        Assert.Equal(3, result.DetectedExposedCorners);
    }

    [Fact]
    public void LShape_Left_Return_Calculates_Correctly()
    {
        var config = new CountertopConfiguration
        {
            ShapeType = "LShape",
            LengthA = 96.0,
            DepthA = 25.0,
            LengthB = 60.0,
            DepthB = 25.0,
            ReturnSide = "Left"
        };

        var result = _geometryService.CalculateGeometry(config);

        Assert.True(result.IsValid);
        Assert.Equal(6, result.Vertices.Count);
        // Area: (96 - 25) * 25 + 60 * 25 = 71 * 25 + 1500 = 1775 + 1500 = 3275 sq in = 22.74 sq ft
        Assert.Equal(3275.0, result.NetAreaSqInches);
        Assert.Equal(22.74, result.NetAreaSqFt);
    }

    [Fact]
    public void LShape_Rejects_Impossible_Return_Depth()
    {
        var config = new CountertopConfiguration
        {
            ShapeType = "LShape",
            LengthA = 30.0,
            DepthB = 30.0 // Return depth equals or exceeds main length
        };

        var result = _geometryService.CalculateGeometry(config);
        Assert.False(result.IsValid);
    }

    public static IEnumerable<object[]> NonFiniteValues()
    {
        yield return new object[] { double.NaN };
        yield return new object[] { double.PositiveInfinity };
        yield return new object[] { double.NegativeInfinity };
    }

    [Theory]
    [MemberData(nameof(NonFiniteValues))]
    public void LShape_Rejects_NonFinite_LengthA_And_Stops_Polygon_Construction(double badValue)
    {
        var config = new CountertopConfiguration
        {
            ShapeType = "LShape",
            LengthA = badValue,
            DepthA = 25.5,
            LengthB = 72.0,
            DepthB = 25.5
        };

        var result = _geometryService.CalculateGeometry(config);
        var quote = _pricingService.CalculateQuote(config, result);

        Assert.False(result.IsValid);
        Assert.Contains(result.ValidationErrors, e => e.Contains("Length A") && e.Contains("finite"));
        Assert.Empty(result.Vertices);
        Assert.Empty(result.Edges);
        Assert.False(quote.IsValid);
        Assert.Equal(0m, quote.TotalEstimatedPrice);
    }

    [Theory]
    [MemberData(nameof(NonFiniteValues))]
    public void LShape_Rejects_NonFinite_DepthA_And_Stops_Polygon_Construction(double badValue)
    {
        var config = new CountertopConfiguration
        {
            ShapeType = "LShape",
            LengthA = 108.0,
            DepthA = badValue,
            LengthB = 72.0,
            DepthB = 25.5
        };

        var result = _geometryService.CalculateGeometry(config);
        var quote = _pricingService.CalculateQuote(config, result);

        Assert.False(result.IsValid);
        Assert.Contains(result.ValidationErrors, e => e.Contains("Depth A") && e.Contains("finite"));
        Assert.Empty(result.Vertices);
        Assert.Empty(result.Edges);
        Assert.False(quote.IsValid);
        Assert.Equal(0m, quote.TotalEstimatedPrice);
    }

    [Theory]
    [MemberData(nameof(NonFiniteValues))]
    public void LShape_Rejects_NonFinite_LengthB_And_Stops_Polygon_Construction(double badValue)
    {
        var config = new CountertopConfiguration
        {
            ShapeType = "LShape",
            LengthA = 108.0,
            DepthA = 25.5,
            LengthB = badValue,
            DepthB = 25.5
        };

        var result = _geometryService.CalculateGeometry(config);
        var quote = _pricingService.CalculateQuote(config, result);

        Assert.False(result.IsValid);
        Assert.Contains(result.ValidationErrors, e => e.Contains("Length B") && e.Contains("finite"));
        Assert.Empty(result.Vertices);
        Assert.Empty(result.Edges);
        Assert.False(quote.IsValid);
        Assert.Equal(0m, quote.TotalEstimatedPrice);
    }

    [Theory]
    [MemberData(nameof(NonFiniteValues))]
    public void LShape_Rejects_NonFinite_DepthB_And_Stops_Polygon_Construction(double badValue)
    {
        var config = new CountertopConfiguration
        {
            ShapeType = "LShape",
            LengthA = 108.0,
            DepthA = 25.5,
            LengthB = 72.0,
            DepthB = badValue
        };

        var result = _geometryService.CalculateGeometry(config);
        var quote = _pricingService.CalculateQuote(config, result);

        Assert.False(result.IsValid);
        Assert.Contains(result.ValidationErrors, e => e.Contains("Depth B") && e.Contains("finite"));
        Assert.Empty(result.Vertices);
        Assert.Empty(result.Edges);
        Assert.False(quote.IsValid);
        Assert.Equal(0m, quote.TotalEstimatedPrice);
    }

    // ==========================================
    // 3. U-SHAPED GEOMETRY TESTS
    // ==========================================
    [Fact]
    public void UShape_Calculates_Accurate_8_Vertex_Polygon_And_Area()
    {
        var config = new CountertopConfiguration
        {
            ShapeType = "UShape",
            BackWidth = 120.0,
            BackDepth = 24.0,
            LeftLength = 84.0,
            LeftDepth = 24.0,
            RightLength = 84.0,
            RightDepth = 24.0
        };

        var result = _geometryService.CalculateGeometry(config);

        Assert.True(result.IsValid);
        Assert.Equal(8, result.Vertices.Count);
        Assert.Equal(8, result.Edges.Count);

        // Center section: (120 - 24 - 24) * 24 = 72 * 24 = 1728 sq in
        // Left wing: 84 * 24 = 2016 sq in
        // Right wing: 84 * 24 = 2016 sq in
        // Total = 1728 + 2016 + 2016 = 5760 sq in = 40.0 sq ft
        Assert.Equal(5760.0, result.NetAreaSqInches);
        Assert.Equal(40.0, result.NetAreaSqFt);
        Assert.Equal(4, result.DetectedExposedCorners);
    }

    [Fact]
    public void UShape_Rejects_Insufficient_Opening()
    {
        var config = new CountertopConfiguration
        {
            ShapeType = "UShape",
            BackWidth = 48.0,
            LeftDepth = 24.0,
            RightDepth = 24.0 // No inner kitchen opening left (48 - 24 - 24 = 0)
        };

        var result = _geometryService.CalculateGeometry(config);
        Assert.False(result.IsValid);
        Assert.Contains(result.ValidationErrors, e => e.Contains("opening"));
    }

    [Theory]
    [MemberData(nameof(NonFiniteValues))]
    public void UShape_Rejects_NonFinite_BackWidth_And_Stops_Polygon_Construction(double badValue)
    {
        var config = new CountertopConfiguration
        {
            ShapeType = "UShape",
            BackWidth = badValue,
            BackDepth = 25.5,
            LeftLength = 84.0,
            LeftDepth = 25.5,
            RightLength = 84.0,
            RightDepth = 25.5
        };

        var result = _geometryService.CalculateGeometry(config);
        var quote = _pricingService.CalculateQuote(config, result);

        Assert.False(result.IsValid);
        Assert.Contains(result.ValidationErrors, e => e.Contains("Back width") && e.Contains("finite"));
        Assert.Empty(result.Vertices);
        Assert.Empty(result.Edges);
        Assert.False(quote.IsValid);
        Assert.Equal(0m, quote.TotalEstimatedPrice);
    }

    [Theory]
    [MemberData(nameof(NonFiniteValues))]
    public void UShape_Rejects_NonFinite_BackDepth_And_Stops_Polygon_Construction(double badValue)
    {
        var config = new CountertopConfiguration
        {
            ShapeType = "UShape",
            BackWidth = 120.0,
            BackDepth = badValue,
            LeftLength = 84.0,
            LeftDepth = 25.5,
            RightLength = 84.0,
            RightDepth = 25.5
        };

        var result = _geometryService.CalculateGeometry(config);
        var quote = _pricingService.CalculateQuote(config, result);

        Assert.False(result.IsValid);
        Assert.Contains(result.ValidationErrors, e => e.Contains("Back depth") && e.Contains("finite"));
        Assert.Empty(result.Vertices);
        Assert.Empty(result.Edges);
        Assert.False(quote.IsValid);
        Assert.Equal(0m, quote.TotalEstimatedPrice);
    }

    [Theory]
    [MemberData(nameof(NonFiniteValues))]
    public void UShape_Rejects_NonFinite_LeftLength_And_Stops_Polygon_Construction(double badValue)
    {
        var config = new CountertopConfiguration
        {
            ShapeType = "UShape",
            BackWidth = 120.0,
            BackDepth = 25.5,
            LeftLength = badValue,
            LeftDepth = 25.5,
            RightLength = 84.0,
            RightDepth = 25.5
        };

        var result = _geometryService.CalculateGeometry(config);
        var quote = _pricingService.CalculateQuote(config, result);

        Assert.False(result.IsValid);
        Assert.Contains(result.ValidationErrors, e => e.Contains("Left wing length") && e.Contains("finite"));
        Assert.Empty(result.Vertices);
        Assert.Empty(result.Edges);
        Assert.False(quote.IsValid);
        Assert.Equal(0m, quote.TotalEstimatedPrice);
    }

    [Theory]
    [MemberData(nameof(NonFiniteValues))]
    public void UShape_Rejects_NonFinite_LeftDepth_And_Stops_Polygon_Construction(double badValue)
    {
        var config = new CountertopConfiguration
        {
            ShapeType = "UShape",
            BackWidth = 120.0,
            BackDepth = 25.5,
            LeftLength = 84.0,
            LeftDepth = badValue,
            RightLength = 84.0,
            RightDepth = 25.5
        };

        var result = _geometryService.CalculateGeometry(config);
        var quote = _pricingService.CalculateQuote(config, result);

        Assert.False(result.IsValid);
        Assert.Contains(result.ValidationErrors, e => e.Contains("Left wing depth") && e.Contains("finite"));
        Assert.Empty(result.Vertices);
        Assert.Empty(result.Edges);
        Assert.False(quote.IsValid);
        Assert.Equal(0m, quote.TotalEstimatedPrice);
    }

    [Theory]
    [MemberData(nameof(NonFiniteValues))]
    public void UShape_Rejects_NonFinite_RightLength_And_Stops_Polygon_Construction(double badValue)
    {
        var config = new CountertopConfiguration
        {
            ShapeType = "UShape",
            BackWidth = 120.0,
            BackDepth = 25.5,
            LeftLength = 84.0,
            LeftDepth = 25.5,
            RightLength = badValue,
            RightDepth = 25.5
        };

        var result = _geometryService.CalculateGeometry(config);
        var quote = _pricingService.CalculateQuote(config, result);

        Assert.False(result.IsValid);
        Assert.Contains(result.ValidationErrors, e => e.Contains("Right wing length") && e.Contains("finite"));
        Assert.Empty(result.Vertices);
        Assert.Empty(result.Edges);
        Assert.False(quote.IsValid);
        Assert.Equal(0m, quote.TotalEstimatedPrice);
    }

    [Theory]
    [MemberData(nameof(NonFiniteValues))]
    public void UShape_Rejects_NonFinite_RightDepth_And_Stops_Polygon_Construction(double badValue)
    {
        var config = new CountertopConfiguration
        {
            ShapeType = "UShape",
            BackWidth = 120.0,
            BackDepth = 25.5,
            LeftLength = 84.0,
            LeftDepth = 25.5,
            RightLength = 84.0,
            RightDepth = badValue
        };

        var result = _geometryService.CalculateGeometry(config);
        var quote = _pricingService.CalculateQuote(config, result);

        Assert.False(result.IsValid);
        Assert.Contains(result.ValidationErrors, e => e.Contains("Right wing depth") && e.Contains("finite"));
        Assert.Empty(result.Vertices);
        Assert.Empty(result.Edges);
        Assert.False(quote.IsValid);
        Assert.Equal(0m, quote.TotalEstimatedPrice);
    }

    // ==========================================
    // 4. SINK CUTOUT & MATHEMATICAL CLEARANCE TESTS
    // ==========================================
    [Fact]
    public void Sink_Inside_Countertop_Passes_Validation()
    {
        var config = new CountertopConfiguration
        {
            ShapeType = "Rectangle",
            Length = 96.0,
            Depth = 30.0,
            Sink = new SinkSpecification
            {
                SinkType = "Undermount",
                WidthInches = 30.0,
                DepthInches = 18.0,
                CenterX = 48.0,
                CenterY = 15.0
            }
        };

        var result = _geometryService.CalculateGeometry(config);

        Assert.True(result.IsValid);
        Assert.NotNull(result.SinkPlacement);
        Assert.True(result.SinkPlacement.IsValid);
        Assert.False(result.SinkPlacement.IsClearanceWarning);
        Assert.True(result.SinkPlacement.MinObservedClearance >= 3.0);
    }

    [Fact]
    public void Sink_Euclidean_Clearance_Calculates_Exact_Distance_In_Corner_Proximity()
    {
        // Segment: horizontal segment from (0,0) to (20,0)
        // Box: [25, 45] x [5, 20]
        // Closest point on segment: (20, 0). Box corner: (25, 5).
        // Exact Euclidean distance: sqrt((25-20)^2 + (5-0)^2) = sqrt(25 + 25) = sqrt(50) = 7.0710678...
        // Previous buggy code returned hardcoded 5.0.
        var p1 = new Point2D(0, 0);
        var p2 = new Point2D(20, 0);
        double dist = GeometryService.DistanceFromOrthogonalSegmentToBox(p1, p2, 25, 5, 45, 20);

        double expected = Math.Sqrt(50.0);
        Assert.Equal(expected, dist, precision: 4);
        Assert.NotEqual(5.0, dist); // Confirms hardcoded 5.0 fallback was eliminated!
    }

    [Fact]
    public void Sink_Violating_Critical_Rail_Margin_Sets_IsValid_False()
    {
        var config = new CountertopConfiguration
        {
            ShapeType = "Rectangle",
            Length = 96.0,
            Depth = 25.5,
            Sink = new SinkSpecification
            {
                SinkType = "Undermount",
                WidthInches = 30.0,
                DepthInches = 24.5, // 24.5" cutout leaves only (25.5 - 24.5)/2 = 0.5" rail (critical hazard < 1.5")
                CenterX = 48.0,
                CenterY = 12.75
            }
        };

        var result = _geometryService.CalculateGeometry(config);

        Assert.False(result.IsValid);
        Assert.NotNull(result.SinkPlacement);
        Assert.False(result.SinkPlacement.IsValid);
        Assert.Contains(result.ValidationErrors, e => e.Contains("CRITICAL HAZARD"));
        Assert.Contains(result.ValidationErrors, e => e.Contains("prototype blocking threshold"));
        Assert.DoesNotContain(result.ValidationErrors, e => e.Contains("absolute minimum structural rail width"));
    }

    [Fact]
    public void Sink_In_Advisory_Zone_Keeps_Structurally_Viable_With_Warning()
    {
        // 25.5" depth, 21.0" sink depth leaves (25.5 - 21.0)/2 = 2.25" clearance
        // 2.25" is >= CriticalMinClearance (1.5") but < RecommendedClearance (3.0")
        var config = new CountertopConfiguration
        {
            ShapeType = "Rectangle",
            Length = 96.0,
            Depth = 25.5,
            Sink = new SinkSpecification
            {
                SinkType = "Undermount",
                WidthInches = 30.0,
                DepthInches = 21.0,
                CenterX = 48.0,
                CenterY = 12.75
            }
        };

        var result = _geometryService.CalculateGeometry(config);

        Assert.True(result.IsValid); // Structurally viable, not a blocking error
        Assert.NotNull(result.SinkPlacement);
        Assert.True(result.SinkPlacement.IsValid);
        Assert.True(result.SinkPlacement.IsClearanceWarning); // Advisory warning flagged
        Assert.NotEmpty(result.ValidationWarnings);
        Assert.Contains(result.ValidationWarnings, w => w.Contains("ADVISORY"));
    }

    // ==========================================
    // 5. TOPOLOGICAL CORNER ELIGIBILITY TESTS
    // ==========================================
    [Fact]
    public void Topological_Corner_Eligibility_Recalculates_When_Edges_Toggle()
    {
        var config = new CountertopConfiguration
        {
            ShapeType = "Rectangle",
            Length = 96.0,
            Depth = 25.5,
            // Case 1: Standard layout (Edge 0 = Wall, Edges 1, 2, 3 = Exposed)
            ExposedEdges = new List<bool> { false, true, true, true }
        };

        var result1 = _geometryService.CalculateGeometry(config);
        // Only vertices between Edge 1 & 2, and Edge 2 & 3 are between two exposed edges
        Assert.Equal(2, result1.DetectedExposedCorners);
        Assert.Equal(new List<int> { 2, 3 }, result1.EligibleCornerIndices);

        // Case 2: Island Mode (all 4 edges exposed)
        config.ExposedEdges = new List<bool> { true, true, true, true };
        var result2 = _geometryService.CalculateGeometry(config);
        Assert.Equal(4, result2.DetectedExposedCorners);
        Assert.Equal(new List<int> { 0, 1, 2, 3 }, result2.EligibleCornerIndices);

        // Case 3: Corner between two walls (Edge 0 Wall, Edge 3 Wall, Edges 1 & 2 Exposed)
        config.ExposedEdges = new List<bool> { false, true, true, false };
        var result3 = _geometryService.CalculateGeometry(config);
        // Only Vertex 2 (between Edge 1 & 2) has both exposed
        Assert.Equal(1, result3.DetectedExposedCorners);
        Assert.Equal(new List<int> { 2 }, result3.EligibleCornerIndices);
    }

    [Fact]
    public void Pricing_Caps_Corner_Count_To_Eligible_Corners()
    {
        var config = new CountertopConfiguration
        {
            ShapeType = "Rectangle",
            Length = 96.0,
            Depth = 25.5,
            CornerTreatment = "Radius",
            CornerCount = 8 // User requested 8 corners, but only 2 are topologically eligible!
        };

        var geom = _geometryService.CalculateGeometry(config);
        var quote = _pricingService.CalculateQuote(config, geom);

        Assert.Equal(2, quote.EligibleCornerCount);
        Assert.Equal(2, quote.CornerCount); // Clamped to 2 eligible corners!
        Assert.Equal(50.00m, quote.CornerSubtotal); // 2 * $25 = $50.00, not 8 * $25 = $200.00!
    }

        [Fact]
    public void Pricing_Clamps_Corner_Count_To_Zero_When_No_Corners_Eligible()
    {
        var config = new CountertopConfiguration
        {
            ShapeType = "Rectangle",
            Length = 96,
            Depth = 25.5,
            Material = "Granite",
            CornerTreatment = "Radius",
            CornerCount = 3,
            ExposedEdges = new List<bool>
            {
                false, false, false, false
            },
            Sink = new SinkSpecification { SinkType = "None" }
        };

        var geometry = _geometryService.CalculateGeometry(config);
        var quote = _pricingService.CalculateQuote(config, geometry);

        Assert.True(geometry.IsValid);
        Assert.Equal(0, geometry.DetectedExposedCorners);

        Assert.True(quote.IsValid);
        Assert.Equal(0, quote.EligibleCornerCount);
        Assert.Equal(0, quote.CornerCount);
        Assert.Equal(0m, quote.CornerSubtotal);
    }

        [Fact]
    public void Pricing_Rejects_Waste_Percentage_Above_Thirty()
    {
        var config = new CountertopConfiguration
        {
            Material = "Granite",
            WastePercentage = 31
        };

        var geometry = _geometryService.CalculateGeometry(config);
        var quote = _pricingService.CalculateQuote(config, geometry);

        Assert.False(quote.IsValid);

        Assert.Contains(
            quote.ValidationErrors,
            e => e.Contains("between 0% and 30%")
        );

        Assert.Equal(0m, quote.TotalEstimatedPrice);
    }

        [Fact]
    public void Pricing_Rejects_Unknown_Material()
    {
        var config = new CountertopConfiguration
        {
            Material = "UnknownStone"
        };

        var geometry = _geometryService.CalculateGeometry(config);
        var quote = _pricingService.CalculateQuote(config, geometry);

        Assert.False(quote.IsValid);

        Assert.Contains(
            quote.ValidationErrors,
            e => e.Contains("Unsupported material")
        );
    }

        [Fact]
    public void Pricing_Rejects_Unknown_Edge_Profile()
    {
        var config = new CountertopConfiguration
        {
            EdgeProfile = "MagicEdge"
        };

        var geometry = _geometryService.CalculateGeometry(config);
        var quote = _pricingService.CalculateQuote(config, geometry);

        Assert.False(quote.IsValid);

        Assert.Contains(
            quote.ValidationErrors,
            e => e.Contains("Unsupported edge profile")
        );
    }

        [Fact]
    public void Pricing_Rejects_Unknown_Sink_Type()
    {
        var config = new CountertopConfiguration
        {
            Sink = new SinkSpecification
            {
                SinkType = "UnknownSink",
                WidthInches = 30,
                DepthInches = 18
            }
        };

        var geometry = _geometryService.CalculateGeometry(config);
        var quote = _pricingService.CalculateQuote(config, geometry);

        Assert.False(quote.IsValid);

        Assert.Contains(
            quote.ValidationErrors,
            e => e.Contains("Unsupported sink type")
        );
    }
    
        [Fact]
    public void Pricing_Rejects_Negative_Faucet_Hole_Count()
    {
        var config = new CountertopConfiguration
        {
            Sink = new SinkSpecification
            {
                SinkType = "Undermount",
                WidthInches = 30,
                DepthInches = 18,
                FaucetHoles = -2
            }
        };

        var geometry = _geometryService.CalculateGeometry(config);
        var quote = _pricingService.CalculateQuote(config, geometry);

        Assert.False(quote.IsValid);

        Assert.Contains(
            quote.ValidationErrors,
            e => e.Contains("Faucet hole count cannot be negative")
        );
    }

        [Fact]
    public void Geometry_Rejects_Zero_Sink_Width()
    {
        var config = new CountertopConfiguration
        {
            ShapeType = "Rectangle",
            Length = 96,
            Depth = 25.5,
            Sink = new SinkSpecification
            {
                SinkType = "Undermount",
                WidthInches = 0,
                DepthInches = 18
            }
        };

        var geometry = _geometryService.CalculateGeometry(config);

        Assert.False(geometry.IsValid);

        Assert.Contains(
            geometry.ValidationErrors,
            e => e.Contains("Sink width must be a positive")
        );
    }

        [Fact]
    public void Pricing_Does_Not_Charge_Faucet_Holes_Without_Sink()
    {
        var config = new CountertopConfiguration
        {
            ShapeType = "Rectangle",
            Length = 96,
            Depth = 25.5,
            Material = "Granite",
            Sink = new SinkSpecification
            {
                SinkType = "None",
                FaucetHoles = 3
            }
        };

        var geometry = _geometryService.CalculateGeometry(config);
        var quote = _pricingService.CalculateQuote(config, geometry);

        Assert.True(quote.IsValid);
        Assert.Equal(0m, quote.SinkSubtotal);
        Assert.Equal(0m, quote.TotalEstimatedPrice -
            quote.MaterialSubtotal -
            quote.EdgeSubtotal -
            quote.CornerSubtotal);
    }

    // ==========================================
    // 6. PRICING ENGINE TESTS
    // ==========================================
    [Fact]
    public void Pricing_Calculates_Granite_With_Eased_Edge_And_Waste_Factor()
    {
        var config = new CountertopConfiguration
        {
            ShapeType = "Rectangle",
            Length = 96.0,
            Depth = 25.5,
            Material = "Granite",
            EdgeProfile = "Eased",
            WastePercentage = 10.0m,
            Sink = new SinkSpecification { SinkType = "None" }
        };

        var geom = _geometryService.CalculateGeometry(config);
        var quote = _pricingService.CalculateQuote(config, geom);

        // Net: 17.0 sq ft. Billable: 17.0 * 1.10 = 18.7 sq ft.
        // Granite rate: $55/sq ft => 18.7 * 55 = $1,028.50.
        // Eased edge: $0. Corner: $0. Sink: $0.
        Assert.Equal(17.0, quote.NetAreaSqFt);
        Assert.Equal(18.7, quote.BillableAreaSqFt);
        Assert.Equal(1028.50m, quote.MaterialSubtotal);
        Assert.Equal(0.00m, quote.EdgeSubtotal);
        Assert.Equal(1028.50m, quote.TotalEstimatedPrice);
    }

    [Fact]
    public void Pricing_Calculates_Premium_Edge_Bullnose_And_Undermount_Sink()
    {
        var config = new CountertopConfiguration
        {
            ShapeType = "Rectangle",
            Length = 96.0,
            Depth = 25.5,
            Material = "Quartz",       // $70/sq ft
            EdgeProfile = "Full Bullnose", // $20/linear ft
            CornerTreatment = "Radius",    // $25/corner
            CornerCount = 2,
            WastePercentage = 10.0m,
            Sink = new SinkSpecification
            {
                SinkType = "Undermount", // $225 cutout + polish
                FaucetHoles = 3          // 1 included, 2 extra * $15 = $30
            }
        };

        var geom = _geometryService.CalculateGeometry(config);
        var quote = _pricingService.CalculateQuote(config, geom);

        // Material: 18.7 sq ft * $70 = $1,309.00
        Assert.Equal(1309.00m, quote.MaterialSubtotal);

        // Exposed linear ft: 12.25 lin ft * $20 = $245.00
        Assert.Equal(245.00m, quote.EdgeSubtotal);

        // Corners: 2 * $25 = $50.00
        Assert.Equal(50.00m, quote.CornerSubtotal);

        // Sink: $225 + $30 = $255.00
        Assert.Equal(255.00m, quote.SinkSubtotal);

        // Total: 1309 + 245 + 50 + 255 = $1,859.00
        Assert.Equal(1859.00m, quote.TotalEstimatedPrice);

        // Assert itemized line items are populated
        Assert.Contains(quote.LineItems, li => li.Category == "Material");
        Assert.Contains(quote.LineItems, li => li.Category == "Edge");
        Assert.Contains(quote.LineItems, li => li.Category == "Corner");
        Assert.Contains(quote.LineItems, li => li.Category == "Cutout");
    }

    [Fact]
    public void Pricing_Catalog_Returns_All_Options()
    {
        var catalog = _pricingService.GetPricingCatalog();

        Assert.Contains("Granite", catalog.Materials.Keys);
        Assert.Contains("Quartz", catalog.Materials.Keys);
        Assert.Contains("Marble", catalog.Materials.Keys);

        Assert.Contains("Eased", catalog.EdgeProfiles.Keys);
        Assert.Contains("Ogee", catalog.EdgeProfiles.Keys);

        Assert.Contains("Undermount", catalog.SinkCutouts.Keys);
        Assert.Contains("Farmhouse", catalog.SinkCutouts.Keys);

        Assert.Equal(15.00m, catalog.ExtraFaucetHolePrice);
    }

    // ==========================================
    // 7. PERSISTENCE & JOBS CONTROLLER INTEGRATION
    // ==========================================
    [Fact]
    public async Task Created_Job_Enriches_Calculations_And_Can_Be_Read_Back()
    {
        var config = new CountertopConfiguration
        {
            ShapeType = "Rectangle",
            Length = 96.0,
            Depth = 25.5,
            Material = "Granite"
        };

        var newJob = new Job
        {
            CustomerName = "Rishika Kumari",
            CustomerEmail = "rishika82871@gmail.com",
            CustomerPhone = "(555) 321-7654",
            Material = "Granite",
            ShapeType = "Rectangle",
            ConfigurationJson = JsonSerializer.Serialize(config, _jsonOpts)
        };

        using (AppDbContext db = CreateDb())
        {
            var controller = CreateController(db);
            var actionResult = await controller.Create(newJob);
            Assert.NotNull(actionResult);
        }

        using (AppDbContext readDb = CreateDb())
        {
            var controller = CreateController(readDb);
            var jobs = await controller.GetAll();
            var job = Assert.Single(jobs);

            Assert.Equal("Rishika Kumari", job.CustomerName);
            Assert.Equal("rishika82871@gmail.com", job.CustomerEmail);
            Assert.Equal(17.0, job.NetAreaSqFt);
            Assert.Equal(18.7, job.BillableAreaSqFt);
            Assert.True(job.EstimatedTotal > 0);
            Assert.NotEmpty(job.QuoteBreakdownJson);
        }
    }

    [Fact]
    public async Task Updating_A_Job_Recalculates_Price_And_Preserves_Created_Date()
    {
        var originalCreatedDate = new DateTime(2026, 1, 15, 10, 0, 0, DateTimeKind.Utc);

        using (AppDbContext db = CreateDb())
        {
            db.Jobs.Add(new Job
            {
                CustomerName = "David Clark",
                CustomerEmail = "david@example.com",
                Material = "Granite",
                ShapeType = "Rectangle",
                EstimatedTotal = 1000m,
                CreatedDate = originalCreatedDate,
                UpdatedDate = originalCreatedDate
            });
            db.SaveChanges();
        }

        int jobId;
        using (AppDbContext readDb = CreateDb())
        {
            jobId = readDb.Jobs.Single().Id;
        }

        // Upgrade to Marble and add Ogee edge
        var updatedConfig = new CountertopConfiguration
        {
            ShapeType = "Rectangle",
            Length = 96.0,
            Depth = 25.5,
            Material = "Marble",
            EdgeProfile = "Ogee",
            WastePercentage = 10.0m
        };

        using (AppDbContext updateDb = CreateDb())
        {
            var controller = CreateController(updateDb);
            await controller.Update(jobId, new Job
            {
                CustomerName = "David Clark",
                Material = "Marble",
                ConfigurationJson = JsonSerializer.Serialize(updatedConfig, _jsonOpts)
            });
        }

        using (AppDbContext verifyDb = CreateDb())
        {
            var job = verifyDb.Jobs.Single(j => j.Id == jobId);
            Assert.Equal("Marble", job.Material);
            Assert.Equal("Ogee", job.EdgeProfile);
            Assert.Equal(originalCreatedDate, job.CreatedDate);
            Assert.True(job.EstimatedTotal > 1500m); // Marble rate ($85) + Ogee edge ($28/lf)
        }
    }



    [Fact]
    public async Task Invalid_Geometry_Forces_Draft_Status_And_Zero_Total()
    {
        // Impossible dimension: Length 6" (less than minimum 12")
        var invalidConfig = new CountertopConfiguration
        {
            ShapeType = "Rectangle",
            Length = 6.0,
            Depth = 25.5
        };

        var invalidJob = new Job
        {
            CustomerName = "Invalid Job Test",
            Status = "Approved", // Request attempts to mark as Approved
            ConfigurationJson = JsonSerializer.Serialize(invalidConfig, _jsonOpts)
        };

        using (AppDbContext db = CreateDb())
        {
            var controller = CreateController(db);
            await controller.Create(invalidJob);
        }

        using (AppDbContext readDb = CreateDb())
        {
            var controller = CreateController(readDb);
            var job = Assert.Single(await controller.GetAll());
            Assert.Equal("Draft", job.Status); // Forced to Draft!
            Assert.Equal(0m, job.EstimatedTotal); // Total cannot be billed on invalid geometry!
        }
    }

    [Fact]
    public async Task Invalid_Geometry_With_Quoted_Status_Forces_Draft_And_Zero_Total()
    {
        // Invalid dimension: Length 6" is below the minimum 12"
        var invalidConfig = new CountertopConfiguration
        {
            ShapeType = "Rectangle",
            Length = 6.0,
            Depth = 25.5
        };

        var invalidJob = new Job
        {
            CustomerName = "Invalid Quoted Status Test",
            Status = "Quoted",
            ConfigurationJson = JsonSerializer.Serialize(
                invalidConfig,
                _jsonOpts
            )
        };

        using (AppDbContext db = CreateDb())
        {
            var controller = CreateController(db);
            await controller.Create(invalidJob);
        }

        using (AppDbContext verifyDb = CreateDb())
        {
            var savedJob = Assert.Single(
                await verifyDb.Jobs.ToListAsync()
            );

            Assert.Equal("Draft", savedJob.Status);
            Assert.Equal(0m, savedJob.EstimatedTotal);
        }
    }

        [Fact]
    public async Task Invalid_Pricing_Configuration_Forces_Draft_And_Zero_Total()
    {
        var invalidConfig = new CountertopConfiguration
        {
            ShapeType = "Rectangle",
            Length = 96,
            Depth = 25.5,
            Material = "UnknownStone"
        };

        var job = new Job
        {
            CustomerName = "Invalid Pricing Test",
            Status = "Approved",
            ConfigurationJson = JsonSerializer.Serialize(
                invalidConfig,
                _jsonOpts
            )
        };

        using (AppDbContext db = CreateDb())
        {
            var controller = CreateController(db);
            await controller.Create(job);
        }

        using (AppDbContext verifyDb = CreateDb())
        {
            var savedJob = Assert.Single(await verifyDb.Jobs.ToListAsync());

            Assert.Equal("Draft", savedJob.Status);
            Assert.Equal(0m, savedJob.EstimatedTotal);
        }
    }

    [Fact]
    public async Task Invalid_LShape_And_UShape_Geometry_Never_Produce_Approved_Quote()
    {
        var invalidLShape = new CountertopConfiguration
        {
            ShapeType = "LShape",
            LengthA = 30.0,
            DepthA = 25.5,
            LengthB = 72.0,
            DepthB = 30.0
        };

        var invalidUShape = new CountertopConfiguration
        {
            ShapeType = "UShape",
            BackWidth = 48.0,
            BackDepth = 25.5,
            LeftLength = 84.0,
            LeftDepth = 24.0,
            RightLength = 84.0,
            RightDepth = 24.0
        };

        int lShapeId;
        using (AppDbContext db = CreateDb())
        {
            var controller = CreateController(db);
            await controller.Create(new Job
            {
                CustomerName = "Invalid L-Shape Approved Attempt",
                Status = "Approved",
                ConfigurationJson = JsonSerializer.Serialize(invalidLShape, _jsonOpts)
            });
        }

        using (AppDbContext verifyDb = CreateDb())
        {
            var savedJob = Assert.Single(await verifyDb.Jobs.ToListAsync());
            Assert.Equal("Draft", savedJob.Status);
            Assert.Equal(0m, savedJob.EstimatedTotal);
            lShapeId = savedJob.Id;
        }

        using (AppDbContext updateDb = CreateDb())
        {
            var controller = CreateController(updateDb);
            await controller.Update(lShapeId, new Job
            {
                CustomerName = "Invalid U-Shape Approved Attempt",
                Status = "Approved",
                ConfigurationJson = JsonSerializer.Serialize(invalidUShape, _jsonOpts)
            });
        }

        using (AppDbContext verifyUpdateDb = CreateDb())
        {
            var updatedJob = await verifyUpdateDb.Jobs.SingleAsync(j => j.Id == lShapeId);
            Assert.Equal("Draft", updatedJob.Status);
            Assert.Equal(0m, updatedJob.EstimatedTotal);
        }
    }

    [Fact]
    public async Task Delete_Job_Removes_It_From_Database()
    {
        int jobId;
        using (AppDbContext db = CreateDb())
        {
            var job = new Job { CustomerName = "Delete Me", Material = "Granite" };
            db.Jobs.Add(job);
            db.SaveChanges();
            jobId = job.Id;
        }

        using (AppDbContext deleteDb = CreateDb())
        {
            var controller = CreateController(deleteDb);
            var result = await controller.Delete(jobId);
            Assert.IsType<Microsoft.AspNetCore.Mvc.NoContentResult>(result);
        }

        using (AppDbContext verifyDb = CreateDb())
        {
            Assert.Null(await verifyDb.Jobs.FindAsync(jobId));
        }
    }
}
