const MAX_TILT_DEG = 6;

/**
 * Initializes rAF-throttled 3D pointer tilt and spotlight tracking
 * for `.spatial-card[data-tilt]` elements on fine-pointer devices.
 */
export function initSpatialEffects(): () => void {
  if (typeof window === "undefined") {
    return () => {};
  }

  const pointerFineQuery = window.matchMedia("(hover: hover) and (pointer: fine)");
  const reducedMotionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");

  if (!pointerFineQuery.matches || reducedMotionQuery.matches) {
    return () => {};
  }

  const cards = Array.from(
    document.querySelectorAll<HTMLElement>(".spatial-card[data-tilt]")
  );

  if (cards.length === 0) {
    return () => {};
  }

  const cleanups: Array<() => void> = [];

  for (const card of cards) {
    let rafId = 0;
    let pendingX = 0;
    let pendingY = 0;
    const restRx = card.dataset.restRx ?? "0deg";
    const restRy = card.dataset.restRy ?? "0deg";

    const resetCard = () => {
      if (rafId !== 0) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      }
      card.style.setProperty("--rx", restRx);
      card.style.setProperty("--ry", restRy);
      card.style.setProperty("--mx", "50%");
      card.style.setProperty("--my", "50%");
    };

    resetCard();

    const applyTransform = () => {
      rafId = 0;
      if (reducedMotionQuery.matches) {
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

    const onPointerMove = (event: PointerEvent) => {
      if (event.pointerType && event.pointerType !== "mouse" && event.pointerType !== "pen") {
        return;
      }
      pendingX = event.clientX;
      pendingY = event.clientY;
      if (rafId === 0) {
        rafId = window.requestAnimationFrame(applyTransform);
      }
    };

    const onPointerLeave = () => {
      resetCard();
    };

    card.addEventListener("pointermove", onPointerMove, { passive: true });
    card.addEventListener("pointerleave", onPointerLeave);
    card.addEventListener("pointercancel", onPointerLeave);

    cleanups.push(() => {
      resetCard();
      card.removeEventListener("pointermove", onPointerMove);
      card.removeEventListener("pointerleave", onPointerLeave);
      card.removeEventListener("pointercancel", onPointerLeave);
    });
  }

  const onMotionChange = () => {
    if (reducedMotionQuery.matches) {
      for (const card of cards) {
        card.style.setProperty("--rx", "0deg");
        card.style.setProperty("--ry", "0deg");
        card.style.setProperty("--mx", "50%");
        card.style.setProperty("--my", "50%");
      }
    }
  };

  reducedMotionQuery.addEventListener("change", onMotionChange);

  return () => {
    reducedMotionQuery.removeEventListener("change", onMotionChange);
    for (const cleanup of cleanups) {
      cleanup();
    }
  };
}
