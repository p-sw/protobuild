import type { ComponentType } from "react";
import { Badge } from "../components/ui/badge";
import { mdxComponents } from "../components/mdx-components";
import { getDocsEntryBySlug } from "./docs-registry";

interface DocPageProps {
  slug: string;
}

function DocPage({ slug }: DocPageProps) {
  const entry = getDocsEntryBySlug(slug);

  if (!entry) {
    return (
      <div className="rounded-2xl border border-red-400/30 bg-red-400/10 p-6 text-red-100">
        문서를 찾지 못했습니다.
      </div>
    );
  }

  const Component = entry.component as ComponentType<{
    components?: Record<string, unknown>;
  }>;
  const badgeLabel = entry.category
    ?? (entry.section === "tutorials" ? "튜토리얼" : "레퍼런스");

  return (
    <article className="mx-auto max-w-4xl">
      <header className="mb-8 space-y-3">
        <Badge>{badgeLabel}</Badge>
        <h1 className="text-3xl font-semibold tracking-tight text-zinc-50">
          {entry.title}
        </h1>
        <p className="text-base leading-7 text-zinc-300">{entry.description}</p>
      </header>
      <Component components={mdxComponents} />
    </article>
  );
}

export { DocPage };
