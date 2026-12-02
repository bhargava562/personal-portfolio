import { createSingletonLifecycle } from "./lifecycle";

const SAFE_MARGIN = 14;
const SAFE_TOP_MIN = 96;
const DIALOGUE_GAP = 12;
const RESIZE_DEBOUNCE_MS = 120;

const lifecycle = createSingletonLifecycle();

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

  const life = lifecycle.begin();
  const { signal } = life;

  const section = document.getElementById("skills");
  if (!section) {
    life.dispose();
    return life.dispose;
  }

  let scrollRafId: number | null = null;
  let resizeTimerId: number | null = null;

  const cancelScrollRaf = (): void => {
    if (scrollRafId !== null) {
      window.cancelAnimationFrame(scrollRafId);
      scrollRafId = null;
    }
  };

  const reducedMotionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");

  // 1. Floating Proof Dialogue (portaled to document.body to avoid section containment/clipping)
  const dialogue = document.getElementById("skill-proof-dialogue");
  const nameEl = document.getElementById("proof-skill-name");
  const categoryEl = document.getElementById("proof-skill-category");
  const barEl = document.getElementById("proof-skill-bar");
  const pctEl = document.getElementById("proof-skill-pct");
  const textEl = document.getElementById("proof-skill-text");

  const originalParent = dialogue?.parentElement ?? null;
  const originalNextSibling = dialogue?.nextSibling ?? null;
  if (dialogue && dialogue.parentElement !== document.body) {
    document.body.appendChild(dialogue);
  }

  let activeChip: HTMLButtonElement | null = null;
  let pinnedChip: HTMLButtonElement | null = null;

  const getSafeTop = (): number => {
    const navbar = document.getElementById("site-navbar");
    if (!navbar) return SAFE_TOP_MIN;
    const navBottom = Math.ceil(navbar.getBoundingClientRect().bottom + 12);
    return Math.max(SAFE_TOP_MIN, navBottom);
  };

  const positionDialogue = (chip: HTMLButtonElement): void => {
    if (!dialogue || dialogue.hidden) return;

    const chipRect = chip.getBoundingClientRect();
    const dlgRect = dialogue.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const safeTop = getSafeTop();

    const rawLeft = chipRect.left + chipRect.width / 2 - dlgRect.width / 2;
    const maxLeft = Math.max(SAFE_MARGIN, vw - dlgRect.width - SAFE_MARGIN);
    const left = clamp(rawLeft, SAFE_MARGIN, maxLeft);

    const aboveTop = chipRect.top - dlgRect.height - DIALOGUE_GAP;
    let top: number;

    if (aboveTop >= safeTop) {
      top = aboveTop;
    } else {
      top = chipRect.bottom + DIALOGUE_GAP;
    }

    const maxTop = Math.max(safeTop, vh - dlgRect.height - SAFE_MARGIN);
    top = clamp(top, safeTop, maxTop);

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
      dialogue.classList.remove("is-pinned");
      dialogue.hidden = true;
    }
  };

  const onSectionPointerOver = (event: PointerEvent): void => {
    const target = event.target as Element | null;
    const chip = target?.closest<HTMLButtonElement>("[data-skill-chip]");
    if (!chip) return;

    if (event.pointerType === "mouse") {
      pinnedChip = null;
      dialogue?.classList.remove("is-pinned");
      showDialogue(chip);
    }
  };

  const onSectionPointerOut = (event: PointerEvent): void => {
    if (event.pointerType !== "mouse") return;
    const target = event.target as Element | null;
    const chip = target?.closest<HTMLButtonElement>("[data-skill-chip]");
    if (!chip || pinnedChip === chip) return;

    const related = event.relatedTarget as Element | null;
    const nextChip = related?.closest<HTMLButtonElement>("[data-skill-chip]");
    if (nextChip) return;

    hideDialogue(false);
  };

  const onSectionFocusIn = (event: FocusEvent): void => {
    const target = event.target as Element | null;
    const chip = target?.closest<HTMLButtonElement>("[data-skill-chip]");
    if (chip) {
      showDialogue(chip);
    }
  };

  const onSectionFocusOut = (event: FocusEvent): void => {
    const target = event.target as Element | null;
    const chip = target?.closest<HTMLButtonElement>("[data-skill-chip]");
    if (!chip || pinnedChip === chip) return;

    const related = event.relatedTarget as Element | null;
    if (related?.closest("[data-skill-chip]")) return;

    hideDialogue(false);
  };

  const onSectionClick = (event: MouseEvent): void => {
    const target = event.target as Element | null;
    const chip = target?.closest<HTMLButtonElement>("[data-skill-chip]");
    if (!chip) return;

    event.stopPropagation();
    if (pinnedChip === chip) {
      hideDialogue(true);
    } else {
      pinnedChip = chip;
      dialogue?.classList.add("is-pinned");
      showDialogue(chip);
    }
  };

  section.addEventListener("pointerover", onSectionPointerOver, { signal, passive: true });
  section.addEventListener("pointerout", onSectionPointerOut, { signal, passive: true });
  section.addEventListener("focusin", onSectionFocusIn, { signal, passive: true });
  section.addEventListener("focusout", onSectionFocusOut, { signal, passive: true });
  section.addEventListener("click", onSectionClick, { signal, passive: true });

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
    const rawTone = matchedRow.dataset.tierTone ?? "cyan";
    const safeTone = /^[a-z0-9-]+$/i.test(rawTone) ? rawTone : "cyan";

    if (detailNameEl) {
      detailNameEl.textContent = matchedRow.dataset.domain ?? "";
    }
    if (detailTierEl) {
      detailTierEl.textContent = matchedRow.dataset.tier ?? "";
      detailTierEl.className = `tier-badge tier-badge--${safeTone} text-mono`;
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

    const activate = (): void => setActiveAxis(idx);

    const onKeyDown = (event: Event): void => {
      const kbEvent = event as KeyboardEvent;
      if (kbEvent.key === "Enter" || kbEvent.key === " ") {
        kbEvent.preventDefault();
        activate();
      }
    };

    el.addEventListener("mouseenter", activate, { signal, passive: true });
    el.addEventListener("focus", activate, { signal, passive: true });
    el.addEventListener("click", activate, { signal, passive: true });
    el.addEventListener("keydown", onKeyDown, { signal, passive: false });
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

  const onViewportScroll = (): void => {
    if (life.isDisposed() || !activeChip || !dialogue || dialogue.hidden) {
      return;
    }
    hideDialogue(true);
  };

  const onViewportResize = (): void => {
    if (life.isDisposed() || document.hidden || !activeChip || !dialogue || dialogue.hidden) {
      return;
    }
    life.clearTimeout(resizeTimerId);
    resizeTimerId = life.setTimeout(() => {
      resizeTimerId = null;
      if (!life.isDisposed() && !document.hidden && activeChip && dialogue && !dialogue.hidden) {
        positionDialogue(activeChip);
      }
    }, RESIZE_DEBOUNCE_MS);
  };

  const onVisibilityChange = (): void => {
    if (document.hidden) {
      cancelScrollRaf();
      life.clearTimeout(resizeTimerId);
      resizeTimerId = null;
      return;
    }
    if (activeChip && dialogue && !dialogue.hidden) {
      positionDialogue(activeChip);
    }
  };

  document.addEventListener("click", onDocumentClick, { signal, passive: true });
  document.addEventListener("keydown", onKeyDown, { signal, passive: true });
  window.addEventListener("scroll", onViewportScroll, { signal, passive: true });
  window.addEventListener("resize", onViewportResize, { signal, passive: true });
  document.addEventListener("visibilitychange", onVisibilityChange, { signal, passive: true });

  // 4. Radar scroll-reveal
  const radarPanel = document.getElementById("readiness-radar-panel");
  if (radarPanel) {
    if (reducedMotionQuery.matches || typeof IntersectionObserver === "undefined") {
      radarPanel.classList.add("is-revealed");
    } else {
      const radarObserver = new IntersectionObserver(
        (entries) => {
          for (const entry of entries) {
            if (entry.isIntersecting) {
              radarPanel.classList.add("is-revealed");
              radarObserver.disconnect();
              break;
            }
          }
        },
        { threshold: 0.2 }
      );
      radarObserver.observe(radarPanel);
      life.observe(radarObserver);
    }
  }

  life.onCleanup(() => {
    cancelScrollRaf();
    resizeTimerId = null;
    hideDialogue(true);
    if (dialogue && dialogue.parentElement === document.body) {
      if (originalParent?.isConnected) {
        originalParent.insertBefore(dialogue, originalNextSibling?.parentElement === originalParent ? originalNextSibling : null);
      } else {
        dialogue.remove();
      }
    }
    axisGroups.length = 0;
    readinessRows.length = 0;
  });

  return life.dispose;
}
