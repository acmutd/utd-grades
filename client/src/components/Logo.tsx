import { cn } from "@/lib/cn";

export function Logo({ className }: { className?: string }) {
  const base = import.meta.env.BASE_URL;
  return (
    <>
      <img src={`${base}ACMDev-logo-white.svg`} alt="" className={cn("light:hidden", className)} />
      <img src={`${base}ACMDev-logo.svg`} alt="" className={cn("hidden light:block", className)} />
    </>
  );
}
