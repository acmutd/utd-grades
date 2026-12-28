const PARTNERS = [
  { name: "Sage", text: "Get AI-powered UTD advising", href: "https://utdsage.com/", logo: "SAGE-Logo.svg" },
  { name: "Nexus", text: "Connect with classmates", href: "https://utdnexus.com/", logo: "Nexus-Logo.svg" },
];

export function Footer() {
  return (
    <footer className="border-t border-line text-sm text-muted">
      <div className="mx-auto flex max-w-[1240px] flex-wrap items-center justify-center gap-x-6 px-4 py-1.5 wide:justify-start wide:px-6">
        <span>Built by ACM Dev</span>
        <a
          href="https://github.com/acmutd/utd-grades"
          className="grid h-11 place-items-center hover:text-fg hover:underline"
        >
          Source code on GitHub
        </a>
        <ul aria-label="More from ACM Dev" className="flex flex-wrap justify-center gap-x-6 wide:ml-auto">
          {PARTNERS.map(({ name, text, href, logo }) => (
            <li key={name}>
              <a
                href={href}
                target="_blank"
                rel="noreferrer"
                className="group flex h-11 items-center gap-2 hover:text-fg"
              >
                <span className="grid size-6 shrink-0 place-items-center rounded-md bg-[#14233f]">
                  <img src={`${import.meta.env.BASE_URL}${logo}`} alt="" className="h-3.5" />
                </span>
                <span>
                  <b className="font-semibold text-fg group-hover:underline">{name}</b> {text}
                </span>
              </a>
            </li>
          ))}
        </ul>
      </div>
    </footer>
  );
}
