using System.ComponentModel.DataAnnotations;

namespace CounterQuote.Api.Models;

public class Job
{
    public int Id { get; set; }

    [Required]
    public string CustomerName { get; set; } = "";

    public string CustomerEmail { get; set; } = "";

    public string CustomerPhone { get; set; } = "";

    public string ProjectAddress { get; set; } = "";

    public string Notes { get; set; } = "";

    public string Material { get; set; } = "Granite";

    public string ShapeType { get; set; } = "Rectangle"; // Rectangle, LShape, UShape

    public string DimensionsSummary { get; set; } = "96\" × 25.5\"";

    /// <summary>
    /// JSON serialized CountertopConfiguration containing complete geometric parameters,
    /// dimensions, exposed edge states, and sink placement.
    /// </summary>
    public string ConfigurationJson { get; set; } = "";

    public string EdgeProfile { get; set; } = "Eased";

    public string CornerTreatment { get; set; } = "Standard";

    public int CornerCount { get; set; } = 2;

    public string SinkType { get; set; } = "None";

    public int SinkCount { get; set; } = 0;

    public int FaucetHoleCount { get; set; } = 1;

    public decimal WastePercentage { get; set; } = 10.0m;

    public double NetAreaSqFt { get; set; } = 17.0;

    public double BillableAreaSqFt { get; set; } = 18.7;

    public double ExposedLinearFt { get; set; } = 12.25;

    public decimal EstimatedTotal { get; set; } = 1028.50m;

    /// <summary>
    /// JSON serialized List&lt;QuoteLineItem&gt; storing the complete itemized quote breakdown.
    /// </summary>
    public string QuoteBreakdownJson { get; set; } = "";

    public string Status { get; set; } = "Draft"; // Draft, Quoted, Confirmed

    public DateTime CreatedDate { get; set; }

    public DateTime UpdatedDate { get; set; } = DateTime.UtcNow;
}
