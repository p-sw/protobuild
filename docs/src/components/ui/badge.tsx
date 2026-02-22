import type { HTMLAttributes } from "react";
import { cn } from "../../lib/utils";

function Badge({ className, ...props }: HTMLAttributes<HTMLSpanElement>) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full border border-orange-300/25 bg-orange-300/10 px-2.5 py-1 text-xs font-semibold tracking-wide text-orange-200",
        className,
      )}
      {...props}
    />
  );
}

export { Badge };
