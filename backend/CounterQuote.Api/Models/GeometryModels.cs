namespace CounterQuote.Api.Models;

public record Point2D(double X, double Y);

public class EdgeSegment
{
    public int Index { get; set; }
    public string Label { get; set; } = "";
    public Point2D Start { get; set; } = new(0, 0);
    public Point2D End { get; set; } = new(0, 0);
    public double LengthInches { get; set; }
    public bool IsExposed { get; set; } = true;
    public string Orientation { get; set; } = "Horizontal"; // Horizontal or Vertical
}

public class BoundingBox
{
    public double MinX { get; set; }
    public double MinY { get; set; }
    public double MaxX { get; set; }
    public double MaxY { get; set; }
    public double Width => Math.Max(0, MaxX - MinX);
    public double Height => Math.Max(0, MaxY - MinY);
}

public class SinkSpecification
{
    public string SinkType { get; set; } = "None"; // None, Undermount, DropIn, Cooktop, Farmhouse
    public double WidthInches { get; set; } = 30.0;
    public double DepthInches { get; set; } = 18.0;
    public double CenterX { get; set; } = 0.0;
    public double CenterY { get; set; } = 0.0;
    public int FaucetHoles { get; set; } = 1;
}

public class GeometryResult
{
    public bool IsValid { get; set; } = true;
    /// <summary>
    /// Blocking structural or physical validation errors (e.g. negative dimensions,
    /// impossible opening, sink cutout protruding outside slab).
    /// </summary>
    public List<string> ValidationErrors { get; set; } = new();

    /// <summary>
    /// Non-blocking fabricator advisory warnings (e.g. sink rail clearance is less
    /// than prototype 3.0" threshold).
    /// </summary>
    public List<string> ValidationWarnings { get; set; } = new();

    public List<Point2D> Vertices { get; set; } = new();
    public List<EdgeSegment> Edges { get; set; } = new();
    public BoundingBox BoundingBox { get; set; } = new();
    public double NetAreaSqInches { get; set; }
    public double NetAreaSqFt { get; set; }
    public double TotalPerimeterInches { get; set; }
    public double ExposedPerimeterInches { get; set; }
    public double ExposedLinearFeet { get; set; }
    public double WallLinearFeet { get; set; }

    /// <summary>
    /// Number of vertices topologically eligible for corner treatment (where both
    /// adjacent edges are exposed).
    /// </summary>
    public int DetectedExposedCorners { get; set; }

    /// <summary>
    /// Vertex indices that are topologically eligible for corner treatment.
    /// </summary>
    public List<int> EligibleCornerIndices { get; set; } = new();

    public SinkPlacementResult? SinkPlacement { get; set; }
}

public class SinkPlacementResult
{
    public bool IsValid { get; set; }
    public bool IsClearanceWarning { get; set; }
    public string? Message { get; set; }
    public double X { get; set; }
    public double Y { get; set; }
    public double Width { get; set; }
    public double Depth { get; set; }
    public double MinObservedClearance { get; set; }
    public string? NearestEdgeLabel { get; set; }
}
