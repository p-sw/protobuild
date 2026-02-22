import type { ComponentPropsWithoutRef } from "react";
import { Callout } from "./Callout";

const inlineCodeClass =
  "rounded-md border border-zinc-800 bg-zinc-900 px-1.5 py-0.5 font-mono text-[0.92em] text-zinc-100";

export const mdxComponents = {
  h1: (props: ComponentPropsWithoutRef<"h1">) => (
    <h1
      className="mb-4 text-4xl font-semibold tracking-tight text-zinc-50"
      {...props}
    />
  ),
  h2: (props: ComponentPropsWithoutRef<"h2">) => (
    <h2
      className="mt-12 mb-4 border-b border-zinc-800 pb-3 text-2xl font-semibold text-zinc-100"
      {...props}
    />
  ),
  h3: (props: ComponentPropsWithoutRef<"h3">) => (
    <h3 className="mt-8 mb-3 text-xl font-semibold text-zinc-100" {...props} />
  ),
  p: (props: ComponentPropsWithoutRef<"p">) => (
    <p className="my-4 leading-7 text-zinc-300" {...props} />
  ),
  ul: (props: ComponentPropsWithoutRef<"ul">) => (
    <ul className="my-4 list-disc space-y-1 pl-6 text-zinc-300" {...props} />
  ),
  ol: (props: ComponentPropsWithoutRef<"ol">) => (
    <ol className="my-4 list-decimal space-y-1 pl-6 text-zinc-300" {...props} />
  ),
  li: (props: ComponentPropsWithoutRef<"li">) => (
    <li className="leading-7" {...props} />
  ),
  a: (props: ComponentPropsWithoutRef<"a">) => (
    <a
      className="font-medium text-orange-300 underline decoration-orange-400/50 underline-offset-4 hover:text-orange-200"
      {...props}
    />
  ),
  blockquote: (props: ComponentPropsWithoutRef<"blockquote">) => (
    <Callout className="my-5" {...props} />
  ),
  code: (props: ComponentPropsWithoutRef<"code">) => {
    const className = props.className || "";
    if (className.includes("language-")) {
      return <code className={className} {...props} />;
    }
    return <code className={inlineCodeClass} {...props} />;
  },
  pre: (props: ComponentPropsWithoutRef<"pre">) => (
    <pre
      className="my-5 overflow-x-auto rounded-2xl border border-zinc-800 bg-zinc-950 p-4 font-mono text-sm text-zinc-100"
      {...props}
    />
  ),
  table: (props: ComponentPropsWithoutRef<"table">) => (
    <div className="my-5 overflow-x-auto rounded-xl border border-zinc-800">
      <table className="min-w-full border-collapse text-sm" {...props} />
    </div>
  ),
  th: (props: ComponentPropsWithoutRef<"th">) => (
    <th
      className="border-b border-zinc-800 bg-zinc-900/70 px-3 py-2 text-left font-medium text-zinc-100"
      {...props}
    />
  ),
  td: (props: ComponentPropsWithoutRef<"td">) => (
    <td className="border-b border-zinc-900 px-3 py-2 text-zinc-300" {...props} />
  ),
};
