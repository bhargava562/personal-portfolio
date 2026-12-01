import { createSingletonLifecycle } from "./lifecycle";

const MAX_TILT_DEG = 6;

const lifecycle = createSingletonLifecycle();

/**
 * Initializes rAF-throttled 3D pointer tilt and spotlight tracking
 * for `.spatial-card[data-tilt]` elements on fine-pointer devices.
 */
export function initSpatialEffects(): () => void {
  if (typeof window === "undefined") {
    return () => {};
  }

  const life = lifecycle.begin();
  const { signal } = life;

  const pointerFineQuery = window.matchMedia("(hover: hover) and (pointer: fine)");
  const reducedMotionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");

  if (!pointerFineQuery.matches || reducedMotionQuery.matches) {
    life.dispose();
    return life.dispose;
  }

  const cards = Array.from(
    document.querySelectorAll<HTMLElement>(".spatial-card[data-tilt]")
  );

  if (cards.length === 0) {
    life.dispose();
    return life.dispose;
  }

  const resetCallbacks: Array<() => void> = [];

  for (const card of cards) {
    let rafId: number | null = null;
    let pendingX = 0;
    let pendingY = 0;
    const restRx = card.dataset.restRx ?? "0deg";
    const restRy = card.dataset.restRy ?? "0deg";

    const cancelPendingRaf = (): void => {
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
        rafId = null;
      }
    };

    const resetCard = (): void => {
      cancelPendingRaf();
      card.style.setProperty("--rx", restRx);
      card.style.setProperty("--ry", restRy);
      card.style.setProperty("--mx", "50%");
      card.style.setProperty("--my", "50%");
    };

    resetCard();
    resetCallbacks.push(resetCard);

    const applyTransform = (): void => {
      rafId = null;
      if (life.isDisposed() || document.hidden || reducedMotionQuery.matches) {
        resetCard();
        return;
      }

      const rect = card.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) {
        return;
      }

      const px = Math.min(1, Math.max(0, (pendingX - rect.left) / rect.width));
      const py = Math.min(1, Math.max(0, (pendingY - rect.top) / rect.height));

      const ry = (px - 0.5) * 2 * MAX_TILT_DEG;
      const rx = (0.5 - py) * 2 * MAX_TILT_DEG;

      card.style.setProperty("--rx", `${rx.toFixed(2)}deg`);
      card.style.setProperty("--ry", `${ry.toFixed(2)}deg`);
      card.style.setProperty("--mx", `${(px * 100).toFixed(1)}%`);
      card.style.setProperty("--my", `${(py * 100).toFixed(1)}%`);
    };

    const onPointerMove = (event: PointerEvent): void => {
      if (life.isDisposed() || document.hidden || reducedMotionQuery.matches) {
        return;
      }
      if (event.pointerType && event.pointerType !== "mouse" && event.pointerType !== "pen") {
        return;
      }
      pendingX = event.clientX;
      pendingY = event.clientY;
      if (rafId === null) {
        rafId = window.requestAnimationFrame(applyTransform);
      }
    };

    const onPointerLeave = (): void => {
      resetCard();
    };

    card.addEventListener("pointermove", onPointerMove, { signal, passive: true });
    card.addEventListener("pointerleave", onPointerLeave, { signal, passive: true });
    card.addEventListener("pointercancel", onPointerLeave, { signal, passive: true });
  }

  const resetAllCards = (): void => {
    for (const reset of resetCallbacks) {
      reset();
    }
  };

  const onVisibilityChange = (): void => {
    if (document.hidden) {
      resetAllCards();
    }
  };

  const onEnvironmentChange = (): void => {
    if (!pointerFineQuery.matches || reducedMotionQuery.matches) {
      resetAllCards();
      life.dispose();
    }
  };

  document.addEventListener("visibilitychange", onVisibilityChange, { signal, passive: true });
  pointerFineQuery.addEventListener("change", onEnvironmentChange, { signal, passive: true });
  reducedMotionQuery.addEventListener("change", onEnvironmentChange, { signal, passive: true });

  life.onCleanup(() => {
    resetAllCards();
    resetCallbacks.length = 0;
    cards.length = 0;
  });

  return life.dispose;
}
