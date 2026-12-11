import { KeyboardEvent, PointerEvent, RefObject, useCallback, useEffect, useRef, useState } from "react";

interface Point {
  x: number;
  y: number;
}

interface DragStart {
  pointerId: number;
  client: Point;
  offset: Point;
  rect: DOMRect;
}

const clampPosition = (value: number, size: number, min: number, max: number) =>
  Math.min(Math.max(value, min), Math.max(min, max - size));

export function useDraggable(elementRef: RefObject<HTMLElement>, bounds: "parent" | "viewport", enabled = true) {
  const [offset, setOffset] = useState<Point>({ x: 0, y: 0 });
  const offsetRef = useRef(offset);
  const start = useRef<DragStart | null>(null);
  const [dragging, setDragging] = useState(false);

  const updateOffset = useCallback((next: Point) => {
    offsetRef.current = next;
    setOffset(next);
  }, []);

  const getBounds = useCallback(() => {
    const parent = bounds === "parent" ? elementRef.current?.parentElement : null;
    const rect = parent?.getBoundingClientRect();
    return {
      left: (rect?.left ?? 0) + 8,
      top: (rect?.top ?? 0) + 8,
      right: (rect?.right ?? window.innerWidth) - 8,
      bottom: (rect?.bottom ?? window.innerHeight) - 8,
    };
  }, [bounds, elementRef]);

  const moveBy = useCallback((x: number, y: number) => {
    const rect = elementRef.current?.getBoundingClientRect();
    if (!rect || !rect.width || !rect.height) return;
    const area = getBounds();
    const next = {
      x: offsetRef.current.x + clampPosition(rect.left + x, rect.width, area.left, area.right) - rect.left,
      y: offsetRef.current.y + clampPosition(rect.top + y, rect.height, area.top, area.bottom) - rect.top,
    };
    if (Math.abs(next.x - offsetRef.current.x) > 0.5 || Math.abs(next.y - offsetRef.current.y) > 0.5) updateOffset(next);
  }, [elementRef, getBounds, updateOffset]);

  useEffect(() => {
    start.current = null;
    setDragging(false);
    updateOffset({ x: 0, y: 0 });
    if (!enabled) return;
    const element = elementRef.current;
    if (!element) return;
    const keepInBounds = () => moveBy(0, 0);
    const observer = new ResizeObserver(keepInBounds);
    observer.observe(element);
    if (bounds === "parent" && element.parentElement) observer.observe(element.parentElement);
    window.addEventListener("resize", keepInBounds);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", keepInBounds);
    };
  }, [bounds, elementRef, moveBy, enabled, updateOffset]);

  const finishDrag = (event: PointerEvent<HTMLElement>) => {
    if (start.current?.pointerId !== event.pointerId) return;
    start.current = null;
    setDragging(false);
    if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
  };

  return {
    style: { transform: `translate(${offset.x}px, ${offset.y}px)` },
    dragging,
    reset: () => updateOffset({ x: 0, y: 0 }),
    onKeyDown: (event: KeyboardEvent<HTMLElement>) => {
      if (event.target !== event.currentTarget) return;
      const step = event.shiftKey ? 1 : 10;
      const moves: Record<string, Point> = {
        ArrowLeft: { x: -step, y: 0 }, ArrowRight: { x: step, y: 0 },
        ArrowUp: { x: 0, y: -step }, ArrowDown: { x: 0, y: step },
      };
      const move = moves[event.key];
      if (!move) return;
      event.preventDefault();
      event.stopPropagation();
      moveBy(move.x, move.y);
    },
    pointerHandlers: {
      onPointerDown: (event: PointerEvent<HTMLElement>) => {
        if (event.button !== 0 || !event.isPrimary) return;
        const target = event.target instanceof Element ? event.target : null;
        if (target?.closest("button, input, select, textarea, a")) return;
        const rect = elementRef.current?.getBoundingClientRect();
        if (!rect) return;
        event.preventDefault();
        event.currentTarget.focus();
        start.current = {
          pointerId: event.pointerId, client: { x: event.clientX, y: event.clientY },
          offset: offsetRef.current, rect,
        };
        event.currentTarget.setPointerCapture(event.pointerId);
        setDragging(true);
      },
      onPointerMove: (event: PointerEvent<HTMLElement>) => {
        const initial = start.current;
        if (!initial || initial.pointerId !== event.pointerId) return;
        const area = getBounds();
        updateOffset({
          x: initial.offset.x + clampPosition(initial.rect.left + event.clientX - initial.client.x, initial.rect.width, area.left, area.right) - initial.rect.left,
          y: initial.offset.y + clampPosition(initial.rect.top + event.clientY - initial.client.y, initial.rect.height, area.top, area.bottom) - initial.rect.top,
        });
      },
      onPointerUp: finishDrag,
      onPointerCancel: finishDrag,
      onLostPointerCapture: finishDrag,
    },
  };
}
