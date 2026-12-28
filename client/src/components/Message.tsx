import type { ReactNode } from "react";
import { Footer } from "./Footer";
import { Header } from "./Header";
import { PartnerLinks } from "./PartnerLinks";

export function Message({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="mx-auto max-w-xl px-5 py-24 text-center">
      <h1 className="mb-2 text-2xl font-bold">{title}</h1>
      <div className="text-muted">{children}</div>
    </div>
  );
}

export function MessagePage({ search = "", children }: { search?: string; children: ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col">
      <Header search={search} />
      <main className="flex-1">{children}</main>
      <aside aria-label="More from ACM Dev" className="mx-auto w-full max-w-[1240px] px-4 py-10 wide:px-6">
        <PartnerLinks />
      </aside>
      <Footer />
    </div>
  );
}
