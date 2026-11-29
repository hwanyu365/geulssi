import type { Point, Stroke } from './cells';

export class StrokeTracker {
  private id: number | null = null;
  current: Stroke | null = null;

  down(id: number, p: Point): boolean {
    if (this.id !== null) return false;
    this.id = id;
    this.current = [p];
    return true;
  }

  move(id: number, p: Point): boolean {
    if (id !== this.id || !this.current) return false;
    this.current.push(p);
    return true;
  }

  up(id: number): Stroke | null {
    if (id !== this.id) return null;
    const stroke = this.current;
    this.id = null;
    this.current = null;
    return stroke;
  }
}
