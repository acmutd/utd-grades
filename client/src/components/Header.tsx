import { Link } from "@tanstack/react-router";
import { Logo } from "./Logo";
import { SearchBox } from "./SearchBox";
import { ThemeMenu } from "./ThemeMenu";

export function Header({ search }: { search: string }) {
  return (
    <header className="top-0 z-30 grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-2.5 border-b border-line bg-bg px-3 pt-[max(0.5rem,env(safe-area-inset-top))] pb-2 max-wide:sticky wide:grid-cols-[1fr_minmax(0,35rem)_1fr] wide:gap-x-5 wide:px-6 wide:py-4">
      <Link to="/" aria-label="UTD Grades home" className="flex h-11 items-center gap-2.5 justify-self-start">
        <Logo className="w-9 [view-transition-name:logo]" />
        {/* The logo is enough on phones, where the search bar needs the room. */}
        <span className="hidden text-xl leading-none wide:inline font-light tracking-[1.5px] [view-transition-name:name]">
          <b className="font-bold">UTD</b> GRADES
        </span>
      </Link>
      <div>
        <SearchBox initialValue={search} />
      </div>
      <div className="justify-self-end">
        <ThemeMenu />
      </div>
    </header>
  );
}
