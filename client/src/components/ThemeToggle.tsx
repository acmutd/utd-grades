import { toggleTheme, useTheme } from "@/lib/theme";
import { Moon, Sun } from "lucide-react";
import { IconButton } from "./ui/icon-button";

export function ThemeToggle() {
  const theme = useTheme();
  const Icon = theme === "dark" ? Sun : Moon;
  return (
    <IconButton
      className="[view-transition-name:theme]"
      aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
      onClick={toggleTheme}
    >
      <Icon className="size-[18px]" aria-hidden />
    </IconButton>
  );
}
