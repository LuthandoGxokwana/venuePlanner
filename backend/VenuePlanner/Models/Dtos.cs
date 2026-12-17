using System.ComponentModel.DataAnnotations;

namespace VenuePlanner.Models;

// JSON shapes exchanged with the Angular app (camelCase is applied automatically).

public record PointDto(double X, double Y);

public record PlacedItemDto(
    [param: Required, StringLength(64, MinimumLength = 1)] string Id,
    [param: Required, RegularExpression("^(chair|table)$", ErrorMessage = "Type must be 'chair' or 'table'.")] string Type,
    double X,
    double Y,
    [param: Range(1, 5000)] double Width,
    [param: Range(1, 5000)] double Height,
    double Rotation,
    [param: Required, RegularExpression("^#[0-9a-fA-F]{3,8}$", ErrorMessage = "Color must be a hex value such as #b45309.")] string Color,
    [param: Required, RegularExpression("^(circle|square)$", ErrorMessage = "Shape must be 'circle' or 'square'.")] string Shape);

public record SaveLayoutRequest
{
    [Required, StringLength(200, MinimumLength = 1)]
    public string Name { get; init; } = string.Empty;

    [Range(1, 20000)]
    public int CanvasWidth { get; init; } = 1200;

    [Range(1, 20000)]
    public int CanvasHeight { get; init; } = 680;

    [Required, MaxLength(20000)]
    public List<PointDto> VenuePoints { get; init; } = [];

    [Required, MaxLength(5000)]
    public List<PlacedItemDto> Items { get; init; } = [];
}

public record LayoutSummaryDto(Guid Id, string Name, DateTimeOffset UpdatedAt);

public record LayoutDto(
    Guid Id,
    string Name,
    int CanvasWidth,
    int CanvasHeight,
    List<PointDto> VenuePoints,
    List<PlacedItemDto> Items,
    DateTimeOffset CreatedAt,
    DateTimeOffset UpdatedAt);
