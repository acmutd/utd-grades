import { Link } from "@tanstack/react-router";
import { Logo } from "./Logo";
import { SearchBox } from "./SearchBox";
import { ThemeToggle } from "./ThemeToggle";

export function Header({ search }: { search: string }) {
  return (
    <header className="grid grid-cols-[1fr_auto] items-center gap-x-5 gap-y-2.5 border-b border-line px-4 py-3 wide:grid-cols-[1fr_minmax(0,35rem)_1fr] wide:px-6 wide:py-4">
      <Link to="/" aria-label="UTD Grades home" className="flex h-11 items-center gap-2.5 justify-self-start">
        <Logo className="w-9 [view-transition-name:logo]" />
        <span className="text-xl leading-none font-light tracking-[1.5px] [view-transition-name:name]">
          <b className="font-bold">UTD</b> GRADES
        </span>
      </Link>
      <div className="col-span-2 row-start-2 wide:col-span-1 wide:col-start-2 wide:row-start-1">
        <SearchBox initialValue={search} />
      </div>
      <div className="justify-self-end wide:col-start-3">
        <ThemeToggle />
      </div>
    </header>
  );
}
