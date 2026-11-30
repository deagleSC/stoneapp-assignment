using System.ComponentModel.DataAnnotations;

namespace CounterQuote.Api.Models;

public class Job
{
    public int Id { get; set; }

    [Required]
    public string CustomerName { get; set; } = "";

    public string Material { get; set; } = "";

    public DateTime CreatedDate { get; set; }

    public DateTime UpdatedDate { get; set; }

    /// <summary>
    /// The drawing and options as JSON (legs, edges, cutouts, material...).
    /// It is always read and written whole and only the web app interprets it,
    /// so it is stored as one document rather than as child tables.
    /// Empty for jobs created before the editor existed.
    /// </summary>
    [MaxLength(JobRules.MaxDesignLength)]
    public string DesignJson { get; set; } = "";

    /// <summary>Quote total when last saved. A snapshot: later price changes don't alter it.</summary>
    public decimal QuoteTotal { get; set; }

    /// <summary>Countertop area in square feet when last saved.</summary>
    public decimal AreaSqFt { get; set; }
}

public static class JobRules
{
    public const int MaxDesignLength = 200_000;
}
