/**
 * Shared singleton lifecycle utility for browser interactive modules.
 * Guarantees idempotent initialization, AbortController listener teardown,
 * tracked timer/observer cleanup, and automatic `pagehide` / `astro:before-swap` disposal.
 */

export interface Disconnectable {
  disconnect(): void;
}

export interface LifecycleHandle {
  readonly signal: AbortSignal;
  readonly isDisposed: () => boolean;
  onCleanup: (fn: () => void) => void;
  observe: (observer: Disconnectable) => void;
  setTimeout: (fn: () => void, delayMs: number) => number;
  clearTimeout: (id: number | null) => void;
  dispose: () => void;
}

export interface SingletonLifecycle {
  begin: () => LifecycleHandle;
}

/**
 * Creates a module-level singleton lifecycle manager.
 * Calling `begin()` automatically disposes any previous active mount before
 * creating a fresh AbortController and registering `pagehide` / `astro:before-swap`.
 */
export function createSingletonLifecycle(): SingletonLifecycle {
  let activeDispose: (() => void) | null = null;

  return {
    begin(): LifecycleHandle {
      if (activeDispose) {
        const prev = activeDispose;
        activeDispose = null;
        prev();
      }

      const controller = new AbortController();
      const cleanups: Array<() => void> = [];
      const observers = new Set<Disconnectable>();
      const timeoutIds = new Set<number>();
      let disposed = false;

      const dispose = (): void => {
        if (disposed) return;
        disposed = true;

        if (activeDispose === dispose) {
          activeDispose = null;
        }

        controller.abort();

        for (const id of timeoutIds) {
          window.clearTimeout(id);
        }
        timeoutIds.clear();

        for (const observer of observers) {
          observer.disconnect();
        }
        observers.clear();

        for (let i = cleanups.length - 1; i >= 0; i--) {
          cleanups[i]();
        }
        cleanups.length = 0;
      };

      activeDispose = dispose;

      if (typeof window !== "undefined") {
        window.addEventListener("pagehide", dispose, {
          signal: controller.signal,
          passive: true,
        });
      }
      if (typeof document !== "undefined") {
        document.addEventListener("astro:before-swap", dispose, {
          signal: controller.signal,
          passive: true,
        });
      }

      return {
        signal: controller.signal,
        isDisposed: () => disposed,
        onCleanup(fn: () => void): void {
          if (disposed) {
            fn();
            return;
          }
          cleanups.push(fn);
        },
        observe(observer: Disconnectable): void {
          if (disposed) {
            observer.disconnect();
            return;
          }
          observers.add(observer);
        },
        setTimeout(fn: () => void, delayMs: number): number {
          if (disposed) return -1;
          const id = window.setTimeout(() => {
            timeoutIds.delete(id);
            if (!disposed) {
              fn();
            }
          }, delayMs);
          timeoutIds.add(id);
          return id;
        },
        clearTimeout(id: number | null): void {
          if (id === null || id < 0) return;
          window.clearTimeout(id);
          timeoutIds.delete(id);
        },
        dispose,
      };
    },
  };
}
