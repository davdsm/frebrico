import React from "react";
import { motion, useComposedRefs, useReducedMotion } from "framer-motion";
import { revealEase, useRevealInView, type ViewportAmount } from "./FadeInUpInView";

const itemVariants = {
  hidden: { opacity: 0, y: 40 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 1, ease: revealEase },
  },
};

const reducedItemVariants = {
  hidden: { opacity: 1, y: 0 },
  visible: { opacity: 1, y: 0, transition: { duration: 0 } },
};

const reducedParentVariants = {
  hidden: {},
  visible: { transition: { staggerChildren: 0, delayChildren: 0 } },
};

type MotionConflictingDivKeys = Extract<
  keyof React.HTMLAttributes<HTMLDivElement>,
  `onDrag${string}` | `onAnimation${string}`
>;

type PassthroughDivProps = Omit<React.HTMLAttributes<HTMLDivElement>, MotionConflictingDivKeys>;

interface StaggeredFadeInUpInViewProps extends PassthroughDivProps {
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
    const setRefs = useComposedRefs(localRef, ref);
    const revealed = useRevealInView(localRef, amount, items.length);
    const reduceMotion = useReducedMotion();
    const visible = reduceMotion || revealed;

    return (
      <motion.div
        ref={setRefs}
        initial={reduceMotion ? "visible" : "hidden"}
        animate={visible ? "visible" : "hidden"}
        variants={
          reduceMotion
            ? reducedParentVariants
            : {
                hidden: {},
                visible: {
                  transition: {
                    staggerChildren: stagger,
                    delayChildren: 0,
                  },
                },
              }
        }
        className={className}
        {...rest}
      >
        {items.map((child, index) => (
          <motion.div
            key={React.isValidElement(child) && child.key != null ? child.key : index}
            variants={reduceMotion ? reducedItemVariants : itemVariants}
            className="shrink-0"
          >
            {child}
          </motion.div>
        ))}
      </motion.div>
    );
  }
);
