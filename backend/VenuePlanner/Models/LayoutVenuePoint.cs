using System;
using System.Collections.Generic;

namespace VenuePlanner.Models;

public partial class LayoutVenuePoint
{
    public Guid LayoutId { get; set; }

    public int SortOrder { get; set; }

    public double X { get; set; }

    public double Y { get; set; }

    public virtual Layout Layout { get; set; } = null!;
}
