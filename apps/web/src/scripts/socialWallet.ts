export interface WalletProfileItem {
  indexLabel: string;
  platform: string;
  href: string | null;
  accent: string;
}

/**
 * Initializes the interactive 3-layer Social Wallet card swapper:
 * - Step 1: active card slides down into wallet slot (translateY(105%), 200ms)
 * - Step 2: next card rises up from wallet slot to half-peek (translateY(0%), 320ms)
 * - Left/Right buttons, keyboard ArrowLeft/ArrowRight, touch swipe (> 50px), and dot indicators
 * - Full timer and listener cleanup
 */
export function initSocialWallet(): () => void {
  if (typeof window === "undefined") {
    return () => {};
  }

  const root = document.getElementById("profiles");
  const stage = root?.querySelector<HTMLElement>(".wallet-stage");
  const cardEl = document.getElementById("wallet-active-card");
  const indexEl = document.getElementById("wallet-card-index");
  const platformEl = document.getElementById("wallet-card-platform");
  const linkEl = document.getElementById("wallet-card-link") as HTMLAnchorElement | null;
  const counterEl = document.getElementById("wallet-counter");
  const prevBtn = root?.querySelector<HTMLButtonElement>("[data-wallet-prev]");
  const nextBtn = root?.querySelector<HTMLButtonElement>("[data-wallet-next]");
  const dots = Array.from(root?.querySelectorAll<HTMLButtonElement>("[data-wallet-dot]") ?? []);
  const dataScript = document.getElementById("wallet-profiles-data");

  if (!root || !stage || !cardEl || !platformEl || !linkEl || !dataScript) {
    return () => {};
  }

  let items: WalletProfileItem[] = [];
  try {
    items = JSON.parse(dataScript.textContent || "[]") as WalletProfileItem[];
  } catch {
    items = [];
  }

  if (items.length === 0) {
    return () => {};
  }

  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  let activeIndex = 0;
  let isAnimating = false;
  const timeoutIds = new Set<number>();
  const cleanups: Array<() => void> = [];

  const applyItem = (index: number) => {
    const item = items[index];
    if (!item) return;

    if (indexEl) {
      indexEl.textContent = item.indexLabel;
    }
    platformEl.textContent = item.platform;
    cardEl.style.setProperty("--card-accent", item.accent);

    if (item.href) {
      linkEl.href = item.href;
      linkEl.removeAttribute("aria-disabled");
      linkEl.hidden = false;
    } else {
      linkEl.removeAttribute("href");
      linkEl.setAttribute("aria-disabled", "true");
      linkEl.hidden = true;
    }

    if (counterEl) {
      counterEl.textContent = item.indexLabel;
    }

    dots.forEach((dot, i) => {
      const current = i === index;
      dot.classList.toggle("is-active", current);
      dot.setAttribute("aria-current", current ? "true" : "false");
    });
  };

  const swapTo = (nextRaw: number) => {
    const nextIndex = (nextRaw + items.length) % items.length;
    if (nextIndex === activeIndex || isAnimating) return;

    if (reducedMotion.matches) {
      activeIndex = nextIndex;
      applyItem(activeIndex);
      return;
    }

    isAnimating = true;
    cardEl.classList.remove("is-entering");
    cardEl.classList.add("is-exiting");

    const t1 = window.setTimeout(() => {
      timeoutIds.delete(t1);
      activeIndex = nextIndex;
      applyItem(activeIndex);

      cardEl.classList.remove("is-exiting");
      cardEl.classList.add("is-entering");

      // Trigger reflow so the entering transition plays cleanly from translateY(105%) -> 0%
      void cardEl.offsetWidth;
      cardEl.classList.remove("is-entering");

      const t2 = window.setTimeout(() => {
        timeoutIds.delete(t2);
        isAnimating = false;
      }, 320);
      timeoutIds.add(t2);
    }, 200);
    timeoutIds.add(t1);
  };

  applyItem(0);

  if (prevBtn) {
    const onPrev = () => swapTo(activeIndex - 1);
    prevBtn.addEventListener("click", onPrev);
    cleanups.push(() => prevBtn.removeEventListener("click", onPrev));
  }

  if (nextBtn) {
    const onNext = () => swapTo(activeIndex + 1);
    nextBtn.addEventListener("click", onNext);
    cleanups.push(() => nextBtn.removeEventListener("click", onNext));
  }

  dots.forEach((dot, idx) => {
    const onDot = () => swapTo(idx);
    dot.addEventListener("click", onDot);
    cleanups.push(() => dot.removeEventListener("click", onDot));
  });

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === "ArrowLeft") {
      event.preventDefault();
      swapTo(activeIndex - 1);
    } else if (event.key === "ArrowRight") {
      event.preventDefault();
      swapTo(activeIndex + 1);
    }
  };

  stage.addEventListener("keydown", onKeyDown);
  cleanups.push(() => stage.removeEventListener("keydown", onKeyDown));

  // Touch swipe (> 50px)
  let touchStartX = 0;
  let touchStartY = 0;

  const onTouchStart = (event: TouchEvent) => {
    if (event.touches.length !== 1) return;
    touchStartX = event.touches[0].clientX;
    touchStartY = event.touches[0].clientY;
  };

  const onTouchEnd = (event: TouchEvent) => {
    if (event.changedTouches.length !== 1) return;
    const dx = event.changedTouches[0].clientX - touchStartX;
    const dy = event.changedTouches[0].clientY - touchStartY;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) {
      if (dx < 0) {
        swapTo(activeIndex + 1);
      } else {
        swapTo(activeIndex - 1);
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
    for (const id of timeoutIds) {
      window.clearTimeout(id);
    }
    timeoutIds.clear();
    for (const cleanup of cleanups) {
      cleanup();
    }
  };
}
