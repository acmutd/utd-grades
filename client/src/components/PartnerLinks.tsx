const PARTNERS = [
  { name: "Sage", text: "Get AI-powered UTD advising", href: "https://utdsage.com/", logo: "SAGE-Logo.svg" },
  { name: "Nexus", text: "Connect with classmates", href: "https://utdnexus.com/", logo: "Nexus-Logo.svg" },
];

/** ACM Dev's other projects. */
export function PartnerLinks() {
  return (
    <ul className="grid gap-3 wide:grid-cols-2">
      {PARTNERS.map(({ name, text, href, logo }) => (
        <li key={name}>
          <a
            href={href}
            target="_blank"
            rel="noreferrer"
            className="flex items-center gap-4 rounded-2xl bg-card px-5 py-4 hover:bg-raised"
          >
            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[#14233f]">
              <img src={`${import.meta.env.BASE_URL}${logo}`} alt="" className="h-6" />
            </span>
            <span>
              <span className="block font-semibold">{name}</span>
              <span className="block text-sm text-muted">{text}</span>
            </span>
          </a>
        </li>
      ))}
    </ul>
  );
}
