import React from "react";
import { motion, useInView, useReducedMotion } from "framer-motion";

export type ViewportAmount = number | "some" | "all";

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
  const isInView = useInView(ref, { once: true, amount });
  const [alreadyVisible, setAlreadyVisible] = React.useState(false);

  React.useEffect(() => {
    let cancelled = false;
    const check = () => {
      if (cancelled) return;
      const node = ref.current;
      if (!node) return;
      const rect = node.getBoundingClientRect();
      const vh = window.innerHeight || document.documentElement.clientHeight;
      const vw = window.innerWidth || document.documentElement.clientWidth;
      const visibleH = Math.min(rect.bottom, vh) - Math.max(rect.top, 0);
      const visibleW = Math.min(rect.right, vw) - Math.max(rect.left, 0);
      if (visibleH <= 0 || visibleW <= 0) return;
      if (amount === "all") {
        if (rect.top >= 0 && rect.bottom <= vh && rect.left >= 0 && rect.right <= vw) {
          setAlreadyVisible(true);
        }
        return;
      }
      if (typeof amount === "number") {
        const ratio = rect.height > 0 ? visibleH / rect.height : 1;
        if (ratio >= amount || visibleH >= 24) setAlreadyVisible(true);
        return;
      }
      setAlreadyVisible(true);
    };

    check();
    const raf = requestAnimationFrame(check);
    const timers = [80, 350, 700].map((ms) => window.setTimeout(check, ms));
    return () => {
      cancelled = true;
      cancelAnimationFrame(raf);
      timers.forEach((id) => window.clearTimeout(id));
    };
  }, [ref, amount, watch]);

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
