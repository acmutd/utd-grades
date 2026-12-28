export function Footer() {
  return (
    <footer className="flex flex-wrap items-center justify-center gap-x-6 border-t border-line px-5 py-1.5 text-sm text-muted">
      <span>Built by ACM Dev</span>
      <a
        href="https://github.com/acmutd/utd-grades"
        className="grid h-11 place-items-center hover:text-fg hover:underline"
      >
        Source code on GitHub
      </a>
    </footer>
  );
}
