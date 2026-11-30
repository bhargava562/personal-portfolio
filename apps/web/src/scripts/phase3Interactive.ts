import { initAchievementsDeck } from "./achievementsDeck";

async function copyTextToClipboard(text: string): Promise<boolean> {
  if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fallback below
    }
  }

  try {
    const textarea = document.createElement("textarea");
    textarea.value = text;
    textarea.setAttribute("readonly", "");
    textarea.style.position = "fixed";
    textarea.style.opacity = "0";
    textarea.style.pointerEvents = "none";
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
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

  let cleanedUp = false;
  const cleanups: Array<() => void> = [];
  const timeoutIds = new Set<number>();

  cleanups.push(initAchievementsDeck());

  const copyButtons = Array.from(
    document.querySelectorAll<HTMLButtonElement>("[data-copy-text]")
  );

  for (const btn of copyButtons) {
    const originalLabel = btn.dataset.copyLabel ?? btn.textContent?.trim() ?? "Copy";
    let resetTimerId: number | null = null;

    const onCopyClick = async () => {
      const text = btn.dataset.copyText;
      if (!text || cleanedUp) return;

      const copied = await copyTextToClipboard(text);
      if (cleanedUp || !copied) return;

      btn.textContent = "Copied ✓";
      btn.classList.add("is-copied");

      if (resetTimerId !== null) {
        window.clearTimeout(resetTimerId);
        timeoutIds.delete(resetTimerId);
      }

      resetTimerId = window.setTimeout(() => {
        if (resetTimerId !== null) {
          timeoutIds.delete(resetTimerId);
          resetTimerId = null;
        }
        if (!cleanedUp) {
          btn.textContent = originalLabel;
          btn.classList.remove("is-copied");
        }
      }, 2000);
      timeoutIds.add(resetTimerId);
    };

    btn.addEventListener("click", onCopyClick);
    cleanups.push(() => {
      btn.removeEventListener("click", onCopyClick);
    });
  }

  return () => {
    if (cleanedUp) return;
    cleanedUp = true;

    for (const id of timeoutIds) {
      window.clearTimeout(id);
    }
    timeoutIds.clear();

    for (const fn of cleanups) {
      fn();
    }
    cleanups.length = 0;
  };
}
