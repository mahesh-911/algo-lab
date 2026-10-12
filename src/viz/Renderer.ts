/** Swappable renderers: ArrayRenderer today, GraphRenderer / DPTableRenderer later. */
export interface Renderer<F> {
  draw(g: CanvasRenderingContext2D, width: number, height: number, frame: F): void;
}
