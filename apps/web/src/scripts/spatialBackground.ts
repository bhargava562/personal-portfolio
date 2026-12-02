import { createSingletonLifecycle } from "./lifecycle";

const DESKTOP_BREAKPOINT = 1024;
const DESKTOP_PARTICLE_COUNT = 32;
const MOBILE_PARTICLE_COUNT = 14;
const MAX_DPR = 1.25;
const FRAME_INTERVAL_MS = 1000 / 30;
const RESIZE_DEBOUNCE_MS = 150;
const FAST_SCROLL_THRESHOLD_PX_PER_MS = 1.1;
const FAST_SCROLL_COOLDOWN_MS = 180;

const LINK_DIST_DESKTOP = 140;
const LINK_DIST_MOBILE = 105;
const CURSOR_RADIUS = 140;
const MAX_PULSES = 5;

interface Particle {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  radius: number;
  alpha: number;
}

interface DataPulse {
  fromIdx: number;
  toIdx: number;
  progress: number;
  speed: number;
}

const lifecycle = createSingletonLifecycle();

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

function createParticle(width: number, height: number): Particle {
  const z = 0.2 + Math.random() * 0.8;
  const angle = Math.random() * Math.PI * 2;
  const speed = (0.12 + Math.random() * 0.26) * (0.45 + z * 0.85);
  return {
    x: Math.random() * width,
    y: Math.random() * height,
    z,
    vx: Math.cos(angle) * speed,
    vy: Math.sin(angle) * speed,
    radius: 0.9 + z * 1.7,
    alpha: 0.2 + z * 0.55,
  };
}

function isIntroDismissed(): boolean {
  if (document.documentElement.classList.contains("intro-seen")) {
    return true;
  }
  const introEl = document.getElementById("iceberg-intro");
  if (!introEl) {
    return true;
  }
  return introEl.classList.contains("is-dismissed");
}

function computeScrollDepth(): number {
  const maxScroll = document.documentElement.scrollHeight - window.innerHeight;
  if (maxScroll <= 0) {
    return 0;
  }
  return clamp(window.scrollY / maxScroll, 0, 1);
}

/**
 * Initializes the Layer 2 3D-parallax particle constellation (`#spatial-particles`)
 * and Layer 4 `--scroll-depth` CSS variable on `document.documentElement`.
 */
export function initSpatialBackground(): () => void {
  if (typeof window === "undefined") {
    return () => {};
  }

  const life = lifecycle.begin();
  const { signal } = life;

  let animRafId: number | null = null;
  let scrollRafId: number | null = null;
  let resizeTimerId: number | null = null;
  let scrollResumeTimerId: number | null = null;
  let lastScrollAt = performance.now();
  let lastScrollY = window.scrollY;

  const cancelScrollRaf = (): void => {
    if (scrollRafId !== null) {
      window.cancelAnimationFrame(scrollRafId);
      scrollRafId = null;
    }
  };

  // Layer 4: --scroll-depth
  const writeScrollDepth = (): void => {
    scrollRafId = null;
    if (life.isDisposed()) return;
    const depth = computeScrollDepth();
    document.documentElement.style.setProperty("--scroll-depth", depth.toFixed(4));
  };

  const onScroll = (): void => {
    if (life.isDisposed() || document.hidden || scrollRafId !== null) return;
    scrollRafId = window.requestAnimationFrame(writeScrollDepth);
  };

  writeScrollDepth();
  window.addEventListener("scroll", onScroll, { signal, passive: true });
  life.onCleanup(cancelScrollRaf);

  // Layer 2: Canvas particle constellation
  const canvas = document.getElementById("spatial-particles") as HTMLCanvasElement | null;
  const ctx = canvas ? canvas.getContext("2d") : null;

  if (!canvas || !ctx) {
    document.addEventListener(
      "visibilitychange",
      () => {
        if (document.hidden) {
          cancelScrollRaf();
        } else if (!life.isDisposed()) {
          writeScrollDepth();
        }
      },
      { signal, passive: true }
    );
    return life.dispose;
  }

  const reducedMotionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
  const pointerFineQuery = window.matchMedia("(hover: hover) and (pointer: fine)");

  let vpWidth = Math.max(1, window.innerWidth);
  let vpHeight = Math.max(1, window.innerHeight);
  let dpr = Math.min(window.devicePixelRatio || 1, MAX_DPR);

  const getTargetCount = (width: number): number =>
    width >= DESKTOP_BREAKPOINT ? DESKTOP_PARTICLE_COUNT : MOBILE_PARTICLE_COUNT;

  const getLinkDist = (width: number): number =>
    width >= DESKTOP_BREAKPOINT ? LINK_DIST_DESKTOP : LINK_DIST_MOBILE;

  const particles: Particle[] = [];
  let pulses: DataPulse[] = [];
  let lastRenderedAt = 0;

  const syncParticlePool = (): void => {
    const target = getTargetCount(vpWidth);
    if (particles.length < target) {
      while (particles.length < target) {
        particles.push(createParticle(vpWidth, vpHeight));
      }
    } else if (particles.length > target) {
      particles.length = target;
      pulses = pulses.filter((p) => p.fromIdx < target && p.toIdx < target);
    }
  };

  const resizeCanvas = (): void => {
    vpWidth = Math.max(1, window.innerWidth);
    vpHeight = Math.max(1, window.innerHeight);
    dpr = Math.min(window.devicePixelRatio || 1, MAX_DPR);

    const targetWidth = Math.floor(vpWidth * dpr);
    const targetHeight = Math.floor(vpHeight * dpr);

    // Avoid reallocating the 2D backing store when pixel dimensions are unchanged
    if (canvas.width !== targetWidth || canvas.height !== targetHeight) {
      canvas.width = targetWidth;
      canvas.height = targetHeight;
      canvas.style.width = `${vpWidth}px`;
      canvas.style.height = `${vpHeight}px`;
    }

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    syncParticlePool();
  };

  resizeCanvas();

  let pointerActive = false;
  let pointerX = 0;
  let pointerY = 0;

  const onPointerMove = (event: PointerEvent): void => {
    if (life.isDisposed() || !pointerFineQuery.matches) return;
    if (event.pointerType && event.pointerType !== "mouse" && event.pointerType !== "pen") {
      return;
    }
    pointerActive = true;
    pointerX = event.clientX;
    pointerY = event.clientY;
  };

  const onPointerLeave = (): void => {
    pointerActive = false;
  };

  const drawFrame = (animate: boolean): void => {
    ctx.clearRect(0, 0, vpWidth, vpHeight);

    const linkDist = getLinkDist(vpWidth);
    const linkDistSq = linkDist * linkDist;
    const cursorDistSq = CURSOR_RADIUS * CURSOR_RADIUS;
    const allowCursor = animate && pointerActive && pointerFineQuery.matches;

    if (animate) {
      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];

        if (allowCursor) {
          const dx = pointerX - p.x;
          const dy = pointerY - p.y;
          const distSq = dx * dx + dy * dy;
          if (distSq > 1 && distSq < cursorDistSq) {
            const dist = Math.sqrt(distSq);
            const falloff = 1 - dist / CURSOR_RADIUS;
            const tx = -dy / dist;
            const ty = dx / dist;
            p.x += (tx * 0.35 + (dx / dist) * 0.12) * falloff * p.z;
            p.y += (ty * 0.35 + (dy / dist) * 0.12) * falloff * p.z;
          }
        }

        p.x += p.vx;
        p.y += p.vy;

        if (p.x < -12) p.x = vpWidth + 12;
        else if (p.x > vpWidth + 12) p.x = -12;

        if (p.y < -12) p.y = vpHeight + 12;
        else if (p.y > vpHeight + 12) p.y = -12;
      }
    }

    // Draw hairline cyan tethers between nearby nodes
    ctx.lineWidth = 1;
    for (let i = 0; i < particles.length; i++) {
      const a = particles[i];
      for (let j = i + 1; j < particles.length; j++) {
        const b = particles[j];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const distSq = dx * dx + dy * dy;

        if (distSq < linkDistSq) {
          const dist = Math.sqrt(distSq);
          const depthFactor = (a.z + b.z) * 0.5;
          const alpha = (1 - dist / linkDist) * 0.16 * depthFactor;
          ctx.strokeStyle = `rgba(56, 189, 248, ${alpha.toFixed(3)})`;
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(b.x, b.y);
          ctx.stroke();

          if (animate && pulses.length < MAX_PULSES && Math.random() < 0.0025) {
            pulses.push({
              fromIdx: i,
              toIdx: j,
              progress: 0,
              speed: 0.015 + Math.random() * 0.018,
            });
          }
        }
      }
    }

    // Cursor magnetism lines
    if (allowCursor) {
      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        const dx = pointerX - p.x;
        const dy = pointerY - p.y;
        const distSq = dx * dx + dy * dy;
        if (distSq < cursorDistSq) {
          const dist = Math.sqrt(distSq);
          const alpha = (1 - dist / CURSOR_RADIUS) * 0.18;
          ctx.strokeStyle = `rgba(56, 189, 248, ${alpha.toFixed(3)})`;
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(pointerX, pointerY);
          ctx.stroke();
        }
      }
    }

    // Update & render subtle glowing data pulses along edges
    if (animate && pulses.length > 0) {
      for (let i = pulses.length - 1; i >= 0; i--) {
        const pulse = pulses[i];
        pulse.progress += pulse.speed;
        const a = particles[pulse.fromIdx];
        const b = particles[pulse.toIdx];

        if (!a || !b || pulse.progress >= 1) {
          pulses.splice(i, 1);
          continue;
        }

        const dx = b.x - a.x;
        const dy = b.y - a.y;
        if (dx * dx + dy * dy > linkDistSq * 1.25) {
          pulses.splice(i, 1);
          continue;
        }

        const px = a.x + dx * pulse.progress;
        const py = a.y + dy * pulse.progress;
        const glowAlpha = Math.sin(pulse.progress * Math.PI) * 0.85;

        ctx.fillStyle = `rgba(186, 230, 253, ${glowAlpha.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(px, py, 1.8, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Draw particles
    for (let i = 0; i < particles.length; i++) {
      const p = particles[i];
      ctx.fillStyle = `rgba(56, 189, 248, ${p.alpha.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
      ctx.fill();
    }
  };

  const stopLoop = (): void => {
    if (animRafId !== null) {
      window.cancelAnimationFrame(animRafId);
      animRafId = null;
    }
    lastRenderedAt = 0;
  };

  const canAnimate = (): boolean =>
    !life.isDisposed() &&
    !document.hidden &&
    !reducedMotionQuery.matches &&
    isIntroDismissed();

  const tick = (now: number): void => {
    animRafId = null;
    if (!canAnimate()) {
      return;
    }
    if (lastRenderedAt === 0 || now - lastRenderedAt >= FRAME_INTERVAL_MS) {
      drawFrame(true);
      lastRenderedAt = now;
    }
    animRafId = window.requestAnimationFrame(tick);
  };

  const startOrSyncLoop = (): void => {
    if (life.isDisposed()) return;
    if (reducedMotionQuery.matches) {
      stopLoop();
      drawFrame(false);
      return;
    }
    if (!canAnimate()) {
      stopLoop();
      return;
    }
    if (animRafId === null) {
      animRafId = window.requestAnimationFrame(tick);
    }
  };

  const onVisibilityChange = (): void => {
    if (document.hidden) {
      stopLoop();
      cancelScrollRaf();
      life.clearTimeout(resizeTimerId);
      resizeTimerId = null;
      life.clearTimeout(scrollResumeTimerId);
      scrollResumeTimerId = null;
      return;
    }
    // A debounced resize can be canceled while hidden. Re-sync the canvas once
    // visible so its backing store and particle pool match the current viewport.
    resizeCanvas();
    writeScrollDepth();
    if (reducedMotionQuery.matches) {
      drawFrame(false);
    } else {
      startOrSyncLoop();
    }
  };

  const onMotionChange = (): void => {
    startOrSyncLoop();
  };

  const onFastScroll = (): void => {
    const now = performance.now();
    const y = window.scrollY;
    const elapsed = now - lastScrollAt;
    const speed = elapsed > 0 ? Math.abs(y - lastScrollY) / elapsed : 0;
    lastScrollAt = now;
    lastScrollY = y;

    if (speed < FAST_SCROLL_THRESHOLD_PX_PER_MS || !canAnimate()) return;
    stopLoop();
    life.clearTimeout(scrollResumeTimerId);
    scrollResumeTimerId = life.setTimeout(() => {
      scrollResumeTimerId = null;
      startOrSyncLoop();
    }, FAST_SCROLL_COOLDOWN_MS);
  };

  const onResize = (): void => {
    if (life.isDisposed()) return;
    life.clearTimeout(resizeTimerId);
    resizeTimerId = life.setTimeout(() => {
      resizeTimerId = null;
      if (life.isDisposed() || document.hidden) return;
      resizeCanvas();
      writeScrollDepth();
      if (reducedMotionQuery.matches) {
        drawFrame(false);
      }
    }, RESIZE_DEBOUNCE_MS);
  };

  // Observe #iceberg-intro until dismissed so we don't burn rAF behind the intro
  if (!isIntroDismissed()) {
    const introEl = document.getElementById("iceberg-intro");
    if (introEl && typeof MutationObserver !== "undefined") {
      const introObserver = new MutationObserver(() => {
        if (isIntroDismissed()) {
          introObserver.disconnect();
          startOrSyncLoop();
        }
      });
      introObserver.observe(introEl, { attributes: true, attributeFilter: ["class"] });
      life.observe(introObserver);
    }
  }

  document.addEventListener("visibilitychange", onVisibilityChange, { signal, passive: true });
  window.addEventListener("scroll", onFastScroll, { signal, passive: true });
  window.addEventListener("resize", onResize, { signal, passive: true });
  window.addEventListener("pointermove", onPointerMove, { signal, passive: true });
  document.documentElement.addEventListener("mouseleave", onPointerLeave, { signal, passive: true });
  window.addEventListener("blur", onPointerLeave, { signal, passive: true });
  reducedMotionQuery.addEventListener("change", onMotionChange, { signal, passive: true });

  life.onCleanup(() => {
    stopLoop();
    life.clearTimeout(scrollResumeTimerId);
    scrollResumeTimerId = null;
    resizeTimerId = null;
    particles.length = 0;
    pulses.length = 0;
  });

  // Initial render / start
  if (reducedMotionQuery.matches) {
    drawFrame(false);
  } else {
    startOrSyncLoop();
  }

  return life.dispose;
}
