export interface Point {
  x: number;
  y: number;
}

export type ItemType = 'chair' | 'table';

export interface PlacedItem {
  id: string;
  type: ItemType;
  x: number;
  y: number;
  width: number;
  height: number;
  rotation: number;
  color: string;
  shape: 'circle' | 'square';
}

export interface SavedLayout {
  id: string;
  name: string;
  canvasWidth: number;
  canvasHeight: number;
  venuePoints: Point[];
  items: PlacedItem[];
  createdAt?: string;
  updatedAt?: string;
}

export const CANVAS_W = 1200;
export const CANVAS_H = 680;
