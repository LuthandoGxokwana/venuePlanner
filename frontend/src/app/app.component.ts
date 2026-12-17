import { Component, ElementRef, ViewChild, signal, computed } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { LayoutService } from './layout.service';
import { CANVAS_H, CANVAS_W, ItemType, PlacedItem, Point, SavedLayout } from './models';

interface GeneratorSpec {
  type: ItemType;
  quantity: number;
  width: number;
  height: number;
  color: string;
  shape: 'circle' | 'square';
}

@Component({
  selector: 'app-root',
  imports: [FormsModule],
  templateUrl: './app.component.html',
  styleUrl: './app.component.css',
})
export class App {
  @ViewChild('canvas', { static: true }) canvasRef!: ElementRef<HTMLCanvasElement>;
  @ViewChild('canvasWrap', { static: true }) wrapRef!: ElementRef<HTMLDivElement>;

  readonly canvasW = CANVAS_W;
  readonly canvasH = CANVAS_H;

  // Venue drawing mode
  drawingVenue = signal(false);
  venuePoints = signal<Point[]>([]);

  // Generator form (chairs / tables)
  genType = signal<ItemType>('chair');
  genQuantity = signal<number>(10);
  genWidth = signal<number>(24);
  genHeight = signal<number>(24);
  genColor = signal<string>('#b45309');
  genShape = signal<'circle' | 'square'>('circle');

  // Placed items on canvas
  items = signal<PlacedItem[]>([]);
  selectedId = signal<string | null>(null);
  selected = computed(() => this.items().find((i) => i.id === this.selectedId()) ?? null);

  // Current layout
  layoutId = signal<string | null>(null);
  layoutName = signal<string>('');
  savedLayouts = signal<Pick<SavedLayout, 'id' | 'name' | 'updatedAt'>[]>([]);
  loading = signal(false);
  saving = signal(false);
  message = signal<{ kind: 'ok' | 'err'; text: string } | null>(null);

  private dragId: string | null = null;
  private dragOffset = { x: 0, y: 0 };
  private freehandStroke = false;
  private justDrewFreehand = false;

  constructor(private svc: LayoutService) {
    this.refreshList();
  }

  // ---------- venue drawing ----------

  startDrawingVenue(): void {
    this.drawingVenue.set(true);
    this.venuePoints.set([]);
    this.message.set({ kind: 'ok', text: 'Drag on the canvas to draw your venue in any shape, or click to place corners one by one. Press Finish (or double-click) to close the shape.' });
  }

  finishVenue(): void {
    if (this.venuePoints().length < 3) {
      this.message.set({ kind: 'err', text: 'Place at least 3 points to form the venue outline.' });
      return;
    }
    this.drawingVenue.set(false);
    this.render();
  }

  clearVenue(): void {
    this.venuePoints.set([]);
    this.drawingVenue.set(false);
    this.render();
  }

  // ---------- generating chairs / tables ----------

  generate(): void {
    if (this.venuePoints().length < 3) {
      this.message.set({ kind: 'err', text: 'Draw the venue outline first (Draw venue).' });
      return;
    }
    const spec: GeneratorSpec = {
      type: this.genType(),
      quantity: Math.max(1, Math.min(500, Math.floor(this.genQuantity() || 1))),
      width: Math.max(8, this.genWidth() || 24),
      height: Math.max(8, this.genHeight() || 24),
      color: this.genColor(),
      shape: this.genShape(),
    };

    // Arrange the batch in neat rows inside the venue bounds, offset each batch
    const rows = Math.ceil(Math.sqrt(spec.quantity));
    const cols = Math.ceil(spec.quantity / rows);
    const gapX = spec.width * 1.6;
    const gapY = spec.height * 1.6;
    const bounds = this.boundsOf(this.venuePoints());
    const batchW = cols * gapX;
    const batchH = rows * gapY;
    const startX = Math.max(bounds.minX, (bounds.minX + bounds.maxX) / 2 - batchW / 2) + gapX / 2;
    const startY = Math.max(bounds.minY, (bounds.minY + bounds.maxY) / 2 - batchH / 2) + gapY / 2;

    const batchColor = this.items().length
      ? this.nextBatchColor(spec.color)
      : spec.color;

    const created: PlacedItem[] = [];
    for (let n = 0; n < spec.quantity; n++) {
      const row = Math.floor(n / cols);
      const col = n % cols;
      created.push({
        id: crypto.randomUUID(),
        type: spec.type,
        x: startX + col * gapX,
        y: startY + row * gapY,
        width: spec.width,
        height: spec.height,
        rotation: 0,
        color: batchColor,
        shape: spec.shape,
      });
    }
    this.items.update((prev) => [...prev, ...created]);
    this.render();
  }

  private nextBatchColor(preferred: string): string {
    // Keep each generated batch in its own color so groups are visually distinct
    const palette = ['#b45309', '#0e7490', '#15803d', '#be123c', '#7c3aed', '#a16207', '#1d4ed8', '#9f1239'];
    const used = new Set(this.items().map((i) => i.color));
    if (!used.has(preferred)) return preferred;
    return palette.find((c) => !used.has(c)) ?? preferred;
  }

  clearItems(): void {
    this.items.set([]);
    this.selectedId.set(null);
    this.render();
  }

  deleteSelected(): void {
    if (!this.selectedId()) return;
    this.items.update((prev) => prev.filter((i) => i.id !== this.selectedId()));
    this.selectedId.set(null);
    this.render();
  }

  bringSelectedToFront(): void {
    const id = this.selectedId();
    if (!id) return;
    this.items.update((prev) => {
      const item = prev.find((i) => i.id === id);
      if (!item) return prev;
      return [...prev.filter((i) => i.id !== id), item];
    });
    this.render();
  }

  // ---------- mouse interactions ----------

  private toCanvasCoords(ev: MouseEvent): Point {
    const rect = this.canvasRef.nativeElement.getBoundingClientRect();
    return {
      x: ((ev.clientX - rect.left) / rect.width) * CANVAS_W,
      y: ((ev.clientY - rect.top) / rect.height) * CANVAS_H,
    };
  }

  onCanvasClick(ev: MouseEvent): void {
    if (!this.drawingVenue()) return;
    // A freehand drag ends with a click event - skip that one
    if (this.justDrewFreehand) {
      this.justDrewFreehand = false;
      return;
    }
    const p = this.toCanvasCoords(ev);
    this.venuePoints.update((pts) => [...pts, p]);
    this.render();
  }

  onCanvasDoubleClick(): void {
    if (this.drawingVenue()) this.finishVenue();
  }

  onMouseDown(ev: MouseEvent): void {
    if (this.drawingVenue()) {
      this.freehandStroke = true;
      const p = this.toCanvasCoords(ev);
      this.venuePoints.update((pts) => [...pts, p]);
      this.render();
      return;
    }
    const p = this.toCanvasCoords(ev);
    // topmost first
    const ordered = [...this.items()].reverse();
    for (const item of ordered) {
      if (this.pointInItem(p, item)) {
        this.dragId = item.id;
        this.dragOffset = { x: p.x - item.x, y: p.y - item.y };
        this.selectedId.set(item.id);
        this.render();
        return;
      }
    }
    this.selectedId.set(null);
    this.render();
  }

  onMouseMove(ev: MouseEvent): void {
    if (this.drawingVenue()) {
      if (!this.freehandStroke) return;
      const p = this.toCanvasCoords(ev);
      const pts = this.venuePoints();
      const last = pts[pts.length - 1];
      // only record points far enough apart to keep the shape smooth but light
      if (last && Math.hypot(p.x - last.x, p.y - last.y) < 12) return;
      this.venuePoints.update((all) => [...all, p]);
      this.render();
      return;
    }
    if (!this.dragId) return;
    const p = this.toCanvasCoords(ev);
    this.items.update((prev) =>
      prev.map((i) =>
        i.id === this.dragId
          ? {
              ...i,
              x: this.clamp(p.x - this.dragOffset.x, 0, CANVAS_W),
              y: this.clamp(p.y - this.dragOffset.y, 0, CANVAS_H),
            }
          : i
      )
    );
    this.render();
  }

  onMouseUp(): void {
    if (this.drawingVenue() && this.freehandStroke) {
      this.freehandStroke = false;
      this.justDrewFreehand = true;
      this.render();
      return;
    }
    this.dragId = null;
  }

  rotateSelected(delta: number): void {
    const id = this.selectedId();
    if (!id) return;
    this.items.update((prev) =>
      prev.map((i) => (i.id === id ? { ...i, rotation: (((i.rotation + delta) % 360) + 360) % 360 } : i))
    );
    this.render();
  }

  setRotation(deg: number): void {
    const id = this.selectedId();
    if (!id) return;
    this.items.update((prev) => prev.map((i) => (i.id === id ? { ...i, rotation: deg } : i)));
    this.render();
  }

  private clamp(v: number, min: number, max: number): number {
    return Math.max(min, Math.min(max, v));
  }

  private pointInItem(p: Point, item: PlacedItem): boolean {
    const cx = item.x + item.width / 2;
    const cy = item.y + item.height / 2;
    const dx = p.x - cx;
    const dy = p.y - cy;
    // undo the item's rotation so hit-testing matches what is on screen
    const rad = (-item.rotation * Math.PI) / 180;
    const ux = dx * Math.cos(rad) - dy * Math.sin(rad);
    const uy = dx * Math.sin(rad) + dy * Math.cos(rad);
    if (item.shape === 'circle') {
      const rx = item.width / 2;
      const ry = item.height / 2;
      return (ux * ux) / (rx * rx) + (uy * uy) / (ry * ry) <= 1;
    }
    return Math.abs(ux) <= item.width / 2 && Math.abs(uy) <= item.height / 2;
  }

  private boundsOf(pts: Point[]): { minX: number; minY: number; maxX: number; maxY: number } {
    const xs = pts.map((p) => p.x);
    const ys = pts.map((p) => p.y);
    return { minX: Math.min(...xs), minY: Math.min(...ys), maxX: Math.max(...xs), maxY: Math.max(...ys) };
  }

  // ---------- rendering ----------

  render(): void {
    const canvas = this.canvasRef.nativeElement;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.clearRect(0, 0, CANVAS_W, CANVAS_H);
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

    // grid
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 1;
    for (let x = 0; x <= CANVAS_W; x += 50) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, CANVAS_H);
      ctx.stroke();
    }
    for (let y = 0; y <= CANVAS_H; y += 50) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(CANVAS_W, y);
      ctx.stroke();
    }

    // venue polygon
    const pts = this.venuePoints();
    if (pts.length) {
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      for (const p of pts.slice(1)) ctx.lineTo(p.x, p.y);
      if (!this.drawingVenue() && pts.length > 2) ctx.closePath();
      ctx.fillStyle = 'rgba(13, 148, 136, 0.08)';
      ctx.fill();
      ctx.strokeStyle = '#0d9488';
      ctx.lineWidth = 2.5;
      ctx.stroke();

      for (const p of pts) {
        ctx.beginPath();
        ctx.arc(p.x, p.y, 5, 0, Math.PI * 2);
        ctx.fillStyle = '#0d9488';
        ctx.fill();
      }
    }

    // items
    for (const item of this.items()) {
      this.drawItem(ctx, item);
    }
  }

  private drawItem(ctx: CanvasRenderingContext2D, item: PlacedItem): void {
    ctx.save();
    ctx.translate(item.x + item.width / 2, item.y + item.height / 2);
    ctx.rotate((item.rotation * Math.PI) / 180);
    ctx.fillStyle = item.color;
    ctx.strokeStyle = item.id === this.selectedId() ? '#0f172a' : 'rgba(15,23,42,0.45)';
    ctx.lineWidth = item.id === this.selectedId() ? 3 : 1.2;
    ctx.lineJoin = 'round';

    if (item.type === 'chair') {
      this.drawChair(ctx, item);
    } else {
      this.drawTable(ctx, item);
    }
    ctx.restore();
  }

  // Top-down chair: rounded seat, backrest bar, two front legs
  private drawChair(ctx: CanvasRenderingContext2D, item: PlacedItem): void {
    const w = item.width;
    const h = item.height;
    const r = Math.min(w, h) * 0.22;

    // backrest (top bar)
    ctx.beginPath();
    this.roundedRect(ctx, -w / 2, -h / 2, w, h * 0.28, r);
    ctx.fill();
    ctx.stroke();

    // seat
    ctx.beginPath();
    this.roundedRect(ctx, -w / 2, -h / 2 + h * 0.36, w, h * 0.64, r);
    ctx.fill();
    ctx.stroke();

    // seat cushion detail
    ctx.save();
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    this.roundedRect(ctx, -w / 2 + w * 0.15, -h / 2 + h * 0.46, w * 0.7, h * 0.44, r * 0.6);
    ctx.stroke();
    ctx.restore();
  }

  // Top-down table: round or rectangular top with place settings around it
  private drawTable(ctx: CanvasRenderingContext2D, item: PlacedItem): void {
    const w = item.width;
    const h = item.height;

    if (item.shape === 'circle') {
      // tabletop with subtle rim
      ctx.beginPath();
      ctx.ellipse(0, 0, w / 2, h / 2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // inner circle detail
      ctx.save();
      ctx.strokeStyle = 'rgba(255,255,255,0.5)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.ellipse(0, 0, w * 0.32, h * 0.32, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    } else {
      // tabletop with soft corners
      ctx.beginPath();
      this.roundedRect(ctx, -w / 2, -h / 2, w, h, Math.min(w, h) * 0.12);
      ctx.fill();
      ctx.stroke();

      // inner border detail
      ctx.save();
      ctx.strokeStyle = 'rgba(255,255,255,0.5)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      this.roundedRect(ctx, -w * 0.32, -h * 0.32, w * 0.64, h * 0.64, Math.min(w, h) * 0.08);
      ctx.stroke();
      ctx.restore();
    }
  }

  private roundedRect(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    w: number,
    h: number,
    r: number
  ): void {
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  // ---------- save / load / delete ----------

  async refreshList(): Promise<void> {
    try {
      this.savedLayouts.set(await this.svc.list());
    } catch (e) {
      this.message.set({ kind: 'err', text: 'Could not reach the server to list saved layouts.' });
    }
  }

  async saveLayout(): Promise<void> {
    const name = this.layoutName().trim();
    if (!name) {
      this.message.set({ kind: 'err', text: 'Give your layout a name before saving.' });
      return;
    }
    this.saving.set(true);
    this.message.set(null);
    try {
      const saved = await this.svc.save({
        id: this.layoutId() ?? undefined,
        name,
        canvasWidth: CANVAS_W,
        canvasHeight: CANVAS_H,
        venuePoints: this.venuePoints(),
        items: this.items(),
      });
      this.layoutId.set(saved.id);
      this.message.set({ kind: 'ok', text: `Layout "${name}" saved.` });
      await this.refreshList();
    } catch (e) {
      this.message.set({ kind: 'err', text: 'Saving failed. Please try again.' });
    } finally {
      this.saving.set(false);
    }
  }

  async loadLayout(id: string): Promise<void> {
    this.loading.set(true);
    this.message.set(null);
    try {
      const layout = await this.svc.get(id);
      if (!layout) {
        this.message.set({ kind: 'err', text: 'That layout could not be found.' });
        return;
      }
      this.layoutId.set(layout.id);
      this.layoutName.set(layout.name);
      this.venuePoints.set(layout.venuePoints ?? []);
      this.items.set((layout.items ?? []).map((i, idx) => ({ ...i, id: i.id ?? `${idx}` })));
      this.selectedId.set(null);
      this.drawingVenue.set(false);
      this.render();
      this.message.set({ kind: 'ok', text: `Layout "${layout.name}" loaded.` });
    } catch (e) {
      this.message.set({ kind: 'err', text: 'Loading failed. Please try again.' });
    } finally {
      this.loading.set(false);
    }
  }

  async deleteLayout(id: string): Promise<void> {
    try {
      await this.svc.delete(id);
      if (this.layoutId() === id) this.newLayout();
      await this.refreshList();
    } catch (e) {
      this.message.set({ kind: 'err', text: 'Deleting that layout failed.' });
    }
  }

  newLayout(): void {
    this.layoutId.set(null);
    this.layoutName.set('');
    this.venuePoints.set([]);
    this.items.set([]);
    this.selectedId.set(null);
    this.drawingVenue.set(false);
    this.render();
  }
}
