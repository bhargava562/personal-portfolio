/**
 * Initializes the horizontal Projects Carousel:
 * - IntersectionObserver (threshold 0.6) active slide tracking
 * - Prev/Next buttons, clickable progress pills, and keyboard navigation
 * - Desktop mouse drag-to-scroll (preserving link, button, and tab clicks)
 * - Accessible role="tablist" / role="tabpanel" case-study switching
 */
export function initProjectsCarousel(): () => void {
  if (typeof window === "undefined") {
    return () => {};
  }

  const root = document.getElementById("projects");
  const track = document.getElementById("projects-track");
  if (!root || !track) {
    return () => {};
  }

  const slides = Array.from(track.querySelectorAll<HTMLElement>(".project-slide"));
  const dots = Array.from(root.querySelectorAll<HTMLButtonElement>("[data-carousel-dot]"));
  const prevBtn = root.querySelector<HTMLButtonElement>("[data-carousel-prev]");
  const nextBtn = root.querySelector<HTMLButtonElement>("[data-carousel-next]");
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

  let activeIndex = 0;
  const cleanups: Array<() => void> = [];

  const setActiveSlide = (index: number) => {
    const bounded = Math.max(0, Math.min(slides.length - 1, index));
    activeIndex = bounded;

    slides.forEach((slide, i) => {
      slide.classList.toggle("is-active", i === bounded);
    });

    dots.forEach((dot, i) => {
      const isCurrent = i === bounded;
      dot.classList.toggle("is-active", isCurrent);
      dot.setAttribute("aria-selected", isCurrent ? "true" : "false");
    });

    if (prevBtn) {
      prevBtn.disabled = bounded === 0;
    }
    if (nextBtn) {
      nextBtn.disabled = bounded === slides.length - 1;
    }
  };

  const scrollToSlide = (index: number) => {
    const bounded = Math.max(0, Math.min(slides.length - 1, index));
    const target = slides[bounded];
    if (!target) return;

    setActiveSlide(bounded);
    target.scrollIntoView({
      behavior: reducedMotion.matches ? "auto" : "smooth",
      block: "nearest",
      inline: "start",
    });
  };

  setActiveSlide(0);

  if ("IntersectionObserver" in window && slides.length > 0) {
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            const idx = slides.indexOf(entry.target as HTMLElement);
            if (idx !== -1) {
              setActiveSlide(idx);
            }
          }
        }
      },
      {
        root: track,
        threshold: 0.6,
      }
    );

    slides.forEach((slide) => observer.observe(slide));
    cleanups.push(() => observer.disconnect());
  }

  if (prevBtn) {
    const onPrev = () => scrollToSlide(activeIndex - 1);
    prevBtn.addEventListener("click", onPrev);
    cleanups.push(() => prevBtn.removeEventListener("click", onPrev));
  }

  if (nextBtn) {
    const onNext = () => scrollToSlide(activeIndex + 1);
    nextBtn.addEventListener("click", onNext);
    cleanups.push(() => nextBtn.removeEventListener("click", onNext));
  }

  dots.forEach((dot, index) => {
    const onDotClick = () => scrollToSlide(index);
    dot.addEventListener("click", onDotClick);
    cleanups.push(() => dot.removeEventListener("click", onDotClick));
  });

  const onTrackKeyDown = (event: KeyboardEvent) => {
    const target = event.target as HTMLElement | null;
    if (target?.closest('[role="tablist"]')) {
      return;
    }
    if (event.key === "ArrowLeft") {
      event.preventDefault();
      scrollToSlide(activeIndex - 1);
    } else if (event.key === "ArrowRight") {
      event.preventDefault();
      scrollToSlide(activeIndex + 1);
    }
  };

  track.addEventListener("keydown", onTrackKeyDown);
  cleanups.push(() => track.removeEventListener("keydown", onTrackKeyDown));

  // Desktop mouse drag-to-scroll (preserves interactive clicks)
  let isDragging = false;
  let dragMoved = false;
  let startX = 0;
  let startScrollLeft = 0;

  const onPointerDown = (event: PointerEvent) => {
    if (event.pointerType !== "mouse" || event.button !== 0) {
      return;
    }
    const target = event.target as HTMLElement | null;
    if (target?.closest("a, button, [role='tab'], input, select, textarea")) {
      return;
    }
    isDragging = true;
    dragMoved = false;
    startX = event.clientX;
    startScrollLeft = track.scrollLeft;
    track.classList.add("is-dragging");
  };

  const onPointerMove = (event: PointerEvent) => {
    if (!isDragging) return;
    const deltaX = event.clientX - startX;
    if (Math.abs(deltaX) > 6) {
      dragMoved = true;
    }
    if (dragMoved) {
      track.scrollLeft = startScrollLeft - deltaX;
    }
  };

  const endDrag = () => {
    if (!isDragging) return;
    isDragging = false;
    track.classList.remove("is-dragging");
  };

  track.addEventListener("pointerdown", onPointerDown);
  window.addEventListener("pointermove", onPointerMove, { passive: true });
  window.addEventListener("pointerup", endDrag);
  window.addEventListener("pointercancel", endDrag);

  cleanups.push(() => {
    track.removeEventListener("pointerdown", onPointerDown);
    window.removeEventListener("pointermove", onPointerMove);
    window.removeEventListener("pointerup", endDrag);
    window.removeEventListener("pointercancel", endDrag);
  });

  // Accessible case-study tab switching per project tile
  const tablists = Array.from(root.querySelectorAll<HTMLElement>('[role="tablist"][data-project-tabs]'));

  for (const tablist of tablists) {
    const tabs = Array.from(tablist.querySelectorAll<HTMLButtonElement>('[role="tab"]'));
    const card = tablist.closest(".project-card");
    const panels = card ? Array.from(card.querySelectorAll<HTMLElement>('[role="tabpanel"]')) : [];

    const activateTab = (tab: HTMLButtonElement, moveFocus = false) => {
      const targetId = tab.getAttribute("aria-controls");
      tabs.forEach((t) => {
        const selected = t === tab;
        t.setAttribute("aria-selected", selected ? "true" : "false");
        t.tabIndex = selected ? 0 : -1;
        t.classList.toggle("is-active", selected);
      });
      panels.forEach((panel) => {
        const match = panel.id === targetId;
        panel.hidden = !match;
      });
      if (moveFocus) {
        tab.focus();
      }
    };

    tabs.forEach((tab, idx) => {
      const onClick = () => activateTab(tab, false);
      const onKeyDown = (event: KeyboardEvent) => {
        if (event.key === "ArrowRight") {
          event.preventDefault();
          activateTab(tabs[(idx + 1) % tabs.length], true);
        } else if (event.key === "ArrowLeft") {
          event.preventDefault();
          activateTab(tabs[(idx - 1 + tabs.length) % tabs.length], true);
        }
      };

      tab.addEventListener("click", onClick);
      tab.addEventListener("keydown", onKeyDown);
      cleanups.push(() => {
        tab.removeEventListener("click", onClick);
        tab.removeEventListener("keydown", onKeyDown);
      });
    });
  }

  return () => {
    for (const cleanup of cleanups) {
      cleanup();
    }
  };
}
