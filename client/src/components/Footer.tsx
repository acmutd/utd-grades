import { cn } from "@/lib/cn";
import { PARTNERS, PartnerLogo } from "./PartnerLinks";

/** With `partners`, also links to ACM Dev's other projects, for pages that don't have room for their cards. */
export function Footer({ partners = false }: { partners?: boolean }) {
  return (
    <footer className="border-t border-line text-sm text-muted">
      <div
        className={cn(
          "mx-auto flex max-w-[1240px] flex-wrap items-center justify-center gap-x-6 px-4 py-1.5 wide:px-6",
          partners && "wide:justify-start"
        )}
      >
        <span>Built by ACM Dev</span>
        <a
          href="https://github.com/acmutd/utd-grades"
          className="grid h-11 place-items-center hover:text-fg hover:underline"
        >
          Source code on GitHub
        </a>
        {partners && (
          <ul aria-label="More from ACM Dev" className="flex flex-wrap justify-center gap-x-6 wide:ml-auto">
            {PARTNERS.map((partner) => (
              <li key={partner.name}>
                <a
                  href={partner.href}
                  target="_blank"
                  rel="noreferrer"
                  className="group flex h-11 items-center gap-2 hover:text-fg"
                >
                  <PartnerLogo partner={partner} small />
                  <span>
                    <b className="font-semibold text-fg group-hover:underline">{partner.name}</b> {partner.text}
                  </span>
                </a>
              </li>
            ))}
          </ul>
        )}
      </div>
    </footer>
  );
}
