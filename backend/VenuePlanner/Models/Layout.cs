using System;
using System.Collections.Generic;

namespace VenuePlanner.Models;

public partial class Layout
{
    public Guid Id { get; set; }

    public string Name { get; set; } = null!;

    public int CanvasWidth { get; set; }

    public int CanvasHeight { get; set; }

    public DateTimeOffset CreatedAt { get; set; }

    public DateTimeOffset UpdatedAt { get; set; }

    public virtual ICollection<LayoutItem> LayoutItems { get; set; } = new List<LayoutItem>();

    public virtual ICollection<LayoutVenuePoint> LayoutVenuePoints { get; set; } = new List<LayoutVenuePoint>();
}
