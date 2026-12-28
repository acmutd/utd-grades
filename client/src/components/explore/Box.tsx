import { motion } from "motion/react";
import type { ReactNode } from "react";

const REVEAL = { hidden: { opacity: 0, y: 20 }, shown: { opacity: 1, y: 0 } };

interface BoxProps {
  heading: string;
  controls?: ReactNode;
  children: ReactNode;
}

/** Comes in when scrolled to. What's inside can join with its own "hidden" and "shown". */
export function Box({ heading, controls, children }: BoxProps) {
  return (
    <motion.section
      variants={REVEAL}
      initial="hidden"
      whileInView="shown"
      viewport={{ once: true, amount: 0.1 }}
      className="min-w-0 rounded-2xl bg-card px-3.5 py-4.5 wide:p-6.5"
    >
      <div className="mb-4 flex flex-wrap items-center justify-between gap-x-5 gap-y-3">
        <h2 className="text-xl font-bold">{heading}</h2>
        {controls && <div className="flex flex-wrap gap-2">{controls}</div>}
      </div>
      {children}
    </motion.section>
  );
}
