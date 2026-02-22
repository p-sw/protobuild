import type { HTMLAttributes } from "react";
import { cn } from "../lib/utils";

interface CalloutProps extends HTMLAttributes<HTMLDivElement> {
  variant?: "info" | "warn";
}

function Callout({ className, variant = "info", ...props }: CalloutProps) {
  return (
    <div
      className={cn(
        "my-5 rounded-xl border px-4 py-3 text-sm",
        variant === "info"
          ? "border-cyan-300/30 bg-cyan-400/10 text-cyan-100"
          : "border-amber-300/30 bg-amber-300/10 text-amber-100",
        className,
      )}
      {...props}
    />
  );
}

export { Callout };
