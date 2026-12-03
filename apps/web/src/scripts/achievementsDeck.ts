import { createSingletonLifecycle } from "./lifecycle";
import { sanitizeHttpUrl } from "../utils/security";

const SWIPE_THRESHOLD = 48;
const FALLBACK_IMAGE_SRC = "/images/achievement-trophy-fallback.webp";

const lifecycle = createSingletonLifecycle();

/**
 * Initializes the multi-color Flashcard Deck Carousel in `#achievements`
 * with Prev/Next buttons, clickable dots, keyboard Left/Right, touch swipe,
 * CSP-safe image error fallback swapping, and full-screen Lightbox preview.
 */
export function initAchievementsDeck(): () => void {
  if (typeof window === "undefined") {
    return () => {};
  }

  const life = lifecycle.begin();
  const { signal } = life;

  const deck = document.querySelector<HTMLElement>("[data-achievements-deck]");
  const stage = document.querySelector<HTMLElement>("[data-deck-stage]");
  if (!deck || !stage) {
    life.dispose();
    return life.dispose;
  }

  const cards = Array.from(stage.querySelectorAll<HTMLElement>("[data-deck-card]"));
  if (cards.length === 0) {
    life.dispose();
    return life.dispose;
  }

  const section = deck.closest("section") ?? document;
  const prevButtons = Array.from(section.querySelectorAll<HTMLButtonElement>("[data-deck-prev]"));
  const nextButtons = Array.from(section.querySelectorAll<HTMLButtonElement>("[data-deck-next]"));
  const dots = Array.from(section.querySelectorAll<HTMLButtonElement>("[data-deck-dot]"));
  const counterEl = section.querySelector<HTMLElement>("[data-deck-counter]");
  const proofImages = Array.from(
    stage.querySelectorAll<HTMLImageElement>("[data-achievement-img]")
  );

  // Full-screen Lightbox elements
  const lightbox = document.getElementById("achievement-lightbox");
  const lightboxImg = document.getElementById("achievement-lightbox-img") as HTMLImageElement | null;
  const lightboxCaption = document.getElementById("achievement-lightbox-caption");
  const lightboxTriggers = Array.from(
    stage.querySelectorAll<HTMLButtonElement>("[data-lightbox-trigger]")
  );
  const lightboxCloseEls = lightbox
    ? Array.from(lightbox.querySelectorAll<HTMLElement>("[data-lightbox-close]"))
    : [];

  let prevBodyOverflow = "";
  let scrollLocked = false;
  let lastFocusedEl: HTMLElement | null = null;

  const closeLightbox = (): void => {
    if (!lightbox || lightbox.hidden) return;
    lightbox.hidden = true;
    if (lightboxImg) {
      lightboxImg.removeAttribute("src");
      lightboxImg.alt = "";
    }
    if (lightboxCaption) {
      lightboxCaption.textContent = "";
    }
    if (scrollLocked) {
      document.body.style.overflow = prevBodyOverflow;
      scrollLocked = false;
    }
    lastFocusedEl?.focus();
    lastFocusedEl = null;
  };

  const openLightbox = (src: string, alt: string, trigger: HTMLElement): void => {
    const safeSrc = sanitizeHttpUrl(src);
    if (!lightbox || !lightboxImg || !safeSrc) return;
    lastFocusedEl = trigger;
    lightboxImg.src = safeSrc;
    lightboxImg.alt = alt;
    if (lightboxCaption) {
      lightboxCaption.textContent = alt;
    }
    if (!scrollLocked) {
      prevBodyOverflow = document.body.style.overflow;
      document.body.style.overflow = "hidden";
      scrollLocked = true;
    }
    lightbox.hidden = false;
    const closeBtn = lightbox.querySelector<HTMLButtonElement>("button[data-lightbox-close]");
    closeBtn?.focus();
  };

  for (const trigger of lightboxTriggers) {
    trigger.addEventListener(
      "click",
      () => {
        if (trigger.dataset.disabledFallback === "1") return;
        const src = trigger.dataset.lightboxSrc ?? "";
        const alt = trigger.dataset.lightboxAlt ?? "";
        if (src) {
          openLightbox(src, alt, trigger);
        }
      },
      { signal }
    );
  }

  for (const el of lightboxCloseEls) {
    el.addEventListener("click", closeLightbox, { signal });
  }

  document.addEventListener(
    "keydown",
    (event: KeyboardEvent) => {
      if (!lightbox || lightbox.hidden) return;
      if (event.key === "Escape") {
        event.preventDefault();
        closeLightbox();
        return;
      }
      if (event.key === "Tab") {
        const closeBtn = lightbox.querySelector<HTMLButtonElement>("button[data-lightbox-close]");
        if (closeBtn) {
          event.preventDefault();
          closeBtn.focus();
        }
      }
    },
    { signal }
  );

  // CSP-safe image error fallback
  for (const img of proofImages) {
    const applyFallback = (): void => {
      if (img.dataset.fallbackApplied === "1") return;
      img.dataset.fallbackApplied = "1";
      img.src = FALLBACK_IMAGE_SRC;
      img.alt = "";
      img.closest("[data-achievement-frame]")?.classList.add("is-fallback");
      const trigger = img.closest<HTMLButtonElement>("[data-lightbox-trigger]");
      if (trigger) {
        trigger.dataset.disabledFallback = "1";
        trigger.disabled = true;
      }
    };

    if (img.complete && img.naturalWidth === 0) {
      applyFallback();
    } else {
      img.addEventListener("error", applyFallback, { signal, once: true });
    }
  }

  const total = cards.length;
  const totalLabel = String(total).padStart(2, "0");
  let currentIndex = 0;

  const renderDeck = (nextIndex: number): void => {
    currentIndex = ((nextIndex % total) + total) % total;
    const prevIdx = (currentIndex - 1 + total) % total;
    const nextIdx = (currentIndex + 1) % total;

    for (let i = 0; i < total; i++) {
      const card = cards[i];
      card.classList.remove("is-active", "is-prev", "is-next", "is-hidden");

      if (i === currentIndex) {
        card.classList.add("is-active");
        card.setAttribute("aria-hidden", "false");
      } else if (total > 2 && i === prevIdx) {
        card.classList.add("is-prev");
        card.setAttribute("aria-hidden", "true");
      } else if (total > 1 && i === nextIdx) {
        card.classList.add("is-next");
        card.setAttribute("aria-hidden", "true");
      } else {
        card.classList.add("is-hidden");
        card.setAttribute("aria-hidden", "true");
      }
    }

    for (let i = 0; i < dots.length; i++) {
      const isMatch = i === currentIndex;
      dots[i].classList.toggle("is-active", isMatch);
      dots[i].setAttribute("aria-selected", String(isMatch));
    }

    if (counterEl) {
      counterEl.textContent = `${String(currentIndex + 1).padStart(2, "0")} / ${totalLabel}`;
    }
  };

  renderDeck(0);

  for (const btn of prevButtons) {
    btn.addEventListener("click", () => renderDeck(currentIndex - 1), {
      signal,
      passive: true,
    });
  }

  for (const btn of nextButtons) {
    btn.addEventListener("click", () => renderDeck(currentIndex + 1), {
      signal,
      passive: true,
    });
  }

  for (const dot of dots) {
    dot.addEventListener(
      "click",
      () => {
        const idx = Number(dot.dataset.index ?? "0");
        if (!Number.isNaN(idx)) {
          renderDeck(idx);
        }
      },
      { signal, passive: true }
    );
  }

  const onKeyDown = (event: KeyboardEvent): void => {
    if (lightbox && !lightbox.hidden) return;
    if (event.key === "ArrowLeft") {
      event.preventDefault();
      renderDeck(currentIndex - 1);
    } else if (event.key === "ArrowRight") {
      event.preventDefault();
      renderDeck(currentIndex + 1);
    }
  };
  deck.addEventListener("keydown", onKeyDown, { signal, passive: false });

  let touchStartX: number | null = null;
  let touchStartY: number | null = null;

  const onTouchStart = (event: TouchEvent): void => {
    const touch = event.touches[0];
    if (!touch) return;
    touchStartX = touch.clientX;
    touchStartY = touch.clientY;
  };

  const onTouchEnd = (event: TouchEvent): void => {
    if (touchStartX === null || touchStartY === null) return;
    const touch = event.changedTouches[0];
    if (!touch) return;

    const dx = touch.clientX - touchStartX;
    const dy = touch.clientY - touchStartY;
    touchStartX = null;
    touchStartY = null;

    if (Math.abs(dx) >= SWIPE_THRESHOLD && Math.abs(dx) > Math.abs(dy)) {
      if (dx < 0) {
        renderDeck(currentIndex + 1);
      } else {
        renderDeck(currentIndex - 1);
      }
    }
  };

  stage.addEventListener("touchstart", onTouchStart, { signal, passive: true });
  stage.addEventListener("touchend", onTouchEnd, { signal, passive: true });

  life.onCleanup(() => {
    closeLightbox();
    cards.length = 0;
    prevButtons.length = 0;
    nextButtons.length = 0;
    dots.length = 0;
    proofImages.length = 0;
    lightboxTriggers.length = 0;
    lightboxCloseEls.length = 0;
  });

  return life.dispose;
}
