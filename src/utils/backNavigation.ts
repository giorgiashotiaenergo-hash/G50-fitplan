import { useEffect, useRef } from 'react';

type BackHandler = () => boolean;

const backHandlerStack: Array<{ id: number; handler: BackHandler }> = [];
let nextHandlerId = 1;

/**
 * Registers a LIFO back-navigation handler.
 * Returning `true` consumes the back event so lower layers are not triggered.
 */
export function registerBackHandler(handler: BackHandler): () => void {
  const id = nextHandlerId++;
  backHandlerStack.push({ id, handler });
  return () => {
    const idx = backHandlerStack.findIndex((entry) => entry.id === id);
    if (idx !== -1) {
      backHandlerStack.splice(idx, 1);
    }
  };
}

/**
 * Executes handlers from newest (topmost modal/overlay) to oldest.
 * Returns true if any handler consumed the event.
 */
export function triggerBackNavigation(): boolean {
  if (typeof document !== 'undefined' && document.fullscreenElement) {
    void document.exitFullscreen().catch(() => {});
    return true;
  }

  for (let i = backHandlerStack.length - 1; i >= 0; i--) {
    const entry = backHandlerStack[i];
    if (!entry) continue;
    try {
      if (entry.handler()) {
        return true;
      }
    } catch (err) {
      console.error('Back handler error:', err);
    }
  }
  return false;
}

/**
 * React hook that keeps a back-navigation handler active while `enabled` is true.
 */
export function useBackHandler(enabled: boolean, handler: BackHandler): void {
  const handlerRef = useRef<BackHandler>(handler);
  handlerRef.current = handler;

  useEffect(() => {
    if (!enabled) return;
    return registerBackHandler(() => handlerRef.current());
  }, [enabled]);
}
