using CounterQuote.Api.Models;

namespace CounterQuote.Api.Services;

public class GeometryService
{
    private const double MinLegDimension = 12.0;       // Minimum 12 inches depth/length
    private const double MinInnerOpening = 12.0;       // Minimum 12 inches opening between wings
    public const double RecommendedClearance = 3.0;    // Configurable prototype clearance threshold
    public const double CriticalMinClearance = 1.5;    // Prototype blocking clearance threshold

    public GeometryResult CalculateGeometry(CountertopConfiguration config)
    {
        var result = new GeometryResult();

        if (config == null)
        {
            result.IsValid = false;
            result.ValidationErrors.Add("Configuration cannot be null.");
            return result;
        }

        switch (config.ShapeType?.ToLowerInvariant())
        {
            case "rectangle":
                BuildRectangle(config, result);
                break;
            case "lshape":
            case "l-shape":
                BuildLShape(config, result);
                break;
            case "ushape":
            case "u-shape":
                BuildUShape(config, result);
                break;
            default:
                result.IsValid = false;
                result.ValidationErrors.Add($"Unsupported shape type: '{config.ShapeType}'. Supported shapes are Rectangle, L-Shape, and U-Shape.");
                return result;
        }

        if (!result.IsValid)
            return result;

        // Apply exposed edges configuration if specified
        if (config.ExposedEdges != null && config.ExposedEdges.Count > 0)
        {
            for (int i = 0; i < result.Edges.Count; i++)
            {
                if (i < config.ExposedEdges.Count)
                {
                    result.Edges[i].IsExposed = config.ExposedEdges[i];
                }
            }
        }

        // Dynamically compute topological corner eligibility based on adjacent exposed edges
        ComputeCornerEligibility(result);

        // Calculate surface areas, perimeters, and linear feet
        ComputeMetrics(result);

        // Calculate and validate sink placement if sink is selected
        if (config.Sink != null &&
            !string.Equals(
                config.Sink.SinkType,
                "None",
                StringComparison.OrdinalIgnoreCase))
        {
            var sink = config.Sink;

            if (!double.IsFinite(sink.WidthInches) || sink.WidthInches <= 0)
            {
                result.ValidationErrors.Add(
                    "Sink width must be a positive, finite number."
                );
            }

            if (!double.IsFinite(sink.DepthInches) || sink.DepthInches <= 0)
            {
                result.ValidationErrors.Add(
                    "Sink depth must be a positive, finite number."
                );
            }

            if (!double.IsFinite(sink.CenterX) ||
                !double.IsFinite(sink.CenterY))
            {
                result.ValidationErrors.Add(
                    "Sink center coordinates must be finite numbers."
                );
            }

            if (result.ValidationErrors.Count > 0)
            {
                result.IsValid = false;
                return result;
            }

            EvaluateSinkPlacement(config, result);
        }

        return result;
    }

    private void BuildRectangle(CountertopConfiguration config, GeometryResult result)
    {
        double length = config.Length;
        double depth = config.Depth;

        if (double.IsNaN(length) || double.IsInfinity(length) || length < MinLegDimension)
            result.ValidationErrors.Add($"Length must be at least {MinLegDimension} inches.");
        if (double.IsNaN(depth) || double.IsInfinity(depth) || depth < MinLegDimension)
            result.ValidationErrors.Add($"Depth must be at least {MinLegDimension} inches.");
        if (length > 360.0)
            result.ValidationErrors.Add("Length cannot exceed 360 inches (30 feet).");
        if (depth > 120.0)
            result.ValidationErrors.Add("Depth cannot exceed 120 inches (10 feet).");

        if (result.ValidationErrors.Count > 0)
        {
            result.IsValid = false;
            return;
        }

        var v0 = new Point2D(0, 0);
        var v1 = new Point2D(length, 0);
        var v2 = new Point2D(length, depth);
        var v3 = new Point2D(0, depth);

        result.Vertices = new List<Point2D> { v0, v1, v2, v3 };

        result.Edges = new List<EdgeSegment>
        {
            new() { Index = 0, Label = "Back Wall", Start = v0, End = v1, LengthInches = length, IsExposed = false, Orientation = "Horizontal" },
            new() { Index = 1, Label = "Right Edge", Start = v1, End = v2, LengthInches = depth, IsExposed = true, Orientation = "Vertical" },
            new() { Index = 2, Label = "Front Edge", Start = v2, End = v3, LengthInches = length, IsExposed = true, Orientation = "Horizontal" },
            new() { Index = 3, Label = "Left Edge", Start = v3, End = v0, LengthInches = depth, IsExposed = true, Orientation = "Vertical" }
        };

        result.BoundingBox = new BoundingBox { MinX = 0, MinY = 0, MaxX = length, MaxY = depth };
    }

    private void BuildLShape(CountertopConfiguration config, GeometryResult result)
    {
        double la = config.LengthA;
        double da = config.DepthA;
        double lb = config.LengthB;
        double db = config.DepthB;
        bool isRight = !string.Equals(config.ReturnSide, "Left", StringComparison.OrdinalIgnoreCase);

        if (!double.IsFinite(la))
            result.ValidationErrors.Add("Main run length (Length A) must be a finite number.");
        if (!double.IsFinite(da))
            result.ValidationErrors.Add("Main run depth (Depth A) must be a finite number.");
        if (!double.IsFinite(lb))
            result.ValidationErrors.Add("Return run length (Length B) must be a finite number.");
        if (!double.IsFinite(db))
            result.ValidationErrors.Add("Return run depth (Depth B) must be a finite number.");

        if (result.ValidationErrors.Count > 0)
        {
            result.IsValid = false;
            return;
        }

        if (la < MinLegDimension * 2)
            result.ValidationErrors.Add($"Main run length (Length A) must be at least {MinLegDimension * 2} inches.");
        if (lb < MinLegDimension * 2)
            result.ValidationErrors.Add($"Return run length (Length B) must be at least {MinLegDimension * 2} inches.");
        if (da < MinLegDimension)
            result.ValidationErrors.Add($"Main run depth (Depth A) must be at least {MinLegDimension} inches.");
        if (db < MinLegDimension)
            result.ValidationErrors.Add($"Return run depth (Depth B) must be at least {MinLegDimension} inches.");

        if (la <= db + 6.0)
            result.ValidationErrors.Add($"Main run length ({la}\") must be greater than return depth ({db}\") by at least 6 inches.");
        if (lb <= da + 6.0)
            result.ValidationErrors.Add($"Return run length ({lb}\") must be greater than main run depth ({da}\") by at least 6 inches.");

        if (result.ValidationErrors.Count > 0)
        {
            result.IsValid = false;
            return;
        }

        if (isRight)
        {
            // Main run along top back wall, Return run goes DOWN on the right
            var v0 = new Point2D(0, 0);
            var v1 = new Point2D(la, 0);
            var v2 = new Point2D(la, lb);
            var v3 = new Point2D(la - db, lb);
            var v4 = new Point2D(la - db, da);
            var v5 = new Point2D(0, da);

            result.Vertices = new List<Point2D> { v0, v1, v2, v3, v4, v5 };

            result.Edges = new List<EdgeSegment>
            {
                new() { Index = 0, Label = "Main Back Wall", Start = v0, End = v1, LengthInches = la, IsExposed = false, Orientation = "Horizontal" },
                new() { Index = 1, Label = "Return Outer Wall", Start = v1, End = v2, LengthInches = lb, IsExposed = false, Orientation = "Vertical" },
                new() { Index = 2, Label = "Return End Cap", Start = v2, End = v3, LengthInches = db, IsExposed = true, Orientation = "Horizontal" },
                new() { Index = 3, Label = "Return Inside Edge", Start = v3, End = v4, LengthInches = Math.Round(lb - da, 2), IsExposed = true, Orientation = "Vertical" },
                new() { Index = 4, Label = "Main Inside Edge", Start = v4, End = v5, LengthInches = Math.Round(la - db, 2), IsExposed = true, Orientation = "Horizontal" },
                new() { Index = 5, Label = "Main End Cap", Start = v5, End = v0, LengthInches = da, IsExposed = true, Orientation = "Vertical" }
            };

            result.BoundingBox = new BoundingBox { MinX = 0, MinY = 0, MaxX = la, MaxY = lb };
        }
        else
        {
            // Main run along top back wall, Return run goes DOWN on the left
            var v0 = new Point2D(0, lb);
            var v1 = new Point2D(0, 0);
            var v2 = new Point2D(la, 0);
            var v3 = new Point2D(la, da);
            var v4 = new Point2D(db, da);
            var v5 = new Point2D(db, lb);

            result.Vertices = new List<Point2D> { v0, v1, v2, v3, v4, v5 };

            result.Edges = new List<EdgeSegment>
            {
                new() { Index = 0, Label = "Return Outer Wall", Start = v0, End = v1, LengthInches = lb, IsExposed = false, Orientation = "Vertical" },
                new() { Index = 1, Label = "Main Back Wall", Start = v1, End = v2, LengthInches = la, IsExposed = false, Orientation = "Horizontal" },
                new() { Index = 2, Label = "Main End Cap", Start = v2, End = v3, LengthInches = da, IsExposed = true, Orientation = "Vertical" },
                new() { Index = 3, Label = "Main Inside Edge", Start = v3, End = v4, LengthInches = Math.Round(la - db, 2), IsExposed = true, Orientation = "Horizontal" },
                new() { Index = 4, Label = "Return Inside Edge", Start = v4, End = v5, LengthInches = Math.Round(lb - da, 2), IsExposed = true, Orientation = "Vertical" },
                new() { Index = 5, Label = "Return End Cap", Start = v5, End = v0, LengthInches = db, IsExposed = true, Orientation = "Horizontal" }
            };

            result.BoundingBox = new BoundingBox { MinX = 0, MinY = 0, MaxX = la, MaxY = lb };
        }
    }

    private void BuildUShape(CountertopConfiguration config, GeometryResult result)
    {
        double bw = config.BackWidth;
        double bd = config.BackDepth;
        double ll = config.LeftLength;
        double ld = config.LeftDepth;
        double rl = config.RightLength;
        double rd = config.RightDepth;

        if (!double.IsFinite(bw))
            result.ValidationErrors.Add("Back width must be a finite number.");
        if (!double.IsFinite(bd))
            result.ValidationErrors.Add("Back depth must be a finite number.");
        if (!double.IsFinite(ll))
            result.ValidationErrors.Add("Left wing length must be a finite number.");
        if (!double.IsFinite(ld))
            result.ValidationErrors.Add("Left wing depth must be a finite number.");
        if (!double.IsFinite(rl))
            result.ValidationErrors.Add("Right wing length must be a finite number.");
        if (!double.IsFinite(rd))
            result.ValidationErrors.Add("Right wing depth must be a finite number.");

        if (result.ValidationErrors.Count > 0)
        {
            result.IsValid = false;
            return;
        }

        if (bw < MinLegDimension * 2)
            result.ValidationErrors.Add($"Back width must be at least {MinLegDimension * 2} inches.");
        if (ll < MinLegDimension * 2)
            result.ValidationErrors.Add($"Left wing length must be at least {MinLegDimension * 2} inches.");
        if (rl < MinLegDimension * 2)
            result.ValidationErrors.Add($"Right wing length must be at least {MinLegDimension * 2} inches.");

        if (bd < MinLegDimension || ld < MinLegDimension || rd < MinLegDimension)
            result.ValidationErrors.Add($"Depths must be at least {MinLegDimension} inches.");

        if (bw <= ld + rd + MinInnerOpening)
            result.ValidationErrors.Add($"Back width ({bw}\") must be greater than combined depths ({ld + rd}\") plus at least {MinInnerOpening}\" opening.");

        if (ll <= bd + 6.0)
            result.ValidationErrors.Add($"Left wing length ({ll}\") must exceed back depth ({bd}\") by at least 6 inches.");
        if (rl <= bd + 6.0)
            result.ValidationErrors.Add($"Right wing length ({rl}\") must exceed back depth ({bd}\") by at least 6 inches.");

        if (result.ValidationErrors.Count > 0)
        {
            result.IsValid = false;
            return;
        }

        // Clockwise polygon: Left wing bottom -> Left outer -> Back center -> Right outer -> Right cap -> Right inside -> Back inside -> Left inside -> Left cap
        var v0 = new Point2D(0, ll);
        var v1 = new Point2D(0, 0);
        var v2 = new Point2D(bw, 0);
        var v3 = new Point2D(bw, rl);
        var v4 = new Point2D(bw - rd, rl);
        var v5 = new Point2D(bw - rd, bd);
        var v6 = new Point2D(ld, bd);
        var v7 = new Point2D(ld, ll);

        result.Vertices = new List<Point2D> { v0, v1, v2, v3, v4, v5, v6, v7 };

        result.Edges = new List<EdgeSegment>
        {
            new() { Index = 0, Label = "Left Outer Wall", Start = v0, End = v1, LengthInches = ll, IsExposed = false, Orientation = "Vertical" },
            new() { Index = 1, Label = "Back Center Wall", Start = v1, End = v2, LengthInches = bw, IsExposed = false, Orientation = "Horizontal" },
            new() { Index = 2, Label = "Right Outer Wall", Start = v2, End = v3, LengthInches = rl, IsExposed = false, Orientation = "Vertical" },
            new() { Index = 3, Label = "Right Wing Cap", Start = v3, End = v4, LengthInches = rd, IsExposed = true, Orientation = "Horizontal" },
            new() { Index = 4, Label = "Right Inside Edge", Start = v4, End = v5, LengthInches = Math.Round(rl - bd, 2), IsExposed = true, Orientation = "Vertical" },
            new() { Index = 5, Label = "Back Inside Edge", Start = v5, End = v6, LengthInches = Math.Round(bw - ld - rd, 2), IsExposed = true, Orientation = "Horizontal" },
            new() { Index = 6, Label = "Left Inside Edge", Start = v6, End = v7, LengthInches = Math.Round(ll - bd, 2), IsExposed = true, Orientation = "Vertical" },
            new() { Index = 7, Label = "Left Wing Cap", Start = v7, End = v0, LengthInches = ld, IsExposed = true, Orientation = "Horizontal" }
        };

        result.BoundingBox = new BoundingBox { MinX = 0, MinY = 0, MaxX = bw, MaxY = Math.Max(ll, rl) };
    }

    /// <summary>
    /// Topological corner detection: Determines which vertices qualify for corner treatment
    /// based on whether BOTH adjacent edges meeting at that vertex are finished/exposed.
    /// </summary>
    public void ComputeCornerEligibility(GeometryResult result)
    {
        result.EligibleCornerIndices.Clear();
        int n = result.Vertices.Count;
        if (n < 3 || result.Edges.Count < n)
        {
            result.DetectedExposedCorners = 0;
            return;
        }

        for (int i = 0; i < n; i++)
        {
            // Vertex i is formed by incoming edge (i-1) and outgoing edge (i)
            int incomingIndex = (i - 1 + n) % n;
            int outgoingIndex = i;

            var inEdge = result.Edges[incomingIndex];
            var outEdge = result.Edges[outgoingIndex];

            // A corner qualifies for edge profile/radius/clip treatment if both meeting edges are exposed
            if (inEdge.IsExposed && outEdge.IsExposed)
            {
                result.EligibleCornerIndices.Add(i);
            }
        }

        result.DetectedExposedCorners = result.EligibleCornerIndices.Count;
    }

    private void ComputeMetrics(GeometryResult result)
    {
        // Shoelace formula for area
        double areaInches = 0;
        int n = result.Vertices.Count;
        for (int i = 0; i < n; i++)
        {
            var p1 = result.Vertices[i];
            var p2 = result.Vertices[(i + 1) % n];
            areaInches += (p1.X * p2.Y) - (p2.X * p1.Y);
        }
        result.NetAreaSqInches = Math.Abs(areaInches) / 2.0;
        result.NetAreaSqFt = Math.Round(result.NetAreaSqInches / 144.0, 2);

        double totalPerimeter = 0;
        double exposedPerimeter = 0;
        double wallPerimeter = 0;

        foreach (var edge in result.Edges)
        {
            totalPerimeter += edge.LengthInches;
            if (edge.IsExposed)
                exposedPerimeter += edge.LengthInches;
            else
                wallPerimeter += edge.LengthInches;
        }

        result.TotalPerimeterInches = Math.Round(totalPerimeter, 2);
        result.ExposedPerimeterInches = Math.Round(exposedPerimeter, 2);
        result.ExposedLinearFeet = Math.Round(exposedPerimeter / 12.0, 2);
        result.WallLinearFeet = Math.Round(wallPerimeter / 12.0, 2);
    }

    private void EvaluateSinkPlacement(CountertopConfiguration config, GeometryResult result)
    {
        var sink = config.Sink;

        double sw = sink.WidthInches;
        double sd = sink.DepthInches;

        double cx = sink.CenterX;
        double cy = sink.CenterY;

        // Auto-center sink if coordinates are 0
        if (Math.Abs(cx) < 0.001 && Math.Abs(cy) < 0.001)
        {
            switch (config.ShapeType.ToLowerInvariant())
            {
                case "rectangle":
                    cx = config.Length / 2.0;
                    cy = config.Depth / 2.0;
                    break;
                case "lshape":
                case "l-shape":
                    bool isRight = !string.Equals(config.ReturnSide, "Left", StringComparison.OrdinalIgnoreCase);
                    if (isRight)
                    {
                        cx = (config.LengthA - config.DepthB) / 2.0;
                        cy = config.DepthA / 2.0;
                    }
                    else
                    {
                        cx = config.DepthB + (config.LengthA - config.DepthB) / 2.0;
                        cy = config.DepthA / 2.0;
                    }
                    break;
                case "ushape":
                case "u-shape":
                    cx = config.BackWidth / 2.0;
                    cy = config.BackDepth / 2.0;
                    break;
            }
            sink.CenterX = cx;
            sink.CenterY = cy;
        }

        double sinkLeft = cx - (sw / 2.0);
        double sinkRight = cx + (sw / 2.0);
        double sinkTop = cy - (sd / 2.0);
        double sinkBottom = cy + (sd / 2.0);

        var corners = new List<Point2D>
        {
            new(sinkLeft, sinkTop),
            new(sinkRight, sinkTop),
            new(sinkRight, sinkBottom),
            new(sinkLeft, sinkBottom)
        };

        bool allInside = corners.All(p => IsPointInsidePolygon(p, result.Vertices));
        double minObservedDist = double.MaxValue;
        string? closestEdgeLabel = null;

        if (allInside)
        {
            foreach (var edge in result.Edges)
            {
                double dist = DistanceFromOrthogonalSegmentToBox(edge.Start, edge.End, sinkLeft, sinkTop, sinkRight, sinkBottom);
                if (dist < minObservedDist)
                {
                    minObservedDist = dist;
                    closestEdgeLabel = edge.Label;
                }
            }
        }
        else
        {
            minObservedDist = 0.0;
        }

        bool isStructurallyViable = allInside && minObservedDist >= CriticalMinClearance;
        bool meetsRecommendedClearance = isStructurallyViable && minObservedDist >= RecommendedClearance;

        string? message = null;

        if (!allInside)
        {
            message = "Sink cutout extends outside the countertop surface boundary.";
            result.ValidationErrors.Add(message);
            result.IsValid = false;
        }
        else if (minObservedDist < CriticalMinClearance)
        {
            message = $"CRITICAL HAZARD: Sink rail clearance from '{closestEdgeLabel}' is only {minObservedDist:F1}\" (less than prototype blocking threshold of {CriticalMinClearance}\"). Risk of stone fracture during fabrication or installation.";
            result.ValidationErrors.Add(message);
            result.IsValid = false;
        }
        else if (!meetsRecommendedClearance)
        {
            message = $"ADVISORY: Sink rail clearance from '{closestEdgeLabel}' is {minObservedDist:F1}\" (recommended prototype threshold is {RecommendedClearance}\"). Fabricator review advised for undermount clip clearance.";
            result.ValidationWarnings.Add(message);
        }

        result.SinkPlacement = new SinkPlacementResult
        {
            IsValid = isStructurallyViable,
            IsClearanceWarning = isStructurallyViable && !meetsRecommendedClearance,
            Message = message,
            X = sinkLeft,
            Y = sinkTop,
            Width = sw,
            Depth = sd,
            MinObservedClearance = Math.Round(minObservedDist, 2),
            NearestEdgeLabel = closestEdgeLabel
        };
    }

    private static bool IsPointInsidePolygon(Point2D point, List<Point2D> polygon)
    {
        bool inside = false;
        int n = polygon.Count;
        for (int i = 0, j = n - 1; i < n; j = i++)
        {
            if (((polygon[i].Y > point.Y) != (polygon[j].Y > point.Y)) &&
                (point.X < (polygon[j].X - polygon[i].X) * (point.Y - polygon[i].Y) / (polygon[j].Y - polygon[i].Y) + polygon[i].X))
            {
                inside = !inside;
            }
        }
        return inside;
    }

    /// <summary>
    /// Computes the mathematically exact minimum Euclidean distance between an orthogonal line segment
    /// (horizontal or vertical) and an axis-aligned box [minX, maxX] x [minY, maxY].
    /// Handles overlapping projections, adjacent projections, corner Euclidean distances, and penetration.
    /// Zero hardcoded fallbacks.
    /// </summary>
    public static double DistanceFromOrthogonalSegmentToBox(Point2D p1, Point2D p2, double minX, double minY, double maxX, double maxY)
    {
        bool isHorizontal = Math.Abs(p1.Y - p2.Y) < 0.0001;

        if (isHorizontal)
        {
            double y = p1.Y;
            double segMinX = Math.Min(p1.X, p2.X);
            double segMaxX = Math.Max(p1.X, p2.X);

            // Compute distance in Y
            double dy;
            if (y < minY)
                dy = minY - y;
            else if (y > maxY)
                dy = y - maxY;
            else
                dy = 0.0; // Y coordinate is within box Y range

            // Compute minimum distance in X from segment [segMinX, segMaxX] to box [minX, maxX]
            double dx;
            if (segMaxX < minX)
                dx = minX - segMaxX; // Segment is strictly to the left of the box
            else if (segMinX > maxX)
                dx = segMinX - maxX; // Segment is strictly to the right of the box
            else
                dx = 0.0;            // Segment overlaps box X range

            return Math.Sqrt(dx * dx + dy * dy);
        }
        else
        {
            // Vertical segment
            double x = p1.X;
            double segMinY = Math.Min(p1.Y, p2.Y);
            double segMaxY = Math.Max(p1.Y, p2.Y);

            // Compute distance in X
            double dx;
            if (x < minX)
                dx = minX - x;
            else if (x > maxX)
                dx = x - maxX;
            else
                dx = 0.0; // X coordinate is within box X range

            // Compute minimum distance in Y from segment [segMinY, segMaxY] to box [minY, maxY]
            double dy;
            if (segMaxY < minY)
                dy = minY - segMaxY; // Segment is strictly above the box
            else if (segMinY > maxY)
                dy = segMinY - maxY; // Segment is strictly below the box
            else
                dy = 0.0;            // Segment overlaps box Y range

            return Math.Sqrt(dx * dx + dy * dy);
        }
    }
}
