import { NavLink } from "react-router-dom";
import { getDocsBySection, type DocsEntry } from "../app/docs-registry";
import { cn } from "../lib/utils";

interface DocsSidebarProps {
  className?: string;
  onNavigate?: () => void;
}

const sectionTitleMap = {
  tutorials: "튜토리얼",
  reference: "레퍼런스",
} as const;

interface SidebarCategoryGroup {
  key: string;
  title?: string;
  entries: DocsEntry[];
}

function groupEntriesByCategory(entries: DocsEntry[]): SidebarCategoryGroup[] {
  const groups: SidebarCategoryGroup[] = [];
  const groupIndexByKey = new Map<string, number>();

  for (const entry of entries) {
    const key = entry.category ?? "__default__";
    const existingIndex = groupIndexByKey.get(key);
    if (existingIndex === undefined) {
      groupIndexByKey.set(key, groups.length);
      groups.push({
        key,
        title: entry.category,
        entries: [entry],
      });
      continue;
    }
    groups[existingIndex]!.entries.push(entry);
  }

  return groups;
}

function DocsSidebar({ className, onNavigate }: DocsSidebarProps) {
  const tutorialEntries = getDocsBySection("tutorials");
  const referenceEntries = getDocsBySection("reference");

  return (
    <nav className={cn("space-y-8", className)} aria-label="문서 메뉴">
      {(["tutorials", "reference"] as const).map((section) => {
        const entries =
          section === "tutorials" ? tutorialEntries : referenceEntries;
        const groups = groupEntriesByCategory(entries);

        return (
          <section key={section} className="space-y-2">
            <h2 className="text-xs font-semibold tracking-[0.14em] text-zinc-500 uppercase">
              {sectionTitleMap[section]}
            </h2>
            <div className="space-y-3">
              {groups.map((group) => (
                <div key={group.key} className="space-y-1.5">
                  {group.title ? (
                    <h3 className="px-1 text-[11px] font-semibold tracking-[0.12em] text-zinc-500 uppercase">
                      {group.title}
                    </h3>
                  ) : null}
                  <ul className="space-y-1.5">
                    {group.entries.map((entry) => (
                      <li key={entry.slug}>
                        <NavLink
                          to={`/${entry.route}`}
                          onClick={onNavigate}
                          className={({ isActive }) =>
                            cn(
                              "block rounded-xl border px-3 py-2 text-sm transition",
                              isActive
                                ? "border-orange-300/35 bg-orange-400/10 text-orange-100"
                                : "border-transparent text-zinc-300 hover:border-zinc-700 hover:bg-zinc-900/70 hover:text-zinc-100",
                            )
                          }
                        >
                          {entry.title}
                        </NavLink>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </section>
        );
      })}
    </nav>
  );
}

export { DocsSidebar };
