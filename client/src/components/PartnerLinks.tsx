import { cn } from "@/lib/cn";

export const PARTNERS = [
  { name: "Sage", text: "Get AI-powered UTD advising", href: "https://utdsage.com/", logo: "SAGE-Logo.svg" },
  { name: "Nexus", text: "Connect with classmates", href: "https://utdnexus.com/", logo: "Nexus-Logo.svg" },
];

export function PartnerLogo({ partner, small = false }: { partner: (typeof PARTNERS)[number]; small?: boolean }) {
  return (
    <span
      className={cn(
        "grid shrink-0 place-items-center bg-[#14233f]",
        small ? "size-6 rounded-md" : "size-10 rounded-xl"
      )}
    >
      <img src={`${import.meta.env.BASE_URL}${partner.logo}`} alt="" className={small ? "h-3.5" : "h-6"} />
    </span>
  );
}

/** ACM Dev's other projects. */
export function PartnerLinks() {
  return (
    <ul className="grid gap-3 wide:grid-cols-2">
      {PARTNERS.map((partner) => (
        <li key={partner.name}>
          <a
            href={partner.href}
            target="_blank"
            rel="noreferrer"
            className="flex items-center gap-4 rounded-2xl bg-card px-5 py-4 hover:bg-raised"
          >
            <PartnerLogo partner={partner} />
            <span>
              <span className="block font-semibold">{partner.name}</span>
              <span className="block text-sm text-muted">{partner.text}</span>
            </span>
          </a>
        </li>
      ))}
    </ul>
  );
}
