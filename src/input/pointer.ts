import type { Point } from '../sim/fixed';
import type { MatchRenderer } from '../render/match';

interface GestureHandlers {
  tap(point: Point): void;
  hover(point: Point): void;
  box(start: Point, end: Point): void;
  alternate(point: Point): void;
  selectionMode(): boolean;
}

export function attachPointer(renderer: MatchRenderer, handlers: GestureHandlers, box: HTMLElement): () => void {
  const canvas = renderer.canvas;
  const abort = new AbortController();
  const { signal } = abort;
  const pointers = new Map<number, Point>();
  let origin: Point | undefined;
  let dragged = false;
  let multi = false;
  let panning = false;

  function local(event: PointerEvent): Point {
    const rect = canvas.getBoundingClientRect();
    return { x: event.clientX - rect.left, y: event.clientY - rect.top };
  }
  function draw(from: Point, to: Point): void {
    box.hidden = false;
    box.style.left = `${Math.min(from.x, to.x)}px`;
    box.style.top = `${Math.min(from.y, to.y)}px`;
    box.style.width = `${Math.abs(from.x - to.x)}px`;
    box.style.height = `${Math.abs(from.y - to.y)}px`;
  }
  canvas.addEventListener('pointerdown', event => {
    if (event.button === 2) return;
    canvas.setPointerCapture(event.pointerId);
    const point = local(event);
    pointers.set(event.pointerId, point);
    if (pointers.size === 1) {
      origin = point;
      dragged = false;
      multi = false;
      panning = event.button === 1 || event.altKey;
    } else {
      multi = true;
      box.hidden = true;
    }
  }, { signal });
  canvas.addEventListener('pointermove', event => {
    const point = local(event);
    handlers.hover(point);
    const last = pointers.get(event.pointerId);
    if (!last || !origin) return;
    const dx = point.x - last.x;
    const dy = point.y - last.y;
    if (Math.hypot(point.x - origin.x, point.y - origin.y) > 7) dragged = true;
    if (pointers.size === 2) {
      const other = [...pointers].find(([id]) => id !== event.pointerId)?.[1];
      if (other) {
        const before = { x: last.x - other.x, y: last.y - other.y };
        const after = { x: point.x - other.x, y: point.y - other.y };
        const distance = Math.hypot(after.x, after.y);
        renderer.pan(dx / 2, dy / 2);
        if (distance > 10) renderer.zoom(Math.max(0.85, Math.min(1.15, Math.hypot(before.x, before.y) / distance)));
        renderer.rotate(Math.atan2(after.y, after.x) - Math.atan2(before.y, before.x));
      }
    } else if (!multi && dragged) {
      if (panning || !handlers.selectionMode()) renderer.pan(dx, dy);
      else draw(origin, point);
    }
    pointers.set(event.pointerId, point);
  }, { signal });
  canvas.addEventListener('pointerup', event => {
    if (!pointers.has(event.pointerId)) return;
    const point = local(event);
    pointers.delete(event.pointerId);
    box.hidden = true;
    if (!multi && !dragged && !panning) handlers.tap(point);
    else if (!multi && dragged && !panning && origin && handlers.selectionMode()) handlers.box(origin, point);
    if (pointers.size === 0) origin = undefined;
  }, { signal });
  canvas.addEventListener('pointercancel', event => {
    pointers.delete(event.pointerId);
    origin = undefined;
    box.hidden = true;
  }, { signal });
  canvas.addEventListener('contextmenu', event => {
    event.preventDefault();
    handlers.alternate(local(event));
  }, { signal });
  canvas.addEventListener('wheel', event => {
    event.preventDefault();
    renderer.zoom(event.deltaY > 0 ? 1.13 : 0.885);
  }, { passive: false, signal });
  return () => abort.abort();
}
