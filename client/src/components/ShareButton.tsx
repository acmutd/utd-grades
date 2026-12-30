import { Check, Share } from "lucide-react";
import { useEffect, useState } from "react";
import { IconButton } from "./ui/icon-button";

const COPIED_MS = 2000;

/**
 * Shares the page with the phone's own menu, or copies its link if there is none. Only for phones: on computers, people
 * copy it from the address bar.
 */
export function ShareButton() {
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), COPIED_MS);
    return () => clearTimeout(timer);
  }, [copied]);

  async function share() {
    const url = location.href;
    if ("share" in navigator) {
      try {
        await navigator.share({ title: document.title, url });
        return;
      } catch (error) {
        // Closing the menu isn't a reason to copy it instead.
        if (error instanceof DOMException && error.name === "AbortError") return;
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
    } catch {
      window.prompt("Copy this link", url);
    }
  }

  const Icon = copied ? Check : Share;
  return (
    <div className="relative wide:hidden">
      <IconButton aria-label="Share" onClick={() => void share()}>
        <Icon className="size-4" aria-hidden />
      </IconButton>
      <span role="status">
        {copied && (
          <span className="absolute top-full right-0 z-20 mt-1.5 animate-pop-in rounded-lg bg-fg px-2.5 py-1 text-sm whitespace-nowrap text-bg">
            Link copied
          </span>
        )}
      </span>
    </div>
  );
}
