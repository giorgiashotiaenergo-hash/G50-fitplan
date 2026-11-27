import React, { useState, useRef, useEffect, useCallback } from 'react';

interface UseDragReorderOptions {
  itemCount: number;
  orientation?: 'vertical' | 'horizontal';
  activationDistance?: number;
  onReorder: (fromIndex: number, toIndex: number) => void;
}

export function useDragReorder({
  itemCount,
  orientation = 'vertical',
  activationDistance = 5,
  onReorder,
}: UseDragReorderOptions) {
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [hoverIndex, setHoverIndex] = useState<number | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const itemRefs = useRef<(HTMLElement | null)[]>([]);
  const sessionRef = useRef<{
    active: boolean;
    fromIndex: number;
    hoverIndex: number;
    startX: number;
    startY: number;
    didActivate: boolean;
  } | null>(null);

  const suppressClickUntilRef = useRef<number>(0);
  const onReorderRef = useRef(onReorder);
  onReorderRef.current = onReorder;

  const registerItemRef = useCallback(
    (index: number) => (el: HTMLElement | null) => {
      itemRefs.current[index] = el;
    },
    []
  );

  const computeTargetIndex = useCallback(
    (clientX: number, clientY: number, fromIndex: number): number => {
      let closestIdx = fromIndex;
      let minDist = Infinity;

      for (let i = 0; i < itemCount; i++) {
        const el = itemRefs.current[i];
        if (!el) continue;
        const rect = el.getBoundingClientRect();
        const mid =
          orientation === 'horizontal'
            ? rect.left + rect.width / 2
            : rect.top + rect.height / 2;
        const coord = orientation === 'horizontal' ? clientX : clientY;
        const dist = Math.abs(coord - mid);
        if (dist < minDist) {
          minDist = dist;
          closestIdx = i;
        }
      }

      return closestIdx;
    },
    [itemCount, orientation]
  );

  useEffect(() => {
    const handlePointerMove = (e: PointerEvent) => {
      const session = sessionRef.current;
      if (!session || !session.active) return;

      const dx = e.clientX - session.startX;
      const dy = e.clientY - session.startY;
      const distance = Math.hypot(dx, dy);

      if (!session.didActivate) {
        if (distance < activationDistance) return;
        session.didActivate = true;
        setIsDragging(true);
        setDragIndex(session.fromIndex);
      }

      if (e.cancelable) {
        e.preventDefault();
      }

      const nextHover = computeTargetIndex(e.clientX, e.clientY, session.fromIndex);
      if (nextHover !== session.hoverIndex) {
        session.hoverIndex = nextHover;
        setHoverIndex(nextHover);
      }
    };

    const finishDrag = () => {
      const session = sessionRef.current;
      if (!session || !session.active) return;
      session.active = false;

      if (session.didActivate) {
        suppressClickUntilRef.current = Date.now() + 180;
        if (session.fromIndex !== session.hoverIndex) {
          onReorderRef.current(session.fromIndex, session.hoverIndex);
        }
      }

      sessionRef.current = null;
      setIsDragging(false);
      setDragIndex(null);
      setHoverIndex(null);
    };

    window.addEventListener('pointermove', handlePointerMove, { passive: false });
    window.addEventListener('pointerup', finishDrag);
    window.addEventListener('pointercancel', finishDrag);

    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', finishDrag);
      window.removeEventListener('pointercancel', finishDrag);
    };
  }, [activationDistance, computeTargetIndex]);

  const handlePointerDown = useCallback(
    (index: number) => (e: React.PointerEvent) => {
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      if (itemCount <= 1) return;

      sessionRef.current = {
        active: true,
        fromIndex: index,
        hoverIndex: index,
        startX: e.clientX,
        startY: e.clientY,
        didActivate: false,
      };
      setHoverIndex(index);
    },
    [itemCount]
  );

  const shouldSuppressClick = useCallback(() => {
    return Date.now() < suppressClickUntilRef.current;
  }, []);

  return {
    dragIndex,
    hoverIndex,
    isDragging,
    registerItemRef,
    handlePointerDown,
    shouldSuppressClick,
  };
}
