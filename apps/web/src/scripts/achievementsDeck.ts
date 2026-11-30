const SWIPE_THRESHOLD = 48;

/**
 * Initializes the multi-color Flashcard Deck Carousel in `#achievements`
 * with Prev/Next buttons, clickable dots, keyboard Left/Right, and touch swipe.
 */
export function initAchievementsDeck(): () => void {
  if (typeof window === "undefined") {
    return () => {};
  }

  const deck = document.querySelector<HTMLElement>("[data-achievements-deck]");
  const stage = document.querySelector<HTMLElement>("[data-deck-stage]");
  if (!deck || !stage) {
    return () => {};
  }

  const cards = Array.from(stage.querySelectorAll<HTMLElement>("[data-deck-card]"));
  if (cards.length === 0) {
    return () => {};
  }

  const section = deck.closest("section") ?? document;
  const prevButtons = Array.from(section.querySelectorAll<HTMLButtonElement>("[data-deck-prev]"));
  const nextButtons = Array.from(section.querySelectorAll<HTMLButtonElement>("[data-deck-next]"));
  const dots = Array.from(section.querySelectorAll<HTMLButtonElement>("[data-deck-dot]"));
  const counterEl = section.querySelector<HTMLElement>("[data-deck-counter]");

  const total = cards.length;
  const totalLabel = String(total).padStart(2, "0");
  let currentIndex = 0;
  let cleanedUp = false;

  const cleanups: Array<() => void> = [];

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
    const onPrev = () => renderDeck(currentIndex - 1);
    btn.addEventListener("click", onPrev);
    cleanups.push(() => btn.removeEventListener("click", onPrev));
  }

  for (const btn of nextButtons) {
    const onNext = () => renderDeck(currentIndex + 1);
    btn.addEventListener("click", onNext);
    cleanups.push(() => btn.removeEventListener("click", onNext));
  }

  for (const dot of dots) {
    const onDotClick = () => {
      const idx = Number(dot.dataset.index ?? "0");
      if (!Number.isNaN(idx)) {
        renderDeck(idx);
      }
    };
    dot.addEventListener("click", onDotClick);
    cleanups.push(() => dot.removeEventListener("click", onDotClick));
  }

  const onKeyDown = (event: KeyboardEvent): void => {
    if (event.key === "ArrowLeft") {
      event.preventDefault();
      renderDeck(currentIndex - 1);
    } else if (event.key === "ArrowRight") {
      event.preventDefault();
      renderDeck(currentIndex + 1);
    }
  };
  deck.addEventListener("keydown", onKeyDown);
  cleanups.push(() => deck.removeEventListener("keydown", onKeyDown));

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

  stage.addEventListener("touchstart", onTouchStart, { passive: true });
  stage.addEventListener("touchend", onTouchEnd, { passive: true });
  cleanups.push(() => {
    stage.removeEventListener("touchstart", onTouchStart);
    stage.removeEventListener("touchend", onTouchEnd);
  });

  return () => {
    if (cleanedUp) return;
    cleanedUp = true;
    for (const fn of cleanups) {
      fn();
    }
    cleanups.length = 0;
  };
}
