const LERP_EASE = 0.18;
const SNAP_THRESHOLD = 0.1;

const INTERACTIVE_SELECTOR =
  'a, button, [role="button"], .orbit-badge, [data-cursor="interactive"]';
const INPUT_SELECTOR = 'input, textarea, select, [contenteditable]';

function isIntroDismissed(): boolean {
  if (document.documentElement.classList.contains("intro-seen")) {
    return true;
  }
  const introEl = document.getElementById("iceberg-intro");
  if (!introEl) {
    return true;
  }
  return introEl.classList.contains("is-dismissed");
}

/**
 * Initializes the lightweight custom cursor follower (`#custom-cursor`)
 * on fine-pointer devices without hiding the native OS cursor.
 */
export function initCustomCursor(): () => void {
  if (typeof window === "undefined") {
    return () => {};
  }

  const cursorEl = document.getElementById("custom-cursor");
  if (!cursorEl) {
    return () => {};
  }

  const pointerFineQuery = window.matchMedia("(hover: hover) and (pointer: fine)");
  const reducedMotionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");

  if (!pointerFineQuery.matches || reducedMotionQuery.matches) {
    return () => {};
  }

  let cleanedUp = false;
  let rafId: number | null = null;
  let introObserver: MutationObserver | null = null;

  let introReady = isIntroDismissed();
  let hasPointerPos = false;
  let targetX = 0;
  let targetY = 0;
  let currentX = 0;
  let currentY = 0;

  const stopRaf = (): void => {
    if (rafId !== null) {
      window.cancelAnimationFrame(rafId);
      rafId = null;
    }
  };

  const hideCursor = (): void => {
    cursorEl.classList.remove("is-visible", "is-interactive", "is-pressed");
  };

  const tick = (): void => {
    rafId = null;
    if (cleanedUp || document.hidden || !introReady || !hasPointerPos) {
      return;
    }

    const dx = targetX - currentX;
    const dy = targetY - currentY;

    if (Math.abs(dx) < SNAP_THRESHOLD && Math.abs(dy) < SNAP_THRESHOLD) {
      currentX = targetX;
      currentY = targetY;
      cursorEl.style.transform = `translate3d(${currentX.toFixed(2)}px, ${currentY.toFixed(2)}px, 0)`;
      return;
    }

    currentX += dx * LERP_EASE;
    currentY += dy * LERP_EASE;
    cursorEl.style.transform = `translate3d(${currentX.toFixed(2)}px, ${currentY.toFixed(2)}px, 0)`;

    rafId = window.requestAnimationFrame(tick);
  };

  const ensureRaf = (): void => {
    if (cleanedUp || rafId !== null || document.hidden || !introReady || !hasPointerPos) {
      return;
    }
    rafId = window.requestAnimationFrame(tick);
  };

  const onPointerMove = (event: PointerEvent): void => {
    if (cleanedUp) return;
    if (event.pointerType && event.pointerType !== "mouse" && event.pointerType !== "pen") {
      return;
    }

    targetX = event.clientX;
    targetY = event.clientY;

    if (!hasPointerPos) {
      currentX = targetX;
      currentY = targetY;
      hasPointerPos = true;
      cursorEl.style.transform = `translate3d(${currentX.toFixed(2)}px, ${currentY.toFixed(2)}px, 0)`;
    }

    if (!introReady) {
      hideCursor();
      return;
    }

    const target = event.target instanceof Element ? event.target : null;
    if (target && target.closest(INPUT_SELECTOR)) {
      cursorEl.classList.remove("is-visible", "is-interactive");
      return;
    }

    cursorEl.classList.add("is-visible");
    if (target && target.closest(INTERACTIVE_SELECTOR)) {
      cursorEl.classList.add("is-interactive");
    } else {
      cursorEl.classList.remove("is-interactive");
    }

    ensureRaf();
  };

  const onMouseDown = (): void => {
    if (cleanedUp || !introReady) return;
    cursorEl.classList.add("is-pressed");
  };

  const onMouseUp = (): void => {
    if (cleanedUp) return;
    cursorEl.classList.remove("is-pressed");
  };

  const onPointerOut = (): void => {
    hideCursor();
    stopRaf();
  };

  const onVisibilityChange = (): void => {
    if (document.hidden) {
      stopRaf();
    } else if (introReady && hasPointerPos) {
      ensureRaf();
    }
  };

  const cleanup = (): void => {
    if (cleanedUp) return;
    cleanedUp = true;

    stopRaf();
    hideCursor();

    if (introObserver) {
      introObserver.disconnect();
      introObserver = null;
    }

    document.removeEventListener("pointermove", onPointerMove);
    document.removeEventListener("mousedown", onMouseDown);
    document.removeEventListener("mouseup", onMouseUp);
    document.documentElement.removeEventListener("mouseleave", onPointerOut);
    window.removeEventListener("blur", onPointerOut);
    document.removeEventListener("visibilitychange", onVisibilityChange);
    pointerFineQuery.removeEventListener("change", onEnvironmentChange);
    reducedMotionQuery.removeEventListener("change", onEnvironmentChange);
  };

  const onEnvironmentChange = (): void => {
    if (!pointerFineQuery.matches || reducedMotionQuery.matches) {
      cleanup();
    }
  };

  if (!introReady) {
    hideCursor();
    const introEl = document.getElementById("iceberg-intro");
    if (introEl && typeof MutationObserver !== "undefined") {
      introObserver = new MutationObserver(() => {
        if (isIntroDismissed()) {
          introReady = true;
          introObserver?.disconnect();
          introObserver = null;
          if (hasPointerPos) {
            cursorEl.classList.add("is-visible");
            ensureRaf();
          }
        }
      });
      introObserver.observe(introEl, { attributes: true, attributeFilter: ["class"] });
    }
  }

  document.addEventListener("pointermove", onPointerMove, { passive: true });
  document.addEventListener("mousedown", onMouseDown, { passive: true });
  document.addEventListener("mouseup", onMouseUp, { passive: true });
  document.documentElement.addEventListener("mouseleave", onPointerOut);
  window.addEventListener("blur", onPointerOut);
  document.addEventListener("visibilitychange", onVisibilityChange);
  pointerFineQuery.addEventListener("change", onEnvironmentChange);
  reducedMotionQuery.addEventListener("change", onEnvironmentChange);

  return cleanup;
}
