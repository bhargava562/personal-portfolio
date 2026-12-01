import { createSingletonLifecycle } from "./lifecycle";

const lifecycle = createSingletonLifecycle();

/**
 * Initializes the strict single-slide translateX Projects Carousel:
 * - translate3d(-index * 100%, 0, 0) track positioning
 * - Prev/Next buttons, clickable dot indicators, and #projects-counter updates
 * - Keyboard ArrowLeft/ArrowRight navigation
 * - Horizontal touch swipe (delta > 50px)
 */
export function initProjectsCarousel(): () => void {
  if (typeof window === "undefined") {
    return () => {};
  }

  const life = lifecycle.begin();
  const { signal } = life;

  const root = document.getElementById("projects");
  const shell = root?.querySelector<HTMLElement>(".carousel-shell");
  const track = document.getElementById("projects-track");
  if (!root || !shell || !track) {
    life.dispose();
    return life.dispose;
  }

  const slides = Array.from(track.querySelectorAll<HTMLElement>(".project-slide"));
  const dots = Array.from(root.querySelectorAll<HTMLButtonElement>("[data-carousel-dot]"));
  const prevBtn = root.querySelector<HTMLButtonElement>("[data-carousel-prev]");
  const nextBtn = root.querySelector<HTMLButtonElement>("[data-carousel-next]");
  const caseToggles = Array.from(root.querySelectorAll<HTMLButtonElement>("button[data-case-toggle]"));
  const counterEl = document.getElementById("projects-counter");

  if (slides.length === 0) {
    life.dispose();
    return life.dispose;
  }

  let activeIndex = 0;

  const formatTwoDigits = (n: number): string => String(n).padStart(2, "0");

  const goToSlide = (index: number): void => {
    const bounded = Math.max(0, Math.min(slides.length - 1, index));
    activeIndex = bounded;

    track.style.transform = `translate3d(-${bounded * 100}%, 0, 0)`;

    slides.forEach((slide, i) => {
      const isCurrent = i === bounded;
      slide.classList.toggle("is-active", isCurrent);
      slide.setAttribute("aria-hidden", isCurrent ? "false" : "true");
    });

    dots.forEach((dot, i) => {
      const isCurrent = i === bounded;
      dot.classList.toggle("is-active", isCurrent);
      dot.setAttribute("aria-current", isCurrent ? "true" : "false");
    });

    if (counterEl) {
      counterEl.textContent = `${formatTwoDigits(bounded + 1)} / ${formatTwoDigits(slides.length)}`;
    }

    if (prevBtn) {
      prevBtn.disabled = bounded === 0;
    }
    if (nextBtn) {
      nextBtn.disabled = bounded === slides.length - 1;
    }
  };

  goToSlide(0);

  if (prevBtn) {
    prevBtn.addEventListener("click", () => goToSlide(activeIndex - 1), {
      signal,
      passive: true,
    });
  }

  if (nextBtn) {
    nextBtn.addEventListener("click", () => goToSlide(activeIndex + 1), {
      signal,
      passive: true,
    });
  }

  dots.forEach((dot, index) => {
    dot.addEventListener("click", () => goToSlide(index), { signal, passive: true });
  });

  const onKeyDown = (event: KeyboardEvent): void => {
    if (event.key === "ArrowLeft") {
      event.preventDefault();
      goToSlide(activeIndex - 1);
    } else if (event.key === "ArrowRight") {
      event.preventDefault();
      goToSlide(activeIndex + 1);
    }
  };

  shell.addEventListener("keydown", onKeyDown, { signal, passive: false });

  // Horizontal touch swipe (delta > 50px)
  let touchStartX = 0;
  let touchStartY = 0;

  const onTouchStart = (event: TouchEvent): void => {
    if (event.touches.length !== 1) return;
    touchStartX = event.touches[0].clientX;
    touchStartY = event.touches[0].clientY;
  };

  const onTouchEnd = (event: TouchEvent): void => {
    if (event.changedTouches.length !== 1) return;
    const dx = event.changedTouches[0].clientX - touchStartX;
    const dy = event.changedTouches[0].clientY - touchStartY;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) {
      if (dx < 0) {
        goToSlide(activeIndex + 1);
      } else {
        goToSlide(activeIndex - 1);
      }
    }
  };

  track.addEventListener("touchstart", onTouchStart, { signal, passive: true });
  track.addEventListener("touchend", onTouchEnd, { signal, passive: true });

  caseToggles.forEach((toggle) => {
    const onToggleClick = (): void => {
      const targetId = toggle.getAttribute("aria-controls");
      const drawer = targetId ? document.getElementById(targetId) : null;
      const expanded = toggle.getAttribute("aria-expanded") === "true";
      const nextExpanded = !expanded;

      toggle.setAttribute("aria-expanded", nextExpanded ? "true" : "false");
      drawer?.classList.toggle("is-expanded", nextExpanded);
    };

    toggle.addEventListener("click", onToggleClick, { signal, passive: true });
  });

  life.onCleanup(() => {
    slides.length = 0;
    dots.length = 0;
    caseToggles.length = 0;
  });

  return life.dispose;
}
