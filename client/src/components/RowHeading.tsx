import { motion } from "motion/react";

/** Splits up a list. Nothing without text. */
export function RowHeading({ text }: { text: string | null }) {
  if (text === null) return null;
  return (
    <motion.li
      layout="position"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="border-t border-line pt-4 pb-1.5 text-sm font-semibold text-muted"
    >
      {text}
    </motion.li>
  );
}
