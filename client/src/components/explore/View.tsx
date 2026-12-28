import { motion } from "motion/react";
import type { ReactNode } from "react";

interface ViewProps {
  heading: string;
  controls?: ReactNode;
  children: ReactNode;
}

/** One of the views in the card that Explore draws, whose tabs already show the heading. */
export function View({ heading, controls, children }: ViewProps) {
  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
      <h2 className="sr-only">{heading}</h2>
      {/* Next to the tabs, where there's room. */}
      {controls && (
        <div className="mb-4 flex flex-wrap gap-2 wide:absolute wide:top-6.5 wide:right-6.5">{controls}</div>
      )}
      {children}
    </motion.div>
  );
}
