import { sanitizeHttpUrl } from "../utils/security";
import { createSingletonLifecycle } from "./lifecycle";

export interface WalletProfileItem {
  indexLabel: string;
  platform: string;
  href: string | null;
  accent: string;
}

const lifecycle = createSingletonLifecycle();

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

  const life = lifecycle.begin();
  const { signal } = life;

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
    life.dispose();
    return life.dispose;
  }

  let items: WalletProfileItem[] = [];
  try {
    items = JSON.parse(dataScript.textContent || "[]") as WalletProfileItem[];
  } catch {
    items = [];
  }

  if (items.length === 0) {
    life.dispose();
    return life.dispose;
  }

  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  let activeIndex = 0;
  let isAnimating = false;

  const applyItem = (index: number): void => {
    const item = items[index];
    if (!item) return;

    if (indexEl) {
      indexEl.textContent = item.indexLabel;
    }
    platformEl.textContent = item.platform;
    cardEl.style.setProperty("--card-accent", item.accent);

    const safeHref = sanitizeHttpUrl(item.href);
    if (safeHref) {
      linkEl.href = safeHref;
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

  const swapTo = (nextRaw: number): void => {
    if (life.isDisposed()) return;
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

    life.setTimeout(() => {
      if (life.isDisposed()) return;
      activeIndex = nextIndex;
      applyItem(activeIndex);

      cardEl.classList.remove("is-exiting");
      cardEl.classList.add("is-entering");

      // Trigger reflow so the entering transition plays cleanly from translateY(105%) -> 0%
      void cardEl.offsetWidth;
      cardEl.classList.remove("is-entering");

      life.setTimeout(() => {
        isAnimating = false;
      }, 320);
    }, 200);
  };

  applyItem(0);

  if (prevBtn) {
    prevBtn.addEventListener("click", () => swapTo(activeIndex - 1), {
      signal,
      passive: true,
    });
  }

  if (nextBtn) {
    nextBtn.addEventListener("click", () => swapTo(activeIndex + 1), {
      signal,
      passive: true,
    });
  }

  dots.forEach((dot, idx) => {
    dot.addEventListener("click", () => swapTo(idx), { signal, passive: true });
  });

  const onKeyDown = (event: KeyboardEvent): void => {
    if (event.key === "ArrowLeft") {
      event.preventDefault();
      swapTo(activeIndex - 1);
    } else if (event.key === "ArrowRight") {
      event.preventDefault();
      swapTo(activeIndex + 1);
    }
  };

  stage.addEventListener("keydown", onKeyDown, { signal, passive: false });

  // Touch swipe (> 50px)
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
        swapTo(activeIndex + 1);
      } else {
        swapTo(activeIndex - 1);
      }
    }
  };

  stage.addEventListener("touchstart", onTouchStart, { signal, passive: true });
  stage.addEventListener("touchend", onTouchEnd, { signal, passive: true });

  life.onCleanup(() => {
    isAnimating = false;
    cardEl.classList.remove("is-exiting", "is-entering");
    dots.length = 0;
    items.length = 0;
  });

  return life.dispose;
}
