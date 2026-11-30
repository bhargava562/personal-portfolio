const VIEWPORT_MARGIN = 12;
const DIALOGUE_GAP = 10;

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

/**
 * Initializes interactive behaviors for `#skills`:
 * - Floating Proof Dialogue positioning with viewport collision flipping
 * - Bidirectional highlight sync between ReadinessMatrix radar vertices & challenge cards
 * - Radar scroll-reveal observer respecting `prefers-reduced-motion: reduce`
 */
export function initSkillsInteractive(): () => void {
  if (typeof window === "undefined") {
    return () => {};
  }

  const section = document.getElementById("skills");
  if (!section) {
    return () => {};
  }

  let cleanedUp = false;
  let scrollRafId: number | null = null;
  let radarObserver: IntersectionObserver | null = null;
  const cleanups: Array<() => void> = [];

  const reducedMotionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");

  // 1. Floating Proof Dialogue
  const dialogue = document.getElementById("skill-proof-dialogue");
  const nameEl = document.getElementById("proof-skill-name");
  const categoryEl = document.getElementById("proof-skill-category");
  const barEl = document.getElementById("proof-skill-bar");
  const pctEl = document.getElementById("proof-skill-pct");
  const textEl = document.getElementById("proof-skill-text");

  const chips = Array.from(section.querySelectorAll<HTMLButtonElement>(".skill-chip"));
  let activeChip: HTMLButtonElement | null = null;
  let pinnedChip: HTMLButtonElement | null = null;

  const positionDialogue = (chip: HTMLButtonElement): void => {
    if (!dialogue || dialogue.hidden) return;

    const chipRect = chip.getBoundingClientRect();
    const dlgRect = dialogue.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;

    // Horizontal placement: center on chip, clamp within viewport margins
    const rawLeft = chipRect.left + chipRect.width / 2 - dlgRect.width / 2;
    const maxLeft = Math.max(VIEWPORT_MARGIN, vw - dlgRect.width - VIEWPORT_MARGIN);
    const left = clamp(rawLeft, VIEWPORT_MARGIN, maxLeft);

    // Vertical placement: prefer above chip; flip below if insufficient top space
    const spaceAbove = chipRect.top - VIEWPORT_MARGIN;
    const spaceBelow = vh - chipRect.bottom - VIEWPORT_MARGIN;
    let top: number;

    if (spaceAbove >= dlgRect.height + DIALOGUE_GAP || spaceAbove >= spaceBelow) {
      top = chipRect.top - dlgRect.height - DIALOGUE_GAP;
    } else {
      top = chipRect.bottom + DIALOGUE_GAP;
    }

    const maxTop = Math.max(VIEWPORT_MARGIN, vh - dlgRect.height - VIEWPORT_MARGIN);
    top = clamp(top, VIEWPORT_MARGIN, maxTop);

    dialogue.style.transform = `translate3d(${Math.round(left)}px, ${Math.round(top)}px, 0)`;
  };

  const showDialogue = (chip: HTMLButtonElement): void => {
    if (!dialogue || !nameEl || !categoryEl || !barEl || !pctEl || !textEl) return;

    const name = chip.dataset.name ?? "";
    const category = chip.dataset.category ?? "";
    const level = clamp(Number(chip.dataset.level ?? "0") || 0, 0, 100);
    const proof = chip.dataset.proof ?? "";

    if (activeChip && activeChip !== chip) {
      activeChip.classList.remove("is-active");
    }
    activeChip = chip;
    chip.classList.add("is-active");

    nameEl.textContent = name;
    categoryEl.textContent = category;
    pctEl.textContent = `${level}%`;
    textEl.textContent = proof;
    barEl.style.width = `${level}%`;

    dialogue.hidden = false;
    positionDialogue(chip);
  };

  const hideDialogue = (force = false): void => {
    if (!force && pinnedChip) return;
    if (activeChip) {
      activeChip.classList.remove("is-active");
      activeChip = null;
    }
    pinnedChip = null;
    if (dialogue) {
      dialogue.hidden = true;
    }
  };

  for (const chip of chips) {
    const onMouseEnter = () => {
      if (pinnedChip && pinnedChip !== chip) return;
      showDialogue(chip);
    };

    const onMouseLeave = () => {
      if (pinnedChip === chip) return;
      hideDialogue(false);
    };

    const onFocus = () => {
      showDialogue(chip);
    };

    const onBlur = () => {
      if (pinnedChip === chip) return;
      hideDialogue(false);
    };

    const onClick = (event: MouseEvent) => {
      event.stopPropagation();
      if (pinnedChip === chip) {
        pinnedChip = null;
        hideDialogue(true);
      } else {
        pinnedChip = chip;
        showDialogue(chip);
      }
    };

    chip.addEventListener("mouseenter", onMouseEnter);
    chip.addEventListener("mouseleave", onMouseLeave);
    chip.addEventListener("focus", onFocus);
    chip.addEventListener("blur", onBlur);
    chip.addEventListener("click", onClick);

    cleanups.push(() => {
      chip.removeEventListener("mouseenter", onMouseEnter);
      chip.removeEventListener("mouseleave", onMouseLeave);
      chip.removeEventListener("focus", onFocus);
      chip.removeEventListener("blur", onBlur);
      chip.removeEventListener("click", onClick);
    });
  }

  // 2. Bidirectional Highlight Sync (Radar <-> Company Challenge Cards)
  const axisGroups = Array.from(
    section.querySelectorAll<SVGGElement>(".radar-axis-group[data-domain-index]")
  );
  const challengeCards = Array.from(
    section.querySelectorAll<HTMLElement>(".challenge-card[data-domain-index]")
  );

  let highlightedIndex: string | null = null;
  let pinnedDomainIndex: string | null = null;

  const setDomainHighlight = (index: string | null): void => {
    highlightedIndex = index;
    for (const group of axisGroups) {
      const match = index !== null && group.dataset.domainIndex === index;
      group.classList.toggle("is-highlighted", match);
    }
    for (const card of challengeCards) {
      const match = index !== null && card.dataset.domainIndex === index;
      card.classList.toggle("is-highlighted", match);
    }
  };

  const bindDomainItem = (el: Element): void => {
    const idx = el.getAttribute("data-domain-index");
    if (idx === null) return;

    const onEnter = () => {
      if (pinnedDomainIndex === null) {
        setDomainHighlight(idx);
      }
    };

    const onLeave = () => {
      if (pinnedDomainIndex === null && highlightedIndex === idx) {
        setDomainHighlight(null);
      }
    };

    const onFocus = () => {
      setDomainHighlight(idx);
    };

    const onBlur = () => {
      if (pinnedDomainIndex === null && highlightedIndex === idx) {
        setDomainHighlight(null);
      }
    };

    const onClick = (event: Event) => {
      event.stopPropagation();
      if (pinnedDomainIndex === idx) {
        pinnedDomainIndex = null;
        setDomainHighlight(null);
      } else {
        pinnedDomainIndex = idx;
        setDomainHighlight(idx);
      }
    };

    const onKeyDown = (event: Event) => {
      const kbEvent = event as KeyboardEvent;
      if (kbEvent.key === "Enter" || kbEvent.key === " ") {
        kbEvent.preventDefault();
        onClick(event);
      }
    };

    el.addEventListener("mouseenter", onEnter);
    el.addEventListener("mouseleave", onLeave);
    el.addEventListener("focus", onFocus);
    el.addEventListener("blur", onBlur);
    el.addEventListener("click", onClick);
    el.addEventListener("keydown", onKeyDown);

    cleanups.push(() => {
      el.removeEventListener("mouseenter", onEnter);
      el.removeEventListener("mouseleave", onLeave);
      el.removeEventListener("focus", onFocus);
      el.removeEventListener("blur", onBlur);
      el.removeEventListener("click", onClick);
      el.removeEventListener("keydown", onKeyDown);
    });
  };

  for (const group of axisGroups) bindDomainItem(group);
  for (const card of challengeCards) bindDomainItem(card);

  // 3. Global dismiss & scroll/resize repositioning
  const onDocumentClick = (event: MouseEvent): void => {
    const target = event.target as Node | null;
    if (pinnedChip && target && !pinnedChip.contains(target)) {
      hideDialogue(true);
    }
    if (pinnedDomainIndex !== null) {
      const insideDomain =
        target instanceof Element &&
        Boolean(target.closest(".radar-axis-group[data-domain-index], .challenge-card[data-domain-index]"));
      if (!insideDomain) {
        pinnedDomainIndex = null;
        setDomainHighlight(null);
      }
    }
  };

  const onKeyDown = (event: KeyboardEvent): void => {
    if (event.key === "Escape") {
      hideDialogue(true);
      if (pinnedDomainIndex !== null || highlightedIndex !== null) {
        pinnedDomainIndex = null;
        setDomainHighlight(null);
      }
    }
  };

  const onViewportMove = (): void => {
    if (cleanedUp || !activeChip || !dialogue || dialogue.hidden) return;
    if (scrollRafId !== null) return;
    scrollRafId = window.requestAnimationFrame(() => {
      scrollRafId = null;
      if (!cleanedUp && activeChip && dialogue && !dialogue.hidden) {
        positionDialogue(activeChip);
      }
    });
  };

  document.addEventListener("click", onDocumentClick);
  document.addEventListener("keydown", onKeyDown);
  window.addEventListener("scroll", onViewportMove, { passive: true });
  window.addEventListener("resize", onViewportMove, { passive: true });

  // 4. Radar scroll-reveal
  const radarPanel = document.getElementById("readiness-radar-panel");
  if (radarPanel) {
    if (reducedMotionQuery.matches || typeof IntersectionObserver === "undefined") {
      radarPanel.classList.add("is-revealed");
    } else {
      radarObserver = new IntersectionObserver(
        (entries) => {
          for (const entry of entries) {
            if (entry.isIntersecting) {
              radarPanel.classList.add("is-revealed");
              radarObserver?.disconnect();
              radarObserver = null;
              break;
            }
          }
        },
        { threshold: 0.2 }
      );
      radarObserver.observe(radarPanel);
    }
  }

  return () => {
    if (cleanedUp) return;
    cleanedUp = true;

    if (scrollRafId !== null) {
      window.cancelAnimationFrame(scrollRafId);
      scrollRafId = null;
    }

    if (radarObserver) {
      radarObserver.disconnect();
      radarObserver = null;
    }

    for (const fn of cleanups) {
      fn();
    }
    cleanups.length = 0;

    document.removeEventListener("click", onDocumentClick);
    document.removeEventListener("keydown", onKeyDown);
    window.removeEventListener("scroll", onViewportMove);
    window.removeEventListener("resize", onViewportMove);

    hideDialogue(true);
    setDomainHighlight(null);
  };
}
