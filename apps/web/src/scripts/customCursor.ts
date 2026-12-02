import { createSingletonLifecycle } from "./lifecycle";

const LERP_EASE = 0.22;
const SNAP_THRESHOLD = 0.2;

const INTERACTIVE_SELECTOR =
  'a, button, [role="button"], .orbit-item, .orbit-badge, [data-cursor="interactive"]';
const INPUT_SELECTOR = "input, textarea, select, [contenteditable]";

const lifecycle = createSingletonLifecycle();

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

  const life = lifecycle.begin();
  const { signal } = life;

  const cursorEl = document.getElementById("custom-cursor");
  const ringEl = cursorEl?.querySelector<HTMLElement>(".cursor-ring");
  if (!cursorEl || !ringEl) {
    life.dispose();
    return life.dispose;
  }

  const pointerFineQuery = window.matchMedia("(hover: hover) and (pointer: fine)");
  const reducedMotionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");

  if (!pointerFineQuery.matches || reducedMotionQuery.matches) {
    life.dispose();
    return life.dispose;
  }

  let rafId: number | null = null;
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

  const canAnimate = (): boolean =>
    !life.isDisposed() &&
    !document.hidden &&
    introReady &&
    hasPointerPos &&
    pointerFineQuery.matches &&
    !reducedMotionQuery.matches;

  const tick = (): void => {
    rafId = null;
    if (!canAnimate()) {
      return;
    }

    const dx = targetX - currentX;
    const dy = targetY - currentY;

    if (Math.hypot(dx, dy) < SNAP_THRESHOLD) {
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
    if (rafId !== null || !canAnimate()) {
      return;
    }
    rafId = window.requestAnimationFrame(tick);
  };

  const onPointerMove = (event: PointerEvent): void => {
    if (life.isDisposed()) return;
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

  const onPointerDown = (): void => {
    if (life.isDisposed() || !introReady) return;
    cursorEl.classList.add("is-pressed");
  };

  const onPointerUp = (): void => {
    if (life.isDisposed()) return;
    cursorEl.classList.remove("is-pressed");
  };

  const onPointerOut = (): void => {
    hideCursor();
    stopRaf();
  };

  const onVisibilityChange = (): void => {
    if (document.hidden) {
      stopRaf();
    } else if (canAnimate()) {
      ensureRaf();
    }
  };

  const onEnvironmentChange = (): void => {
    if (!pointerFineQuery.matches || reducedMotionQuery.matches) {
      life.dispose();
    }
  };

  life.onCleanup(() => {
    stopRaf();
    hideCursor();
  });

  if (!introReady) {
    hideCursor();
    const introEl = document.getElementById("iceberg-intro");
    if (introEl && typeof MutationObserver !== "undefined") {
      const introObserver = new MutationObserver(() => {
        if (isIntroDismissed()) {
          introReady = true;
          introObserver.disconnect();
          if (hasPointerPos && !document.hidden) {
            cursorEl.classList.add("is-visible");
            ensureRaf();
          }
        }
      });
      introObserver.observe(introEl, { attributes: true, attributeFilter: ["class"] });
      life.observe(introObserver);
    }
  }

  document.addEventListener("pointermove", onPointerMove, { signal, passive: true });
  document.addEventListener("pointerdown", onPointerDown, { signal, passive: true });
  document.addEventListener("pointerup", onPointerUp, { signal, passive: true });
  document.documentElement.addEventListener("pointerleave", onPointerOut, { signal, passive: true });
  window.addEventListener("blur", onPointerOut, { signal, passive: true });
  document.addEventListener("visibilitychange", onVisibilityChange, { signal, passive: true });
  pointerFineQuery.addEventListener("change", onEnvironmentChange, { signal, passive: true });
  reducedMotionQuery.addEventListener("change", onEnvironmentChange, { signal, passive: true });

  return life.dispose;
}
