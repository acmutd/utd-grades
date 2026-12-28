import { LETTERS } from "@/lib/explore";

/** Which color is which letter. */
export function Legend() {
  return (
    <ul className="mb-3 flex gap-4 text-sm">
      {LETTERS.map(({ key, fill }) => (
        <li key={key} className="flex items-center gap-1.5">
          <i className="size-3 rounded-[3px]" style={{ background: fill }} />
          {key}
        </li>
      ))}
    </ul>
  );
}
