import { createSingletonLifecycle } from "./lifecycle";

const RESIZE_DEBOUNCE_MS = 150;

const lifecycle = createSingletonLifecycle();

/**
 * Depth-Trace Kinetic Timeline & Reveal controller.
 * Queries all `[data-timeline-section]` elements generically (e.g. `#experience`
 * and `#volunteering`) without hardcoded single-section assumptions.
 * - Updates `--timeline-progress` (0..1) on each `[data-timeline-track]` via a
 *   single rAF-coalesced passive scroll + debounced resize listener.
 * - Ignites milestone nodes (`.is-ignited`) and settles cards (`.is-visible`)
 *   on `[data-timeline-item]` elements via IntersectionObserver.
 * - Zero-JS safe: cards stay visible by default until `.will-reveal` is enabled.
 */
export function initExperienceTimeline(): () => void {
  if (typeof window === "undefined") {
    return () => {};
  }

  const life = lifecycle.begin();
  const { signal } = life;

  const sections = Array.from(
    document.querySelectorAll<HTMLElement>("[data-timeline-section]")
  );
  if (sections.length === 0) {
    life.dispose();
    return life.dispose;
  }

  const tracks: HTMLElement[] = [];
  const items: HTMLElement[] = [];

  for (const section of sections) {
    tracks.push(
      ...Array.from(section.querySelectorAll<HTMLElement>("[data-timeline-track]"))
    );
    items.push(
      ...Array.from(section.querySelectorAll<HTMLElement>("[data-timeline-item]"))
    );
  }

  const reducedMotionQuery = window.matchMedia(
    "(prefers-reduced-motion: reduce)"
  );

  const revealAllImmediately = () => {
    for (const section of sections) {
      section.classList.remove("will-reveal");
    }
    for (const track of tracks) {
      track.style.setProperty("--timeline-progress", "1");
    }
    for (const item of items) {
      item.classList.add("is-ignited", "is-visible");
    }
  };

  if (reducedMotionQuery.matches) {
    revealAllImmediately();
    life.dispose();
    return life.dispose;
  }

  // Enable progressive scroll reveal only when JS is active and motion is allowed
  for (const section of sections) {
    section.classList.add("will-reveal");
  }

  let rafId: number | null = null;
  let resizeTimerId: number | null = null;

  const cancelRaf = (): void => {
    if (rafId !== null) {
      window.cancelAnimationFrame(rafId);
      rafId = null;
    }
  };

  const updateProgress = (): void => {
    rafId = null;
    if (life.isDisposed() || document.hidden || reducedMotionQuery.matches) return;

    const vh = window.innerHeight || document.documentElement.clientHeight || 800;
    const triggerY = vh * 0.78;

    for (const track of tracks) {
      const rect = track.getBoundingClientRect();
      const raw = (triggerY - rect.top) / Math.max(rect.height, 1);
      const clamped = Math.max(0, Math.min(1, raw));
      const prev = Number.parseFloat(
        track.style.getPropertyValue("--timeline-progress") || "-1"
      );
      if (Math.abs(clamped - prev) > 0.001) {
        track.style.setProperty("--timeline-progress", clamped.toFixed(4));
      }
    }
  };

  const scheduleProgressUpdate = (): void => {
    if (life.isDisposed() || document.hidden || reducedMotionQuery.matches || rafId !== null) {
      return;
    }
    rafId = window.requestAnimationFrame(updateProgress);
  };

  const onResize = (): void => {
    if (life.isDisposed() || document.hidden || reducedMotionQuery.matches) return;
    life.clearTimeout(resizeTimerId);
    resizeTimerId = life.setTimeout(() => {
      resizeTimerId = null;
      scheduleProgressUpdate();
    }, RESIZE_DEBOUNCE_MS);
  };

  const onVisibilityChange = (): void => {
    if (document.hidden) {
      cancelRaf();
      life.clearTimeout(resizeTimerId);
      resizeTimerId = null;
      return;
    }
    if (tracks.length > 0 && !reducedMotionQuery.matches) {
      scheduleProgressUpdate();
    }
  };

  let observer: IntersectionObserver | null = null;

  if ("IntersectionObserver" in window) {
    observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            const target = entry.target as HTMLElement;
            target.classList.add("is-ignited", "is-visible");
            observer?.unobserve(target);
          }
        }
      },
      {
        root: null,
        rootMargin: "0px 0px -12% 0px",
        threshold: 0.12,
      }
    );

    for (const item of items) {
      observer.observe(item);
    }
    life.observe(observer);
  } else {
    for (const item of items) {
      item.classList.add("is-ignited", "is-visible");
    }
  }

  const handleReducedMotionChange = (event: MediaQueryListEvent): void => {
    if (event.matches) {
      observer?.disconnect();
      observer = null;
      cancelRaf();
      life.clearTimeout(resizeTimerId);
      resizeTimerId = null;
      revealAllImmediately();
    }
  };

  if (tracks.length > 0) {
    window.addEventListener("scroll", scheduleProgressUpdate, { signal, passive: true });
    window.addEventListener("resize", onResize, { signal, passive: true });
    document.addEventListener("visibilitychange", onVisibilityChange, {
      signal,
      passive: true,
    });
    scheduleProgressUpdate();
  }
  reducedMotionQuery.addEventListener("change", handleReducedMotionChange, {
    signal,
    passive: true,
  });

  life.onCleanup(() => {
    cancelRaf();
    resizeTimerId = null;
    observer = null;
    sections.length = 0;
    tracks.length = 0;
    items.length = 0;
  });

  return life.dispose;
}
