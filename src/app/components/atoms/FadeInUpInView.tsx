import React from "react";
import { motion, useInView, useReducedMotion } from "framer-motion";

export type ViewportAmount = number | "some" | "all";

/** Ignore the entrance translateY so the hidden offset cannot hide the element from its own test. */
function translationY(node: HTMLElement): number {
  const transform = window.getComputedStyle(node).transform;
  if (!transform || transform === "none") return 0;
  const matrix3d = transform.match(/matrix3d\(([^)]+)\)/);
  if (matrix3d) {
    const parts = matrix3d[1].split(",").map((n) => Number(n.trim()));
    return Number.isFinite(parts[13]) ? parts[13] : 0;
  }
  const matrix = transform.match(/matrix\(([^)]+)\)/);
  if (!matrix) return 0;
  const parts = matrix[1].split(",").map((n) => Number(n.trim()));
  return Number.isFinite(parts[5]) ? parts[5] : 0;
}

function isOnScreen(node: HTMLElement, amount: ViewportAmount): boolean {
  const rect = node.getBoundingClientRect();
  const shift = translationY(node);
  const top = rect.top - shift;
  const bottom = rect.bottom - shift;
  const vv = window.visualViewport;
  const viewTop = vv?.offsetTop ?? 0;
  const viewLeft = vv?.offsetLeft ?? 0;
  const viewBottom = viewTop + (vv?.height ?? window.innerHeight ?? document.documentElement.clientHeight);
  const viewRight = viewLeft + (vv?.width ?? window.innerWidth ?? document.documentElement.clientWidth);
  const visibleH = Math.min(bottom, viewBottom) - Math.max(top, viewTop);
  const visibleW = Math.min(rect.right, viewRight) - Math.max(rect.left, viewLeft);
  if (visibleH <= 0 || visibleW <= 0) return false;
  if (amount === "all") {
    return top >= viewTop && bottom <= viewBottom && rect.left >= viewLeft && rect.right <= viewRight;
  }
  if (typeof amount === "number") {
    const ratio = rect.height > 0 ? visibleH / rect.height : 1;
    return ratio >= amount || visibleH >= 24;
  }
  return true;
}

/**
 * True once the node is on screen.
 * IntersectionObserver inside a transformed page transition often misses the
 * first paint and only updates on scroll — the rect checks cover that case.
 * For a numeric amount, a visible slice is enough so tall product grids
 * don't stay hidden until 15% of the whole list fits in the viewport.
 */
export function useRevealInView(
  ref: React.RefObject<HTMLElement | null>,
  amount: ViewportAmount = "some",
  watch?: unknown
) {
  const isInView = useInView(ref, { once: true, amount: amount === "some" ? 0 : amount });
  const [alreadyVisible, setAlreadyVisible] = React.useState(false);

  React.useEffect(() => {
    if (isInView) return;

    let done = false;
    let raf = 0;
    const timers: number[] = [];
    let ro: ResizeObserver | null = null;

    const detach = () => {
      if (raf) {
        cancelAnimationFrame(raf);
        raf = 0;
      }
      for (const id of timers) window.clearTimeout(id);
      timers.length = 0;
      window.removeEventListener("scroll", onViewportChange, true);
      window.removeEventListener("resize", onViewportChange);
      window.visualViewport?.removeEventListener("resize", onViewportChange);
      window.visualViewport?.removeEventListener("scroll", onViewportChange);
      ro?.disconnect();
      ro = null;
    };

    const finish = () => {
      if (done) return;
      done = true;
      detach();
      setAlreadyVisible(true);
    };

    const check = () => {
      if (done) return;
      const node = ref.current;
      if (node && isOnScreen(node, amount)) finish();
    };

    const schedule = () => {
      if (done || raf) return;
      raf = requestAnimationFrame(() => {
        raf = 0;
        check();
      });
    };

    function onViewportChange() {
      schedule();
    }

    check();
    if (!done) {
      schedule();
      for (const ms of [80, 350, 700, 1200]) {
        timers.push(window.setTimeout(check, ms));
      }
      window.addEventListener("scroll", onViewportChange, { passive: true, capture: true });
      window.addEventListener("resize", onViewportChange);
      window.visualViewport?.addEventListener("resize", onViewportChange);
      window.visualViewport?.addEventListener("scroll", onViewportChange);
      const observed = ref.current;
      if (typeof ResizeObserver !== "undefined" && observed) {
        ro = new ResizeObserver(() => schedule());
        ro.observe(observed);
      }
    }

    return () => {
      done = true;
      detach();
    };
  }, [ref, amount, watch, isInView]);

  return isInView || alreadyVisible;
}

export const revealEase = [0.22, 1, 0.36, 1] as const;

interface FadeInUpInViewProps {
  children?: React.ReactNode;
  className?: string;
  /** Vertical offset for "from below" (px). */
  y?: number;
  duration?: number;
  /** Delay before animation starts (seconds). */
  delay?: number;
  /**
   * Viewport amount that must be visible to trigger.
   * Prefer "some" for tall sections (tables) — a numeric fraction can never
   * be reached when element height × amount > viewport height.
   */
  amount?: ViewportAmount;
}

/**
 * Fade in up when the element enters the viewport: opacity 0 → 1, y → 0.
 */
export function FadeInUpInView({
  children,
  className,
  y = 40,
  duration = 1,
  delay = 0,
  amount = "some",
}: FadeInUpInViewProps) {
  const ref = React.useRef<HTMLDivElement>(null);
  const revealed = useRevealInView(ref, amount);
  const reduceMotion = useReducedMotion();
  const visible = reduceMotion || revealed;

  return (
    <motion.div
      ref={ref}
      initial={reduceMotion ? { opacity: 1, y: 0 } : { opacity: 0, y }}
      animate={visible ? { opacity: 1, y: 0 } : { opacity: 0, y }}
      transition={
        reduceMotion ? { duration: 0 } : { duration, delay, ease: revealEase }
      }
      className={className}
    >
      {children}
    </motion.div>
  );
}
