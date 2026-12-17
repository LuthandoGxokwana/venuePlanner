using System;
using System.Collections.Generic;
using Microsoft.EntityFrameworkCore;

namespace VenuePlanner.Models;

public partial class VenuePlannerContext : DbContext
{
    public VenuePlannerContext()
    {
    }

    public VenuePlannerContext(DbContextOptions<VenuePlannerContext> options)
        : base(options)
    {
    }

    public virtual DbSet<Layout> Layouts { get; set; }

    public virtual DbSet<LayoutItem> LayoutItems { get; set; }

    public virtual DbSet<LayoutVenuePoint> LayoutVenuePoints { get; set; }

    protected override void OnConfiguring(DbContextOptionsBuilder optionsBuilder)
#warning To protect potentially sensitive information in your connection string, you should move it out of source code. You can avoid scaffolding the connection string by using the Name= syntax to read it from configuration - see https://go.microsoft.com/fwlink/?linkid=2131148. For more guidance on storing connection strings, see https://go.microsoft.com/fwlink/?LinkId=723263.
        => optionsBuilder.UseSqlServer("Data Source=(localdb)\\MSSQLLocalDB;Database=VenuePlanner;Integrated Security=True;Connect Timeout=30;Encrypt=True;Trust Server Certificate=False;Application Intent=ReadWrite;Multi Subnet Failover=False;Command Timeout=30");

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        modelBuilder.Entity<Layout>(entity =>
        {
            entity.HasIndex(e => e.UpdatedAt, "IX_Layouts_UpdatedAt").IsDescending();

            entity.Property(e => e.Id).HasDefaultValueSql("(newsequentialid())", "DF_Layouts_Id");
            entity.Property(e => e.CanvasHeight).HasDefaultValue(680, "DF_Layouts_CanvasHeight");
            entity.Property(e => e.CanvasWidth).HasDefaultValue(1200, "DF_Layouts_CanvasWidth");
            entity.Property(e => e.CreatedAt).HasDefaultValueSql("(sysdatetimeoffset())", "DF_Layouts_CreatedAt");
            entity.Property(e => e.Name).HasMaxLength(200);
            entity.Property(e => e.UpdatedAt).HasDefaultValueSql("(sysdatetimeoffset())", "DF_Layouts_UpdatedAt");
        });

        modelBuilder.Entity<LayoutItem>(entity =>
        {
            entity.HasIndex(e => new { e.LayoutId, e.SortOrder }, "UQ_LayoutItems_Layout_SortOrder").IsUnique();

            entity.Property(e => e.ClientId).HasMaxLength(64);
            entity.Property(e => e.Color)
                .HasMaxLength(20)
                .IsUnicode(false);
            entity.Property(e => e.ItemType)
                .HasMaxLength(10)
                .IsUnicode(false);
            entity.Property(e => e.Shape)
                .HasMaxLength(10)
                .IsUnicode(false);

            entity.HasOne(d => d.Layout).WithMany(p => p.LayoutItems)
                .HasForeignKey(d => d.LayoutId)
                .HasConstraintName("FK_LayoutItems_Layouts");
        });

        modelBuilder.Entity<LayoutVenuePoint>(entity =>
        {
            entity.HasKey(e => new { e.LayoutId, e.SortOrder });

            entity.HasOne(d => d.Layout).WithMany(p => p.LayoutVenuePoints)
                .HasForeignKey(d => d.LayoutId)
                .HasConstraintName("FK_LayoutVenuePoints_Layouts");
        });

        OnModelCreatingPartial(modelBuilder);
    }

    partial void OnModelCreatingPartial(ModelBuilder modelBuilder);
}
