import { initAchievementsDeck } from "./achievementsDeck";
import { createSingletonLifecycle } from "./lifecycle";

const lifecycle = createSingletonLifecycle();

async function copyTextToClipboard(text: string): Promise<boolean> {
  if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fallback below
    }
  }

  let textarea: HTMLTextAreaElement | null = null;
  try {
    textarea = document.createElement("textarea");
    textarea.value = text;
    textarea.setAttribute("readonly", "");
    textarea.style.position = "fixed";
    textarea.style.opacity = "0";
    textarea.style.pointerEvents = "none";
    document.body.appendChild(textarea);
    textarea.select();
    return document.execCommand("copy");
  } catch {
    return false;
  } finally {
    if (textarea && textarea.parentNode) {
      textarea.parentNode.removeChild(textarea);
    }
  }
}

/**
 * Initializes interactive behaviors for Phase 3 sections:
 * - Achievements Flashcard Deck (`initAchievementsDeck`)
 * - Generic `[data-copy-text]` clipboard copy with `Copied ✓` feedback
 */
export function initPhase3Interactive(): () => void {
  if (typeof window === "undefined") {
    return () => {};
  }

  const life = lifecycle.begin();
  const { signal } = life;

  life.onCleanup(initAchievementsDeck());

  const copyButtons = Array.from(
    document.querySelectorAll<HTMLButtonElement>("[data-copy-text]")
  );

  for (const btn of copyButtons) {
    const originalLabel = btn.dataset.copyLabel ?? btn.textContent?.trim() ?? "Copy";
    let resetTimerId: number | null = null;

    const onCopyClick = async (): Promise<void> => {
      const text = btn.dataset.copyText;
      if (!text || life.isDisposed()) return;

      const copied = await copyTextToClipboard(text);
      if (life.isDisposed() || !copied) return;

      btn.textContent = "Copied ✓";
      btn.classList.add("is-copied");

      life.clearTimeout(resetTimerId);
      resetTimerId = life.setTimeout(() => {
        resetTimerId = null;
        if (!life.isDisposed()) {
          btn.textContent = originalLabel;
          btn.classList.remove("is-copied");
        }
      }, 2000);
    };

    btn.addEventListener("click", onCopyClick, { signal, passive: true });
  }

  life.onCleanup(() => {
    copyButtons.length = 0;
  });

  return life.dispose;
}
