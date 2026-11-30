const VIEWPORT_MARGIN = 12;
const DIALOGUE_GAP = 10;

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

/**
 * Initializes interactive behaviors for `#skills`:
 * - Floating Proof Dialogue positioning with viewport collision flipping
 * - Bidirectional highlight sync between ReadinessMatrix radar vertices & telemetry rows
 * - Active Domain Focus Card + mini circular gauge updates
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

    const rawLeft = chipRect.left + chipRect.width / 2 - dlgRect.width / 2;
    const maxLeft = Math.max(VIEWPORT_MARGIN, vw - dlgRect.width - VIEWPORT_MARGIN);
    const left = clamp(rawLeft, VIEWPORT_MARGIN, maxLeft);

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

  // 2. Readiness Matrix Bidirectional Sync + Active Domain Focus Card
  const axisGroups = Array.from(
    section.querySelectorAll<SVGGElement>(".radar-axis-group[data-axis-index]")
  );
  const readinessRows = Array.from(
    section.querySelectorAll<HTMLButtonElement>(".readiness-row[data-axis-index]")
  );
  const detailNameEl = document.getElementById("readiness-detail-name");
  const detailTierEl = document.getElementById("readiness-detail-tier");
  const detailTakeawayEl = document.getElementById("readiness-detail-takeaway");
  const detailPillsEl = document.getElementById("readiness-detail-pills");
  const detailScoreEl = document.getElementById("readiness-detail-score");
  const gaugeArcEl = document.getElementById("readiness-gauge-arc") as SVGCircleElement | null;

  const setActiveAxis = (index: string): void => {
    for (const group of axisGroups) {
      group.classList.toggle("is-highlighted", group.dataset.axisIndex === index);
    }

    let matchedRow: HTMLButtonElement | null = null;
    for (const row of readinessRows) {
      const isMatch = row.dataset.axisIndex === index;
      row.classList.toggle("is-highlighted", isMatch);
      if (isMatch) {
        matchedRow = row;
      }
    }

    if (!matchedRow) return;

    const score = clamp(Number(matchedRow.dataset.score ?? "0") || 0, 0, 100);
    const tone = matchedRow.dataset.tierTone ?? "cyan";

    if (detailNameEl) {
      detailNameEl.textContent = matchedRow.dataset.domain ?? "";
    }
    if (detailTierEl) {
      detailTierEl.textContent = matchedRow.dataset.tier ?? "";
      detailTierEl.className = `tier-badge tier-badge--${tone} text-mono`;
    }
    if (detailTakeawayEl) {
      detailTakeawayEl.textContent = matchedRow.dataset.takeaway ?? "";
    }
    if (detailScoreEl) {
      detailScoreEl.textContent = `${score}%`;
    }
    if (gaugeArcEl) {
      const circ = Number(gaugeArcEl.dataset.circumference ?? "157.08") || 157.08;
      const offset = circ * (1 - score / 100);
      gaugeArcEl.style.strokeDashoffset = offset.toFixed(2);
    }
    if (detailPillsEl) {
      const skills = (matchedRow.dataset.topSkills ?? "")
        .split("|")
        .filter((s) => s.length > 0);
      const pillNodes = skills.map((label) => {
        const span = document.createElement("span");
        span.className = "backing-pill text-mono";
        span.textContent = label;
        return span;
      });
      detailPillsEl.replaceChildren(...pillNodes);
    }
  };

  if (readinessRows.length > 0) {
    setActiveAxis("0");
  }

  const bindAxisElement = (el: Element): void => {
    const idx = el.getAttribute("data-axis-index");
    if (idx === null) return;

    const activate = () => setActiveAxis(idx);

    const onKeyDown = (event: Event) => {
      const kbEvent = event as KeyboardEvent;
      if (kbEvent.key === "Enter" || kbEvent.key === " ") {
        kbEvent.preventDefault();
        activate();
      }
    };

    el.addEventListener("mouseenter", activate);
    el.addEventListener("focus", activate);
    el.addEventListener("click", activate);
    el.addEventListener("keydown", onKeyDown);

    cleanups.push(() => {
      el.removeEventListener("mouseenter", activate);
      el.removeEventListener("focus", activate);
      el.removeEventListener("click", activate);
      el.removeEventListener("keydown", onKeyDown);
    });
  };

  for (const group of axisGroups) bindAxisElement(group);
  for (const row of readinessRows) bindAxisElement(row);

  // 3. Global dismiss & scroll/resize repositioning for Proof Dialogue
  const onDocumentClick = (event: MouseEvent): void => {
    const target = event.target as Node | null;
    if (pinnedChip && target && !pinnedChip.contains(target)) {
      hideDialogue(true);
    }
  };

  const onKeyDown = (event: KeyboardEvent): void => {
    if (event.key === "Escape") {
      hideDialogue(true);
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
  };
}
