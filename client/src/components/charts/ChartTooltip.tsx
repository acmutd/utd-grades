import type { ReactNode } from "react";

export function ChartTooltip({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="rounded-lg bg-[#111] px-3 py-2 text-sm leading-snug whitespace-nowrap text-white shadow-lg">
      <b>{title}</b>
      <br />
      {children}
    </div>
  );
}
