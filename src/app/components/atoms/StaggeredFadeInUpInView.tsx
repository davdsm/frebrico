import React from "react";
import { motion } from "framer-motion";
import { useRevealInView, type ViewportAmount } from "./FadeInUpInView";

const defaultEase = [0.22, 1, 0.36, 1];

const itemVariants = {
  hidden: { opacity: 0, y: 40 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 1, ease: defaultEase as unknown as number[] },
  },
};

interface StaggeredFadeInUpInViewProps extends React.HTMLAttributes<HTMLDivElement> {
  children?: React.ReactNode;
  className?: string;
  /** Stagger delay between each item (seconds). */
  stagger?: number;
  /** Viewport amount that must be visible. "some" reveals as soon as any part is on screen. */
  amount?: ViewportAmount;
}

/**
 * When in view, each direct child fades in up with a stagger (default 0.1s per item).
 */
export const StaggeredFadeInUpInView = React.forwardRef<HTMLDivElement, StaggeredFadeInUpInViewProps>(
  function StaggeredFadeInUpInView(
    { children, className, stagger = 0.1, amount = "some", ...rest },
    ref
  ) {
    const items = React.Children.toArray(children ?? null);
    const localRef = React.useRef<HTMLDivElement>(null);
    const setRefs = (node: HTMLDivElement | null) => {
      localRef.current = node;
      if (typeof ref === "function") ref(node);
      else if (ref) ref.current = node;
    };
    const revealed = useRevealInView(localRef, amount, items.length);

    return (
      <motion.div
        ref={setRefs}
        initial="hidden"
        animate={revealed ? "visible" : "hidden"}
        variants={{
          hidden: {},
          visible: {
            transition: {
              staggerChildren: stagger,
              delayChildren: 0,
            },
          },
        }}
        className={className}
        {...rest}
      >
        {items.map((child, index) => (
          <motion.div key={index} variants={itemVariants} className="shrink-0">
            {child}
          </motion.div>
        ))}
      </motion.div>
    );
  }
);
