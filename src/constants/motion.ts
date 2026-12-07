import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo } from 'react-native';

/**
 * Shared motion timing tokens for AI Daily Problem Solver.
 * Tuned for calm, responsive, production-grade Android mobile UX.
 */
export const MOTION = {
  pressIn: 100,
  pressOut: 150,
  selection: 190,
  accordion: 220,
  cardEntrance: 260,
  cardStagger: 50,
  exitFade: 150,
  sheetOpen: 260,
  sheetClose: 200,
  sheetSnapBack: 190,
  skeletonPulse: 850,
} as const;

type ReducedMotionListener = (enabled: boolean) => void;

let cachedReducedMotion = false;
let initialized = false;
const listeners = new Set<ReducedMotionListener>();

function initReducedMotionSingleton() {
  if (initialized) return;
  initialized = true;

  AccessibilityInfo.isReduceMotionEnabled()
    .then((enabled) => {
      const next = Boolean(enabled);
      if (next !== cachedReducedMotion) {
        cachedReducedMotion = next;
        listeners.forEach((listener) => listener(next));
      }
    })
    .catch(() => {});

  AccessibilityInfo.addEventListener('reduceMotionChanged', (enabled) => {
    const next = Boolean(enabled);
    if (next !== cachedReducedMotion) {
      cachedReducedMotion = next;
      listeners.forEach((listener) => listener(next));
    }
  });
}

/**
 * Synchronous snapshot of the cached OS Reduce Motion setting.
 * Triggers one-time singleton subscription on first access.
 */
export function getCachedReducedMotion(): boolean {
  initReducedMotionSingleton();
  return cachedReducedMotion;
}

/**
 * Subscribe to the app-wide Reduce Motion singleton without creating
 * duplicate native AccessibilityInfo listeners per component instance.
 */
export function subscribeReducedMotion(listener: ReducedMotionListener): () => void {
  initReducedMotionSingleton();
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/**
 * Reactive hook backed by the single app-wide Reduce Motion subscription.
 */
export function useSharedReducedMotion(): boolean {
  const [reducedMotion, setReducedMotion] = useState<boolean>(() => getCachedReducedMotion());

  useEffect(() => {
    setReducedMotion(getCachedReducedMotion());
    return subscribeReducedMotion(setReducedMotion);
  }, []);

  return reducedMotion;
}

/**
 * Ref-backed Reduce Motion hook for press handlers and callbacks that should
 * read the latest accessibility preference without causing re-renders.
 */
export function useSharedReducedMotionRef(): React.RefObject<boolean> {
  const ref = useRef<boolean>(getCachedReducedMotion());

  useEffect(() => {
    ref.current = getCachedReducedMotion();
    return subscribeReducedMotion((enabled) => {
      ref.current = enabled;
    });
  }, []);

  return ref;
}
