const PARTNERS = [
  { name: "Sage", href: "https://utdsage.com/", logo: "SAGE-Logo.svg" },
  { name: "Nexus", href: "https://utdnexus.com/", logo: "Nexus-Logo.svg" },
];

export function Footer() {
  return (
    <footer className="border-t border-line text-sm text-muted">
      <div className="mx-auto flex max-w-[1240px] flex-col items-center gap-x-6 px-4 py-2 wide:flex-row wide:px-6">
        <div className="flex items-center gap-6">
          <a
            href="https://acmutd.co/development"
            className="grid h-11 place-items-center hover:text-fg hover:underline"
          >
            Built by ACM Development since 2018
          </a>
          <a
            href="https://github.com/acmutd/utd-grades"
            className="grid h-11 place-items-center hover:text-fg hover:underline"
          >
            GitHub
          </a>
        </div>
        <ul
          aria-label="More from ACM Development"
          className="flex gap-6 wide:ml-auto"
        >
          {PARTNERS.map(({ name, href, logo }) => (
            <li key={name}>
              <a
                href={href}
                target="_blank"
                rel="noreferrer"
                className="flex h-11 items-center gap-2 font-semibold text-fg hover:underline"
              >
                <span className="grid size-7 place-items-center rounded-lg bg-[#14233f]">
                  <img src={`${import.meta.env.BASE_URL}${logo}`} alt="" className="h-4" />
                </span>
                {name}
              </a>
            </li>
          ))}
        </ul>
      </div>
    </footer>
  );
}
