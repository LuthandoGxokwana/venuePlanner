using System;
using System.Collections.Generic;

namespace VenuePlanner.Models;

public partial class LayoutItem
{
    public long Id { get; set; }

    public Guid LayoutId { get; set; }

    public int SortOrder { get; set; }

    public string ClientId { get; set; } = null!;

    public string ItemType { get; set; } = null!;

    public string Shape { get; set; } = null!;

    public double X { get; set; }

    public double Y { get; set; }

    public double Width { get; set; }

    public double Height { get; set; }

    public double Rotation { get; set; }

    public string Color { get; set; } = null!;

    public virtual Layout Layout { get; set; } = null!;
}
