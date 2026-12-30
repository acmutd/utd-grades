/** Splits up a list. Nothing without text. */
export function RowHeading({ text }: { text: string | null }) {
  if (text === null) return null;
  return (
    <li className="border-t border-line pt-4 pb-1.5 text-sm font-semibold text-muted">{text}</li>
  );
}
