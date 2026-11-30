/**
 * Depth-Trace Kinetic Timeline & Reveal controller.
 * Queries all `[data-timeline-section]` elements generically (e.g. `#experience`
 * and `#volunteering`) without hardcoded single-section assumptions.
 * - Updates `--timeline-progress` (0..1) on each `[data-timeline-track]` via a
 *   single rAF-coalesced passive scroll + resize listener.
 * - Ignites milestone nodes (`.is-ignited`) and settles cards (`.is-visible`)
 *   on `[data-timeline-item]` elements via IntersectionObserver.
 * - Zero-JS safe: cards stay visible by default until `.will-reveal` is enabled.
 */

export function initExperienceTimeline(): () => void {
  const sections = Array.from(
    document.querySelectorAll<HTMLElement>("[data-timeline-section]")
  );
  if (sections.length === 0) {
    return () => {};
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
    return () => {};
  }

  // Enable progressive scroll reveal only when JS is active and motion is allowed
  for (const section of sections) {
    section.classList.add("will-reveal");
  }

  let rafId: number | null = null;
  let destroyed = false;

  const updateProgress = () => {
    rafId = null;
    if (destroyed) return;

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

  const scheduleProgressUpdate = () => {
    if (destroyed || rafId !== null) return;
    rafId = window.requestAnimationFrame(updateProgress);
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
  } else {
    for (const item of items) {
      item.classList.add("is-ignited", "is-visible");
    }
  }

  const handleReducedMotionChange = (event: MediaQueryListEvent) => {
    if (event.matches) {
      observer?.disconnect();
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
        rafId = null;
      }
      revealAllImmediately();
    }
  };

  if (tracks.length > 0) {
    window.addEventListener("scroll", scheduleProgressUpdate, { passive: true });
    window.addEventListener("resize", scheduleProgressUpdate, { passive: true });
    scheduleProgressUpdate();
  }
  reducedMotionQuery.addEventListener("change", handleReducedMotionChange);

  return () => {
    destroyed = true;
    if (rafId !== null) {
      window.cancelAnimationFrame(rafId);
      rafId = null;
    }
    observer?.disconnect();
    observer = null;
    if (tracks.length > 0) {
      window.removeEventListener("scroll", scheduleProgressUpdate);
      window.removeEventListener("resize", scheduleProgressUpdate);
    }
    reducedMotionQuery.removeEventListener("change", handleReducedMotionChange);
  };
}
