using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using VenuePlanner.Models;

namespace VenuePlanner.Controllers;

[ApiController]
[Route("api/[controller]")]
public class LayoutsController(VenuePlannerContext db) : ControllerBase
{
    /// <summary>Saved layouts, most recently updated first.</summary>
    [HttpGet]
    public async Task<ActionResult<List<LayoutSummaryDto>>> List(CancellationToken ct)
    {
        var rows = await db.Layouts
            .AsNoTracking()
            .OrderByDescending(l => l.UpdatedAt)
            .Select(l => new LayoutSummaryDto(l.Id, l.Name, l.UpdatedAt))
            .ToListAsync(ct);
        return rows;
    }

    [HttpGet("{id:guid}")]
    public async Task<ActionResult<LayoutDto>> Get(Guid id, CancellationToken ct)
    {
        var layout = await db.Layouts
            .AsNoTracking()
            .AsSplitQuery()
            .Include(l => l.LayoutVenuePoints)
            .Include(l => l.LayoutItems)
            .FirstOrDefaultAsync(l => l.Id == id, ct);

        if (layout is null) return NotFound();
        return ToDto(layout);
    }

    [HttpPost]
    public async Task<ActionResult<LayoutDto>> Create([FromBody] SaveLayoutRequest request, CancellationToken ct)
    {
        var now = DateTimeOffset.UtcNow;
        var layout = new Layout
        {
            CreatedAt = now,
            UpdatedAt = now,
        };
        Apply(layout, request);

        db.Layouts.Add(layout);
        await db.SaveChangesAsync(ct);

        return CreatedAtAction(nameof(Get), new { id = layout.Id }, ToDto(layout));
    }

    [HttpPut("{id:guid}")]
    public async Task<ActionResult<LayoutDto>> Update(Guid id, [FromBody] SaveLayoutRequest request, CancellationToken ct)
    {
        // With EnableRetryOnFailure, user-initiated transactions must run inside the execution strategy.
        var strategy = db.Database.CreateExecutionStrategy();

        var result = await strategy.ExecuteAsync(async () =>
        {
            db.ChangeTracker.Clear(); // start clean if the strategy retries

            var layout = await db.Layouts
                .AsSplitQuery()
                .Include(l => l.LayoutVenuePoints)
                .Include(l => l.LayoutItems)
                .FirstOrDefaultAsync(l => l.Id == id, ct);

            if (layout is null) return null;

            await using var tx = await db.Database.BeginTransactionAsync(ct);

            // Replace the children. The old rows are deleted first so the unique (LayoutId, SortOrder)
            // constraints are never violated by the new rows.
            db.LayoutVenuePoints.RemoveRange(layout.LayoutVenuePoints);
            db.LayoutItems.RemoveRange(layout.LayoutItems);
            await db.SaveChangesAsync(ct);

            layout.LayoutVenuePoints.Clear();
            layout.LayoutItems.Clear();
            layout.UpdatedAt = DateTimeOffset.UtcNow;
            Apply(layout, request);

            await db.SaveChangesAsync(ct);
            await tx.CommitAsync(ct);

            return ToDto(layout);
        });

        if (result is null) return NotFound();
        return result;
    }

    [HttpDelete("{id:guid}")]
    public async Task<IActionResult> Delete(Guid id, CancellationToken ct)
    {
        // Child rows are removed by ON DELETE CASCADE.
        var deleted = await db.Layouts.Where(l => l.Id == id).ExecuteDeleteAsync(ct);
        return deleted == 0 ? NotFound() : NoContent();
    }

    // ---------- mapping ----------

    private static void Apply(Layout layout, SaveLayoutRequest request)
    {
        layout.Name = request.Name.Trim();
        layout.CanvasWidth = request.CanvasWidth;
        layout.CanvasHeight = request.CanvasHeight;

        for (var i = 0; i < request.VenuePoints.Count; i++)
        {
            var p = request.VenuePoints[i];
            layout.LayoutVenuePoints.Add(new LayoutVenuePoint { SortOrder = i, X = p.X, Y = p.Y });
        }

        for (var i = 0; i < request.Items.Count; i++)
        {
            var item = request.Items[i];
            layout.LayoutItems.Add(new LayoutItem
            {
                SortOrder = i, // array order == z-order
                ClientId = item.Id,
                ItemType = item.Type,
                Shape = item.Shape,
                X = item.X,
                Y = item.Y,
                Width = item.Width,
                Height = item.Height,
                Rotation = ((item.Rotation % 360) + 360) % 360,
                Color = item.Color,
            });
        }
    }

    private static LayoutDto ToDto(Layout l) => new(
        l.Id,
        l.Name,
        l.CanvasWidth,
        l.CanvasHeight,
        l.LayoutVenuePoints.OrderBy(p => p.SortOrder).Select(p => new PointDto(p.X, p.Y)).ToList(),
        l.LayoutItems.OrderBy(i => i.SortOrder)
            .Select(i => new PlacedItemDto(i.ClientId, i.ItemType, i.X, i.Y, i.Width, i.Height, i.Rotation, i.Color, i.Shape))
            .ToList(),
        l.CreatedAt,
        l.UpdatedAt);
}
