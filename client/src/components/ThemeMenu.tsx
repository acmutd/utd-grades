import { setThemeMode, useThemeMode, type ThemeMode } from "@/lib/theme";
import { Check, Monitor, Moon, Sun } from "lucide-react";
import { DropdownMenu } from "radix-ui";
import { useRef } from "react";
import { IconButton } from "./ui/icon-button";

const MODES = [
  { mode: "browser", label: "Browser", Icon: Monitor },
  { mode: "light", label: "Light", Icon: Sun },
  { mode: "dark", label: "Dark", Icon: Moon },
] as const;

export function ThemeMenu() {
  const current = useThemeMode();
  const button = useRef<HTMLButtonElement>(null);
  return (
    // Not modal, so that opening it doesn't hide the scrollbar and move the page.
    <DropdownMenu.Root modal={false}>
      <DropdownMenu.Trigger asChild>
        <IconButton
          ref={button}
          className="[view-transition-name:theme] data-[state=open]:bg-raised"
          aria-label="Light or dark mode"
        >
          <Sun className="size-[18px] not-light:hidden" aria-hidden />
          <Moon className="size-[18px] light:hidden" aria-hidden />
        </IconButton>
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content
          align="end"
          sideOffset={6}
          collisionPadding={12}
          className="z-50 min-w-44 origin-(--radix-dropdown-menu-content-transform-origin) animate-pop-in rounded-2xl border border-line bg-card p-1.5 shadow-xl data-[state=closed]:animate-pop-out"
        >
          <DropdownMenu.RadioGroup
            value={current}
            onValueChange={(mode) => setThemeMode(mode as ThemeMode, button.current ?? undefined)}
          >
            {MODES.map(({ mode, label, Icon }) => (
              <DropdownMenu.RadioItem
                key={mode}
                value={mode}
                className="flex min-h-10 cursor-pointer items-center gap-3 rounded-xl px-3 outline-none data-highlighted:bg-raised"
              >
                <Icon className="size-4 text-muted" aria-hidden />
                <span className="flex-1">{label}</span>
                <DropdownMenu.ItemIndicator>
                  <Check className="size-4" aria-hidden />
                </DropdownMenu.ItemIndicator>
              </DropdownMenu.RadioItem>
            ))}
          </DropdownMenu.RadioGroup>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}
